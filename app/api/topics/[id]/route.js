import { transaction } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

// Bağlı haber, kaynak ve tercihler aynı transaction'da güncellenir.
export const DELETE = wrap(async (req, { params }) => {
  const auth = await authorize(req, "topics.manage");
  if (auth.response) return auth.response;
  const { id } = await params;
  if (!/^c_[a-z0-9_]+$/.test(id)) return json({ error: "Hazır konular silinemez" }, 400);
  await transaction(async (client) => {
    await client.query("UPDATE items SET topic='gundem' WHERE topic=$1", [id]);
    await client.query("UPDATE sources SET topic=NULL WHERE topic=$1", [id]);
    await client.query("DELETE FROM topics WHERE id=$1", [id]);
    await client.query(
      "UPDATE kv SET value=jsonb_set(value, '{favTopics}', " +
      "COALESCE((SELECT jsonb_agg(x) FROM jsonb_array_elements(COALESCE(value->'favTopics','[]'::jsonb)) x WHERE x #>> '{}' <> $1), '[]'::jsonb), true), " +
      "updated_at=$2 WHERE key='prefs' AND value ? 'favTopics'",
      [id, Math.floor(Date.now() / 1000)]
    );
  });
  return json({ ok: true });
});
