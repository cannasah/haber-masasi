import { query, kvGet, kvSet } from "@/lib/db";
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
    vals.push(b.category);
    sets.push(`category=$${vals.length}`);
  }
  if (b.country !== undefined) {
    if (!COUNTRY_IDS.has(b.country)) return json({ error: "Geçersiz ülke" }, 400);
    vals.push(b.country);
    sets.push(`country=$${vals.length}`);
  }
  if (b.topic !== undefined) {
    if (b.topic && !(await topicExists(b.topic))) return json({ error: "Geçersiz konu" }, 400);
    vals.push(b.topic || null);
    sets.push(`topic=$${vals.length}`);
  }
  if (b.name) {
    vals.push(String(b.name).slice(0, 120));
    sets.push(`name=$${vals.length}`);
  }
  if (!sets.length) return json({ error: "Değişiklik yok" }, 400);
  vals.push(Number(id));
  await query(`UPDATE sources SET ${sets.join(",")} WHERE id=$${vals.length}`, vals);
  // Kaynağın konusu sabitlendiyse eski haberlerini de o konuya taşı
  if (b.topic) await query("UPDATE items SET topic=$1 WHERE source_id=$2", [b.topic, Number(id)]);
  return json({ ok: true });
});

export const DELETE = wrap(async (req, { params }) => {
  const auth = await authorize(req, "sources.manage");
  if (auth.response) return auth.response;
  const { id } = await params;
  await query("DELETE FROM sources WHERE id=$1", [Number(id)]);
  const p = await kvGet("prefs");
  if (p?.value) {
    const n = Number(id);
    await kvSet("prefs", { ...p.value, sources: (p.value.sources || []).filter((x) => x !== n), favSources: (p.value.favSources || []).filter((x) => x !== n) });
  }
  return json({ ok: true });
});
