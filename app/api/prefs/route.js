import { query, kvGet, kvSet } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { LIVE, clamp } from "@/lib/live";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const DEFAULTS = {
  sources: [], favSources: [], favTopics: [], favCity: "",
  showLive: false, liveCount: LIVE.defaultTiles, liveCols: LIVE.defaultCols, liveWidth: 0, liveSlots: [],
};

// Seçili kaynaklar, favoriler ve panel düzeni. Tek kullanıcılı panel: telefonda da bilgisayarda da aynı kalır.
export const GET = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  const saved = (await kvGet("prefs"))?.value || {};
  const prefs = { ...DEFAULTS, ...saved };
  const [src, str] = await Promise.all([query("SELECT id FROM sources"), query("SELECT id FROM streams")]);
  const ids = new Set(src.rows.map((r) => r.id)); // silinmiş kaynakları ele
  const sids = new Set(str.rows.map((r) => r.id));
  prefs.sources = prefs.sources.filter((x) => ids.has(x));
  prefs.favSources = prefs.favSources.filter((x) => ids.has(x));
  prefs.liveSlots = (prefs.liveSlots || []).map((x) => (sids.has(x) ? x : null));
  return json(prefs);
});

export const PUT = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  const b = await req.json().catch(() => ({}));
  const cur = { ...DEFAULTS, ...((await kvGet("prefs"))?.value || {}) };
  const ints = (a) => (Array.isArray(a) ? [...new Set(a.map(Number).filter(Number.isInteger))].slice(0, 1000) : null);
  const next = { ...cur };
  if (b.sources !== undefined) next.sources = ints(b.sources) ?? cur.sources;
  if (b.favSources !== undefined) next.favSources = ints(b.favSources) ?? cur.favSources;
  if (Array.isArray(b.favTopics)) next.favTopics = b.favTopics.filter((t) => /^[a-z0-9_]+$/.test(t)).slice(0, 60);
  if (b.favCity !== undefined) next.favCity = String(b.favCity || "").slice(0, 40);
  if (b.showLive !== undefined) next.showLive = Boolean(b.showLive);
  if (b.liveCount !== undefined) next.liveCount = clamp(parseInt(b.liveCount, 10) || LIVE.defaultTiles, 1, LIVE.maxTiles);
  if (b.liveCols !== undefined) next.liveCols = clamp(parseInt(b.liveCols, 10) || LIVE.defaultCols, 1, LIVE.maxCols);
  if (b.liveWidth !== undefined) {
    const w = parseInt(b.liveWidth, 10) || 0; // 0 = otomatik
    next.liveWidth = w ? clamp(w, LIVE.minW, LIVE.maxW) : 0;
  }
  if (Array.isArray(b.liveSlots)) next.liveSlots = b.liveSlots.slice(0, LIVE.maxTiles).map((x) => (x !== null && Number.isInteger(Number(x)) ? Number(x) : null));
  await kvSet("prefs", next);
  return json(next);
});
