import { query, now } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { fold } from "@/lib/text";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export const GET = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  const since = parseInt(new URL(req.url).searchParams.get("since") || "0", 10) || 0;
  const kws = (await query("SELECT keyword FROM alerts")).rows.map((r) => [r.keyword, fold(r.keyword)]);
  if (!kws.length) return json({ now: now(), items: [] });
  const r = await query(
    `SELECT i.title, i.link, i.summary, s.name AS source FROM items i JOIN sources s ON s.id=i.source_id
     WHERE i.fetched > $1 AND i.published > $2 ORDER BY i.published DESC LIMIT 200`,
    [since, now() - 6 * 3600]
  );
  const items = [];
  for (const row of r.rows) {
    const text = fold(row.title + " " + row.summary);
    const alert = kws.filter(([, f]) => text.includes(f)).map(([k]) => k);
    if (alert.length) items.push({ title: row.title, link: row.link, source: row.source, alert });
  }
  return json({ now: now(), items: items.slice(0, 20) });
});
