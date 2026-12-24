import { json, wrap } from "@/lib/api";
import { runRefresh } from "@/lib/refresh";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// "Şimdi çek" düğmesi
export const POST = wrap(async (req) => {
  const auth = await authorize(req, "sources.manage");
  if (auth.response) return auth.response;
  return json(await runRefresh());
});
