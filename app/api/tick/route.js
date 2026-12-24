import { json, wrap } from "@/lib/api";
import { maybeRefresh } from "@/lib/refresh";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Sayfa açıkken dakikada bir çağrılır; veri 5 dakikadan eskiyse yeniler.
export const POST = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  return json(await maybeRefresh());
});
