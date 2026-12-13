import { json } from "@/lib/api";
import { PRESETS } from "@/lib/config";

export const dynamic = "force-dynamic";
export const GET = async () => json(PRESETS);
