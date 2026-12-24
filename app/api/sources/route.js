import { query, now } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { CATEGORY_IDS, COUNTRY_IDS } from "@/lib/config";
import { topicExists } from "@/lib/topics";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export const GET = wrap(async (req) => {
  const auth = await authorize(req, "sources.view");
  if (auth.response) return auth.response;
  const r = await query(
    `SELECT s.id, s.name, s.url, s.kind, s.category, s.country, s.topic, s.last_ok, s.last_error, s.version::text AS version,
            (SELECT COUNT(*)::int FROM items i WHERE i.source_id = s.id) AS n
     FROM sources s ORDER BY s.category, s.name`
  );
  return json(r.rows);
});

export const POST = wrap(async (req) => {
  const auth = await authorize(req, "sources.manage");
  if (auth.response) return auth.response;
  const b = await req.json().catch(() => ({}));
  let url = String(b.url || "").trim();
  const category = CATEGORY_IDS.has(b.category) ? b.category : "ulusal";
  const topic = (await topicExists(b.topic)) ? b.topic : null;
  const country = COUNTRY_IDS.has(b.country) ? b.country : "TR";
  let name = String(b.name || "").trim();
  let kind = "rss";

  if (b.kind === "x" || /^@/.test(url) || /^https?:\/\/(www\.)?(x|twitter)\.com\/[A-Za-z0-9_]+\/?$/i.test(url)) {
    const handle = url.replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, "").replace(/^@/, "").replace(/\/$/, "");
    if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) return json({ error: "Geçerli bir X kullanıcı adı yaz (ör. @saglikbakanligi)" }, 400);
    kind = "x";
    url = "x:" + handle.toLowerCase();
    name = name || "@" + handle;
  } else if (!/^https?:\/\//i.test(url)) {
    return json({ error: "Adres http:// veya https:// ile başlamalı" }, 400);
  }
  try {
    await query(
      "INSERT INTO sources(name,url,kind,category,topic,country,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)",
      [name || url, url, kind, category, topic, country, now()]
    );
  } catch (e) {
    if (e.code === "23505") return json({ error: "Bu kaynak zaten ekli" }, 400);
    throw e;
  }
  return json({ ok: true });
});
