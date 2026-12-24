import { transaction } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export const DELETE = wrap(async (req, { params }) => {
  const auth = await authorize(req, "streams.manage");
  if (auth.response) return auth.response;
  const { id } = await params;
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n < 1) return json({ error: "Geçersiz yayın" }, 400);
  await transaction(async (client) => {
    await client.query("DELETE FROM streams WHERE id=$1", [n]);
    await client.query(
      "UPDATE kv SET value=jsonb_set(value, '{liveSlots}', " +
      "COALESCE((SELECT jsonb_agg(CASE WHEN (x #>> '{}')::bigint=$1 THEN 'null'::jsonb ELSE x END ORDER BY ord) " +
      "FROM jsonb_array_elements(COALESCE(value->'liveSlots','[]'::jsonb)) WITH ORDINALITY AS a(x,ord)), '[]'::jsonb), true), updated_at=$2 " +
      "WHERE key='prefs' AND value ? 'liveSlots'",
      [n, Math.floor(Date.now() / 1000)]
    );
  });
  return json({ ok: true });
});
