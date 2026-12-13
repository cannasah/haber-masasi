import { httpGet } from "./feeds.js";
import { query, kvGet, kvSet, now } from "./db.js";
import { CITIES } from "./config.js";

async function getJson(url, timeout = 8000) {
  const res = await httpGet(url, { accept: "application/json", timeout });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Kur ve bitcoin. Kaynak sırası: CoinGecko (anlık) → doğrulama/yedek: open.er-api (günlük). */
export async function refreshMarkets() {
  const t = now();
  let cg = null;
  let fx = null;
  const errors = [];

  try {
    const j = await getJson(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,try,eur&include_24hr_change=true"
    );
    if (j.bitcoin?.usd && j.bitcoin?.try && j.bitcoin?.eur) cg = j.bitcoin;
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
  if (usdTry == null && !cg) throw new Error("Kur kaynaklarına ulaşılamadı: " + errors.join("; "));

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
    change: {
      usdTry: chg(usdTry, o?.usd_try),
      eurTry: chg(eurTry, o?.eur_try),
      btcUsd: cg?.usd_24h_change ?? chg(btcUsd, o?.btc_usd),
      btcTry: chg(btcTry, o?.btc_try),
    },
    errors,
  };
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
