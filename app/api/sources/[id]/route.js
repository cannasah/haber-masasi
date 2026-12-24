import { transaction } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { CATEGORY_IDS, COUNTRY_IDS } from "@/lib/config";
import { topicExists } from "@/lib/topics";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export const PATCH = wrap(async (req, { params }) => {
  const auth = await authorize(req, "sources.manage");
  if (auth.response) return auth.response;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const sets = [];
  const vals = [];
  if (b.category !== undefined) {
    if (!CATEGORY_IDS.has(b.category)) return json({ error: "Geçersiz kategori" }, 400);
    vals.push(b.category); sets.push("category=$" + vals.length);
  }
  if (b.country !== undefined) {
    if (!COUNTRY_IDS.has(b.country)) return json({ error: "Geçersiz ülke" }, 400);
    vals.push(b.country); sets.push("country=$" + vals.length);
  }
  if (b.topic !== undefined) {
    if (b.topic && !(await topicExists(b.topic))) return json({ error: "Geçersiz konu" }, 400);
    vals.push(b.topic || null); sets.push("topic=$" + vals.length);
  }
  if (b.name) {
    vals.push(String(b.name).slice(0, 120)); sets.push("name=$" + vals.length);
  }
  if (!sets.length) return json({ error: "Değişiklik yok" }, 400);
  if (typeof b.version !== "string" || !/^\d+$/.test(b.version)) {
    return json({ error: "Kayıt sürümü eksik. Listeyi yenileyip tekrar deneyin." }, 428);
  }
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n < 1) return json({ error: "Geçersiz kaynak" }, 400);
  const updated = await transaction(async (client) => {
    const result = await client.query(
      "UPDATE sources SET " + sets.join(",") + ", version=version+1 WHERE id=$" + (vals.length + 1) + " AND version=$" + (vals.length + 2) + " RETURNING id, version::text AS version",
      [...vals, n, b.version]
    );
    if (!result.rowCount) {
      const exists = await client.query("SELECT 1 FROM sources WHERE id=$1", [n]);
      return { conflict: exists.rowCount > 0 };
    }
    if (b.topic) await client.query("UPDATE items SET topic=$1 WHERE source_id=$2", [b.topic, n]);
    return { row: result.rows[0] };
  });
  if (updated.conflict) return json({ error: "Bu kaynak başka bir oturumda değiştirilmiş. Güncel kayıt yüklendi; değişikliğinizi yeniden uygulayın.", conflict: true }, 409);
  if (!updated.row) return json({ error: "Kaynak bulunamadı" }, 404);
  return json({ ok: true, version: updated.row.version });
});

export const DELETE = wrap(async (req, { params }) => {
  const auth = await authorize(req, "sources.manage");
  if (auth.response) return auth.response;
  const { id } = await params;
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n < 1) return json({ error: "Geçersiz kaynak" }, 400);
  await transaction(async (client) => {
    await client.query("DELETE FROM sources WHERE id=$1", [n]);
    await client.query(
      "UPDATE kv SET value = value || jsonb_build_object(" +
      "'sources', COALESCE((SELECT jsonb_agg(x) FROM jsonb_array_elements(COALESCE(value->'sources','[]'::jsonb)) x WHERE (x #>> '{}')::bigint <> $1), '[]'::jsonb)," +
      "'favSources', COALESCE((SELECT jsonb_agg(x) FROM jsonb_array_elements(COALESCE(value->'favSources','[]'::jsonb)) x WHERE (x #>> '{}')::bigint <> $1), '[]'::jsonb))," +
      "updated_at=$2 WHERE key='prefs'",
      [n, Math.floor(Date.now() / 1000)]
    );
  });
  return json({ ok: true });
});
