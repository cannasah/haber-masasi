import { TZ_OFFSET_SEC } from "./config.js";

export const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export function wrap(fn) {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      console.error(e);
      return json({ error: String(e?.message || e).slice(0, 300) }, 500);
    }
  };
}

/** "2026-12-13" -> [başlangıç, bitiş) epoch saniye (Türkiye saati). */
export function dayRange(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const start = Date.UTC(y, m - 1, d) / 1000 - TZ_OFFSET_SEC;
  return [start, start + 86400];
}
