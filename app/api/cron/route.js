import { json, wrap } from "@/lib/api";
import { maybeRefresh, runRefresh } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Zamanlayıcı (Vercel Cron veya cron-job.org) için. CRON_SECRET ile korunur.
export const GET = wrap(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return json({ error: "CRON_SECRET ayarlı değil" }, 503);
  const url = new URL(req.url);
  const bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (bearer !== secret && url.searchParams.get("key") !== secret) return json({ error: "Yetkisiz" }, 401);
  return json(url.searchParams.get("force") === "1" ? await runRefresh() : await maybeRefresh());
});
