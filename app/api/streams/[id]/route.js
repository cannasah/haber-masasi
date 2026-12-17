import { query, kvGet, kvSet } from "@/lib/db";
import { json, wrap } from "@/lib/api";

export const dynamic = "force-dynamic";

export const DELETE = wrap(async (_req, { params }) => {
  const { id } = await params;
  const n = Number(id);
  await query("DELETE FROM streams WHERE id=$1", [n]);
  const p = await kvGet("prefs");
  if (p?.value?.liveSlots) await kvSet("prefs", { ...p.value, liveSlots: p.value.liveSlots.map((x) => (x === n ? null : x)) });
  return json({ ok: true });
});
