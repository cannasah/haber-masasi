import { query, kvGet } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export const GET = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  const [markets, weather, last, stats, xs] = await Promise.all([
    kvGet("markets"),
    kvGet("weather"),
    kvGet("last_refresh"),
    query(`SELECT COUNT(*)::int AS total, COUNT(last_error)::int AS failing FROM sources`),
    query(`SELECT url FROM sources WHERE kind='x' ORDER BY name`),
  ]);
  return json({
    markets: markets?.value || null,
    weather: weather?.value || null,
    last: last?.value || null,
    sources: stats.rows[0],
    xHandles: xs.rows.map((r) => r.url.replace(/^x:/, "")),
  });
});
