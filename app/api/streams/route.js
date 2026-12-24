import { query, now } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { resolveStream } from "@/lib/streams";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const GET = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  return json((await query("SELECT id, name, kind, ref FROM streams ORDER BY id")).rows);
});

export const POST = wrap(async (req) => {
  const auth = await authorize(req, "streams.manage");
  if (auth.response) return auth.response;
  const b = await req.json().catch(() => ({}));
  let s;
  try {
    s = await resolveStream(b.url, b.name || "");
  } catch (e) {
    return json({ error: e.message }, 400);
  }
  try {
    const r = await query("INSERT INTO streams(name,kind,ref,created_at) VALUES($1,$2,$3,$4) RETURNING id", [s.name, s.kind, s.ref, now()]);
    return json({ ok: true, id: r.rows[0].id, ...s });
  } catch (e) {
    if (e.code === "23505") return json({ error: "Bu yayın zaten ekli" }, 400);
    throw e;
  }
});
