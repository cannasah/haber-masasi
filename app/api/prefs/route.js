import { query, kvGet, kvSet } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { TOPIC_IDS } from "@/lib/config";

export const dynamic = "force-dynamic";

const DEFAULTS = { sources: [], favSources: [], favTopics: [], favCity: "" };

// Seçili kaynaklar, favori kaynaklar/konular ve favori şehir. Tek kullanıcılı panel: telefonda da bilgisayarda da aynı kalır.
export const GET = wrap(async () => {
  const saved = (await kvGet("prefs"))?.value || {};
  const prefs = { ...DEFAULTS, ...saved };
  const ids = new Set((await query("SELECT id FROM sources")).rows.map((r) => r.id)); // silinmiş kaynakları ele
  prefs.sources = prefs.sources.filter((x) => ids.has(x));
  prefs.favSources = prefs.favSources.filter((x) => ids.has(x));
  return json(prefs);
});

export const PUT = wrap(async (req) => {
  const b = await req.json().catch(() => ({}));
  const cur = { ...DEFAULTS, ...((await kvGet("prefs"))?.value || {}) };
  const ints = (a) => (Array.isArray(a) ? [...new Set(a.map(Number).filter(Number.isInteger))].slice(0, 1000) : null);
  const next = { ...cur };
  if (b.sources !== undefined) next.sources = ints(b.sources) ?? cur.sources;
  if (b.favSources !== undefined) next.favSources = ints(b.favSources) ?? cur.favSources;
  if (b.favTopics !== undefined && Array.isArray(b.favTopics)) next.favTopics = b.favTopics.filter((t) => TOPIC_IDS.has(t));
  if (b.favCity !== undefined) next.favCity = String(b.favCity || "").slice(0, 40);
  await kvSet("prefs", next);
  return json(next);
});
