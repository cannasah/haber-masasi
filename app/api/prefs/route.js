import { query, kvGet, kvSet } from "@/lib/db";
import { json, wrap } from "@/lib/api";

export const dynamic = "force-dynamic";

const DEFAULTS = {
  sources: [], favSources: [], favTopics: [], favCity: "",
  showLive: false, showX: false, liveCount: 2, liveSlots: [], xAccount: "",
};

// Seçili kaynaklar, favoriler ve panel düzeni. Tek kullanıcılı panel: telefonda da bilgisayarda da aynı kalır.
export const GET = wrap(async () => {
  const saved = (await kvGet("prefs"))?.value || {};
  const prefs = { ...DEFAULTS, ...saved };
  const ids = new Set((await query("SELECT id FROM sources")).rows.map((r) => r.id)); // silinmiş kaynakları ele
  const sids = new Set((await query("SELECT id FROM streams")).rows.map((r) => r.id));
  prefs.sources = prefs.sources.filter((x) => ids.has(x));
  prefs.favSources = prefs.favSources.filter((x) => ids.has(x));
  prefs.liveSlots = (prefs.liveSlots || []).map((x) => (sids.has(x) ? x : null));
  return json(prefs);
});

export const PUT = wrap(async (req) => {
  const b = await req.json().catch(() => ({}));
  const cur = { ...DEFAULTS, ...((await kvGet("prefs"))?.value || {}) };
  const ints = (a) => (Array.isArray(a) ? [...new Set(a.map(Number).filter(Number.isInteger))].slice(0, 1000) : null);
  const next = { ...cur };
  if (b.sources !== undefined) next.sources = ints(b.sources) ?? cur.sources;
  if (b.favSources !== undefined) next.favSources = ints(b.favSources) ?? cur.favSources;
  if (Array.isArray(b.favTopics)) next.favTopics = b.favTopics.filter((t) => /^[a-z0-9_]+$/.test(t)).slice(0, 60);
  if (b.favCity !== undefined) next.favCity = String(b.favCity || "").slice(0, 40);
  if (b.showLive !== undefined) next.showLive = Boolean(b.showLive);
  if (b.showX !== undefined) next.showX = Boolean(b.showX);
  if (b.liveCount !== undefined) next.liveCount = Math.min(4, Math.max(1, parseInt(b.liveCount, 10) || 2));
  if (Array.isArray(b.liveSlots)) next.liveSlots = b.liveSlots.slice(0, 4).map((x) => (Number.isInteger(Number(x)) && x !== null ? Number(x) : null));
  if (b.xAccount !== undefined) next.xAccount = String(b.xAccount || "").replace(/^@/, "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 15);
  await kvSet("prefs", next);
  return json(next);
});
