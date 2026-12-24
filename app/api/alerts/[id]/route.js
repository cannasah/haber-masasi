import { query } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export const DELETE = wrap(async (req, { params }) => {
  const auth = await authorize(req, "system.manage");
  if (auth.response) return auth.response;
  const { id } = await params;
  await query("DELETE FROM alerts WHERE id=$1", [Number(id)]);
  return json({ ok: true });
});
