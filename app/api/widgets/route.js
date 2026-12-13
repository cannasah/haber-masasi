import { query, kvGet } from "@/lib/db";
import { json, wrap } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = wrap(async () => {
  const [markets, weather, last, stats] = await Promise.all([
    kvGet("markets"),
    kvGet("weather"),
    kvGet("last_refresh"),
    query(`SELECT COUNT(*)::int AS total, COUNT(last_error)::int AS failing FROM sources`),
  ]);
  return json({
    markets: markets?.value || null,
    weather: weather?.value || null,
    last: last?.value || null,
    sources: stats.rows[0],
  });
});
