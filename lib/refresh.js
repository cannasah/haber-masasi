import { query, kvGet, kvSet, acquireLease, releaseLease, now } from "./db.js";
import { fetchSource, enrichImages } from "./feeds.js";
import { refreshMarkets, refreshWeather } from "./markets.js";
import { fold, prepareCustom } from "./text.js";
import { MAX_ITEMS, RETENTION_DAYS, REFRESH_INTERVAL_SEC } from "./config.js";

async function tgSend(text) {
  const token = process.env.TELEGRAM_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {}
}

async function prune() {
  const t = now();
  if (RETENTION_DAYS > 0) {
    await query("DELETE FROM items WHERE published < $1 AND posted_at IS NULL", [t - RETENTION_DAYS * 86400]);
  }
  // En fazla MAX_ITEMS haber: yayınlandı işaretliler korunur, kalan kotayı en yeni haberler kullanır.
  const p = await query("SELECT COUNT(*)::int AS n FROM items WHERE posted_at IS NOT NULL");
  const keep = Math.max(MAX_ITEMS - p.rows[0].n, 0);
  await query(
    `DELETE FROM items WHERE id IN (
       SELECT id FROM items WHERE posted_at IS NULL ORDER BY published DESC, id DESC OFFSET $1)`,
    [keep]
  );
  await query("DELETE FROM market_ticks WHERE ts < $1", [t - 8 * 86400]);
  await query("DELETE FROM login_attempts WHERE ts < $1", [t - 86400]);
}

/** Tüm kaynakları, kuru ve havayı çeker. Aynı anda tek çalıştırıcı olur. */
export async function runRefresh() {
  if (!(await acquireLease("refresh", 120))) return { skipped: true, reason: "Başka bir çekme sürüyor" };
  const t0 = Date.now();
  const deadline = t0 + 48_000;
  try {
    const sources = (await query("SELECT * FROM sources ORDER BY id")).rows;
    const kws = (await query("SELECT keyword FROM alerts")).rows.map((r) => [r.keyword, fold(r.keyword)]);
    const custom = prepareCustom((await query("SELECT id, keywords FROM topics")).rows);

    const stats = { sources: sources.length, failed: 0, inserted: 0, images: 0 };
    const hits = [];
    const queue = [...sources];
    async function feedWorker() {
      while (queue.length && Date.now() < deadline - 8000) {
        const src = queue.shift();
        try {
          const { inserted } = await fetchSource(src, custom);
          stats.inserted += inserted.length;
          const recent = now() - 3 * 3600;
          for (const it of inserted) {
            if (it.published < recent || !kws.length) continue;
            const text = fold(it.title + " " + it.summary);
            const found = kws.filter(([, f]) => text.includes(f)).map(([k]) => k);
            if (found.length) hits.push({ ...it, source: src.name, found });
          }
        } catch (e) {
          stats.failed++;
          const msg = e?.name === "AbortError" ? "Zaman aşımı" : String(e?.message || e).slice(0, 200);
          await query("UPDATE sources SET last_error=$1 WHERE id=$2", [msg, src.id]).catch(() => {});
        }
      }
    }
    const errors = {};
    const feedsP = Promise.all(Array.from({ length: 8 }, feedWorker));
    const marketsP = refreshMarkets().then(() => true).catch((e) => ((errors.markets = e.message), false));
    const weatherP = refreshWeather().then(() => true).catch((e) => ((errors.weather = e.message), false));
    await feedsP;
    const [marketsOk, weatherOk] = await Promise.all([marketsP, weatherP]);

    if (Date.now() < deadline - 5000) {
      try {
        stats.images = await enrichImages(20, deadline);
      } catch {}
    }
    await prune().catch(() => {});

    for (const h of hits.slice(0, 8)) {
      await tgSend(`🔔 ${h.found.join(", ")}\n${h.title}\n${h.source}\n${h.link}`);
    }
    const summary = { ts: now(), ms: Date.now() - t0, ...stats, marketsOk, weatherOk, errors };
    await kvSet("last_refresh", summary);
    return summary;
  } finally {
    await releaseLease("refresh").catch(() => {});
  }
}

/** Veri 5 dakikadan eskiyse yeniler (sayfa açıkken tetiklenir). */
export async function maybeRefresh() {
  const last = await kvGet("last_refresh");
  if (last && now() - last.value.ts < REFRESH_INTERVAL_SEC) return { fresh: true, last: last.value };
  return runRefresh();
}
