import { json, wrap } from "@/lib/api";
import { maybeRefresh } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Sayfa açıkken dakikada bir çağrılır; veri 5 dakikadan eskiyse yeniler.
export const POST = wrap(async () => json(await maybeRefresh()));
