import { httpGet } from "./feeds.js";
import { query, kvGet, kvSet, now } from "./db.js";
import { CITIES } from "./config.js";

async function getJson(url, timeout = 8000) {
  const res = await httpGet(url, { accept: "application/json", timeout });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/** Yahoo Finance grafik ucu (resmi olmayan, anahtarsız): son fiyat + önceki kapanışa göre değişim. */
async function yahoo(symbol) {
  let lastErr;
  for (const host of ["query1", "query2"]) {
    try {
      const res = await httpGet(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`, {
        accept: "application/json", timeout: 8000, headers: { "User-Agent": BROWSER_UA },
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const r = (await res.json())?.chart?.result?.[0];
      const price = r?.meta?.regularMarketPrice;
      if (!(price > 0)) throw new Error("veri yok");
      const closes = (r.indicators?.quote?.[0]?.close || []).filter((v) => v != null);
      const prev = closes.length >= 2 ? closes[closes.length - 2] : r.meta.previousClose ?? null;
      return { price, chg: prev ? ((price - prev) / prev) * 100 : null };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

/** Kur, bitcoin, altın, gümüş ve BIST 100. Kaynak sırası: CoinGecko (anlık) → doğrulama/yedek: open.er-api (günlük). */
export async function refreshMarkets() {
  const t = now();
  let cg = null;
  let paxg = null;
  let fx = null;
  const errors = [];

  try {
    const j = await getJson(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,pax-gold&vs_currencies=usd,try,eur&include_24hr_change=true"
    );
    if (j.bitcoin?.usd && j.bitcoin?.try && j.bitcoin?.eur) cg = j.bitcoin;
    paxg = j["pax-gold"]?.usd ? j["pax-gold"] : null;
  } catch (e) {
    errors.push("coingecko: " + e.message);
  }

  // Günlük referans kur (gerçek döviz); 6 saatte bir yenilenir
  try {
    const cached = await kvGet("fx_ref");
    if (cached && t - cached.updatedAt < 6 * 3600) fx = cached.value;
    else {
      const j = await getJson("https://open.er-api.com/v6/latest/USD");
      if (j.result === "success" && j.rates?.TRY && j.rates?.EUR) {
        fx = { usdTry: j.rates.TRY, eurTry: j.rates.TRY / j.rates.EUR };
        await kvSet("fx_ref", fx);
      }
    }
  } catch (e) {
    errors.push("er-api: " + e.message);
    const cached = await kvGet("fx_ref");
    if (cached) fx = cached.value;
  }

  let usdTry = null;
  let eurTry = null;
  let fiatSource = "";
  if (cg) {
    const iu = cg.try / cg.usd;
    const ie = cg.try / cg.eur;
    // Çapraz hesap, günlük referanstan %2'den fazla saparsa referansa güven
    if (!fx || (Math.abs(iu / fx.usdTry - 1) < 0.02 && Math.abs(ie / fx.eurTry - 1) < 0.02)) {
      usdTry = iu;
      eurTry = ie;
      fiatSource = "CoinGecko çapraz kur";
    }
  }
  if (usdTry == null && fx) {
    usdTry = fx.usdTry;
    eurTry = fx.eurTry;
    fiatSource = "open.er-api günlük kur";
  }
  if (usdTry == null && !cg) errors.push("kur kaynaklarına ulaşılamadı");

  const [bistR, goldR, silverR] = await Promise.allSettled([yahoo("XU100.IS"), yahoo("GC=F"), yahoo("SI=F")]);
  const val = (r, name) => (r.status === "fulfilled" ? r.value : (errors.push(name + ": " + (r.reason?.message || r.reason)), null));
  const bist = val(bistR, "BIST100");
  let gold = val(goldR, "altın");
  const silver = val(silverR, "gümüş");
  if (!gold && paxg) gold = { price: paxg.usd, chg: paxg.usd_24h_change ?? null }; // yedek: PAX Gold (1 token = 1 ons altın)
  const btcUsd = cg?.usd ?? null;
  const btcTry = cg?.try ?? null;
  if (usdTry != null) {
    await query(
      `INSERT INTO market_ticks(ts,usd_try,eur_try,btc_usd,btc_try) VALUES($1,$2,$3,$4,$5) ON CONFLICT (ts) DO NOTHING`,
      [t, usdTry, eurTry, btcUsd, btcTry]
    );
  }

  // 24 saat önceki en yakın kayıt
  const old = await query(`SELECT * FROM market_ticks WHERE ts <= $1 AND ts > $2 ORDER BY ts DESC LIMIT 1`, [t - 23 * 3600, t - 30 * 3600]);
  const o = old.rows[0];
  const chg = (cur, prev) => (cur != null && prev ? ((cur - prev) / prev) * 100 : null);
  const out = {
    updated: t,
    fiatSource,
    usdTry,
    eurTry,
    btcUsd,
    btcTry,
    bist: bist ? { value: bist.price, chg: bist.chg } : null,
    gold: gold ? { ozUsd: gold.price, gramTry: usdTry != null ? (gold.price / 31.1034768) * usdTry : null, chg: gold.chg } : null,
    silver: silver ? { ozUsd: silver.price, chg: silver.chg } : null,
    change: {
      usdTry: chg(usdTry, o?.usd_try),
      eurTry: chg(eurTry, o?.eur_try),
      btcUsd: cg?.usd_24h_change ?? chg(btcUsd, o?.btc_usd),
      btcTry: chg(btcTry, o?.btc_try),
    },
    errors,
  };
  if (usdTry == null && btcUsd == null && !bist && !gold && !silver) throw new Error("Piyasa verisine ulaşılamadı: " + errors.join("; "));
  await kvSet("markets", out);
  return out;
}

export async function refreshWeather() {
  const p = new URLSearchParams({
    latitude: CITIES.map((c) => c.lat).join(","),
    longitude: CITIES.map((c) => c.lon).join(","),
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    forecast_days: "4",
    timezone: "Europe/Istanbul",
  });
  let j = await getJson("https://api.open-meteo.com/v1/forecast?" + p, 10000);
  if (!Array.isArray(j)) j = [j];
  const cities = CITIES.map((c, i) => {
    const r = j[i];
    if (!r?.current) return null;
    return {
      name: c.name,
      country: c.country,
      temp: r.current.temperature_2m,
      feels: r.current.apparent_temperature,
      humidity: r.current.relative_humidity_2m,
      wind: r.current.wind_speed_10m,
      code: r.current.weather_code,
      isDay: r.current.is_day === 1,
      daily: (r.daily?.time || []).map((d, k) => ({
        date: d,
        max: r.daily.temperature_2m_max[k],
        min: r.daily.temperature_2m_min[k],
        code: r.daily.weather_code[k],
        pop: r.daily.precipitation_probability_max?.[k],
      })),
    };
  }).filter(Boolean);
  if (!cities.length) throw new Error("Hava durumu verisi boş geldi");
  const out = { updated: now(), cities };
  await kvSet("weather", out);
  return out;
}
