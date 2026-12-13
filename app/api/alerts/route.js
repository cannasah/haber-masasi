import { query } from "@/lib/db";
import { json, wrap } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = wrap(async () => json((await query("SELECT id, keyword FROM alerts ORDER BY keyword")).rows));

export const POST = wrap(async (req) => {
  const b = await req.json().catch(() => ({}));
  const kw = String(b.keyword || "").trim().slice(0, 60);
  if (kw.length < 2) return json({ error: "En az 2 harf yaz" }, 400);
  try {
    await query("INSERT INTO alerts(keyword) VALUES($1)", [kw]);
  } catch (e) {
    if (e.code === "23505") return json({ error: "Bu kelime zaten ekli" }, 400);
    throw e;
  }
  return json({ ok: true });
});
