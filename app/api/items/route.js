import { query, now } from "@/lib/db";
import { json, wrap, dayRange } from "@/lib/api";
import { fold, cluster } from "@/lib/text";
import { CATEGORY_IDS, COUNTRY_IDS } from "@/lib/config";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

// fold() ile aynı mantık: Türkçe harfleri ASCII'ye indirir ve küçültür
const SQL_FOLD = "lower(translate(i.title || ' ' || COALESCE(i.summary, ''), 'İIÇĞÖŞÜÂÎÛçğıöşüâîû', 'iicgosuaiucgiosuaiu'))";
const likeArg = (t) => "%" + t.replace(/[\\%_]/g, (c) => "\\" + c) + "%";

export const GET = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  const sp = new URL(req.url).searchParams;
  const cat = sp.get("cat") || "";
  const country = sp.get("country") || "";
  const topic = /^[a-z0-9_]+$/.test(sp.get("topic") || "") ? sp.get("topic") : "";
  const kind = sp.get("kind") === "x" ? "x" : sp.get("kind") === "rss" ? "rss" : "";
  const q = fold((sp.get("q") || "").trim());
  const date = sp.get("date") || "";
  const posted = sp.get("posted") || "all";
  const onlyAlerts = sp.get("alerts") === "1";
  const group = sp.get("group") !== "0";
  const src = (sp.get("src") || "").split(",").filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 500);
  const offset = Math.max(0, parseInt(sp.get("offset") || "0", 10) || 0);
  const limit = Math.min(100, Math.max(10, parseInt(sp.get("limit") || "50", 10) || 50));

  // Tarih ve kaynak seçimi hem listeyi hem sayaçları etkiler
  const base = [];
  const params = [];
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [s, e] = dayRange(date);
    params.push(s, e);
    base.push(`i.published >= $${params.length - 1} AND i.published < $${params.length}`);
  }
  if (src.length) {
    params.push(src);
    base.push(`s.id = ANY($${params.length}::int[])`);
  }
  const baseW = base.length ? "WHERE " + base.join(" AND ") : "";

  const where = [...base];
  const lp = [...params];
  if (posted === "yes") where.push("i.posted_at IS NOT NULL");
  else if (posted === "no") where.push("i.posted_at IS NULL");
  if (CATEGORY_IDS.has(cat)) {
    lp.push(cat);
    where.push(`s.category = $${lp.length}`);
  }
  if (COUNTRY_IDS.has(country)) {
    lp.push(country);
    where.push(`s.country = $${lp.length}`);
  }
  if (kind) {
    lp.push(kind);
    where.push(`s.kind = $${lp.length}`);
  }
  if (topic) {
    lp.push(topic);
    where.push(`i.topic = $${lp.length}`);
  }
  const alertsR = await query("SELECT keyword FROM alerts");
  const kws0 = alertsR.rows.map((r) => [r.keyword, fold(r.keyword)]);
  const terms = q ? q.split(/\s+/) : [];
  for (const t of terms) {
    lp.push(likeArg(t));
    where.push(`${SQL_FOLD} LIKE $${lp.length} ESCAPE '\\'`);
  }
  if (onlyAlerts) {
    if (!kws0.length) where.push("FALSE");
    else {
      const ors = kws0.map(([, f]) => {
        lp.push(likeArg(f));
        return `${SQL_FOLD} LIKE $${lp.length} ESCAPE '\\'`;
      });
      where.push("(" + ors.join(" OR ") + ")");
    }
  }
  const W = where.length ? "WHERE " + where.join(" AND ") : "";
  const windowSize = q || onlyAlerts ? 3000 : 1500; // en yeni eşleşmeler

  const [rowsR, countsR] = await Promise.all([
    query(
      `SELECT i.id,i.title,i.link,i.summary,i.image,i.topic,i.published,i.fetched,i.posted_at,
              s.id AS source_id, s.name AS source, s.kind, s.category, s.country
       FROM items i JOIN sources s ON s.id=i.source_id ${W}
       ORDER BY i.published DESC, i.id DESC LIMIT ${windowSize}`,
      lp
    ),
    query(
      `SELECT s.category, s.country, s.kind, i.topic, COUNT(*)::int AS n, COUNT(i.posted_at)::int AS p
       FROM items i JOIN sources s ON s.id=i.source_id ${baseW} GROUP BY 1,2,3,4`,
      params
    ),
  ]);

  const kws = kws0;
  let rows = [];
  for (const r of rowsR.rows) {
    const text = fold(r.title + " " + r.summary);
    if (terms.length && !terms.every((t) => text.includes(t))) continue;
    r.alert = kws.filter(([, f]) => text.includes(f)).map(([k]) => k);
    if (onlyAlerts && !r.alert.length) continue;
    rows.push(r);
  }
  if (group) rows = cluster(rows);
  else rows.forEach((r) => Object.assign(r, { others: [], extra: 0, memberIds: [r.id], srcIds: [r.source_id], maxPosted: r.posted_at || 0 }));

  const total = rows.length;
  const page = rows.slice(offset, offset + limit).map((r) => {
    const { memberIds, maxPosted, ...rest } = r;
    return { ...rest, ids: memberIds, posted_at: maxPosted || null };
  });

  return json({ now: now(), total, hasMore: offset + limit < total, items: page, counts: countsR.rows });
});
