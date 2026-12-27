import { query, kvGet, now } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { LIVE, clamp } from "@/lib/live";
import { authorize } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const DEFAULTS = {
  sources: [], favSources: [], favTopics: [], favCity: "",
  showLive: false, showSidebar: true, showMarkets: true, showClocks: true, showWeather: true, sideWidth: 0, liveCount: LIVE.defaultTiles, liveCols: LIVE.defaultCols, liveWidth: 0, newsHeight: 0, liveSlots: [],
};

// Seçili kaynaklar, favoriler ve panel düzeni.
export const GET = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  const saved = (await kvGet("prefs"))?.value || {};
  const prefs = { ...DEFAULTS, ...saved };
  if (saved.showMarkets === undefined) prefs.showMarkets = saved.showSidebar !== false;
  if (saved.showClocks === undefined) prefs.showClocks = saved.showSidebar !== false;
  if (saved.showWeather === undefined) prefs.showWeather = saved.showSidebar !== false;
  const [src, str] = await Promise.all([query("SELECT id FROM sources"), query("SELECT id FROM streams")]);
  const ids = new Set(src.rows.map((r) => r.id));
  const sids = new Set(str.rows.map((r) => r.id));
  prefs.sources = prefs.sources.filter((x) => ids.has(x));
  prefs.favSources = prefs.favSources.filter((x) => ids.has(x));
  prefs.liveSlots = (prefs.liveSlots || []).map((x) => (sids.has(x) ? x : null));
  return json({ ...prefs, profile: { username: auth.user.username, displayName: auth.user.display_name } });
});

export const PUT = wrap(async (req) => {
  const auth = await authorize(req, "news.view");
  if (auth.response) return auth.response;
  const b = await req.json().catch(() => ({}));
  const patch = {};
  const ints = (a) => (Array.isArray(a) ? [...new Set(a.map(Number).filter(Number.isInteger))].slice(0, 1000) : null);

  if (b.sources !== undefined) {
    const value = ints(b.sources);
    if (value) patch.sources = value;
  }
  if (b.favSources !== undefined) {
    const value = ints(b.favSources);
    if (value) patch.favSources = value;
  }
  if (Array.isArray(b.favTopics)) patch.favTopics = b.favTopics.filter((t) => /^[a-z0-9_]+$/.test(t)).slice(0, 60);
  if (b.favCity !== undefined) patch.favCity = String(b.favCity || "").slice(0, 40);
  if (b.showLive !== undefined) patch.showLive = Boolean(b.showLive);
  if (b.showSidebar !== undefined) patch.showSidebar = Boolean(b.showSidebar);
  if (b.showMarkets !== undefined) patch.showMarkets = Boolean(b.showMarkets);
  if (b.showClocks !== undefined) patch.showClocks = Boolean(b.showClocks);
  if (b.showWeather !== undefined) patch.showWeather = Boolean(b.showWeather);
  if (b.sideWidth !== undefined) {
    const w = parseInt(b.sideWidth, 10) || 0;
    patch.sideWidth = w ? clamp(w, 240, 680) : 0;
  }
  if (b.liveCount !== undefined) patch.liveCount = clamp(parseInt(b.liveCount, 10) || LIVE.defaultTiles, 1, LIVE.maxTiles);
  if (b.liveCols !== undefined) patch.liveCols = clamp(parseInt(b.liveCols, 10) || LIVE.defaultCols, 1, LIVE.maxCols);
  if (b.liveWidth !== undefined) {
    const w = parseInt(b.liveWidth, 10) || 0;
    patch.liveWidth = w ? clamp(w, LIVE.minW, LIVE.maxW) : 0;
  }
  if (b.newsHeight !== undefined) {
    const h = parseInt(b.newsHeight, 10) || 0;
    patch.newsHeight = h ? clamp(h, 280, 4000) : 0;
  }
  if (Array.isArray(b.liveSlots)) {
    patch.liveSlots = b.liveSlots.slice(0, LIVE.maxTiles).map((x) => (x !== null && Number.isInteger(Number(x)) ? Number(x) : null));
  }

  // Atomik JSONB birleştirme: eşzamanlı farklı alan güncellemeleri birbirini ezmez.
  const saved = await query(
    `INSERT INTO kv(key, value, updated_at)
     VALUES('prefs', $1::jsonb, $2)
     ON CONFLICT (key) DO UPDATE
       SET value = kv.value || EXCLUDED.value,
           updated_at = EXCLUDED.updated_at
     RETURNING value`,
    [JSON.stringify(patch), now()]
  );
  return json({ ...DEFAULTS, ...saved.rows[0].value });
});
