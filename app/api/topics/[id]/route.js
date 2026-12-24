import { query, kvGet, kvSet } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

// Sadece kendi eklediğin konular silinir. O konudaki haberler "Gündem"e, kaynaklar "Otomatik"e döner.
export const DELETE = wrap(async (req, { params }) => {
  const auth = await authorize(req, "topics.manage");
  if (auth.response) return auth.response;
  const { id } = await params;
  if (!/^c_[a-z0-9_]+$/.test(id)) return json({ error: "Hazır konular silinemez" }, 400);
  await query("UPDATE items SET topic='gundem' WHERE topic=$1", [id]);
  await query("UPDATE sources SET topic=NULL WHERE topic=$1", [id]);
  await query("DELETE FROM topics WHERE id=$1", [id]);
  const p = await kvGet("prefs");
  if (p?.value?.favTopics) await kvSet("prefs", { ...p.value, favTopics: p.value.favTopics.filter((t) => t !== id) });
  return json({ ok: true });
});
