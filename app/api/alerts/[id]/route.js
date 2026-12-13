import { query } from "@/lib/db";
import { json, wrap } from "@/lib/api";

export const dynamic = "force-dynamic";

export const DELETE = wrap(async (_req, { params }) => {
  const { id } = await params;
  await query("DELETE FROM alerts WHERE id=$1", [Number(id)]);
  return json({ ok: true });
});
