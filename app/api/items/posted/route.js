import { query, now } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export const POST = wrap(async (req) => {
  const auth = await authorize(req, "editorial.publish");
  if (auth.response) return auth.response;
  const b = await req.json().catch(() => ({}));
  const ids = Array.isArray(b.ids) ? b.ids.map(Number).filter(Number.isInteger).slice(0, 500) : [];
  if (!ids.length) return json({ error: "ids gerekli" }, 400);
  const posted = Boolean(b.posted);
  const t = now();
  await query(
    `UPDATE items SET posted_at = CASE WHEN $2::boolean THEN COALESCE(posted_at, $3::bigint) ELSE NULL END
     WHERE id = ANY($1::bigint[])`,
    [ids, posted, t]
  );
  return json({ ok: true, posted_at: posted ? t : null });
});
