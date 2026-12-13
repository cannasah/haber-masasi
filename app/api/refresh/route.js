import { json, wrap } from "@/lib/api";
import { runRefresh } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// "Şimdi çek" düğmesi
export const POST = wrap(async () => json(await runRefresh()));
