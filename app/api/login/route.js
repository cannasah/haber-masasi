import { query, now } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { authConfigured, checkCredentials, createSession, COOKIE, SESSION_SEC } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const POST = wrap(async (req) => {
  if (!authConfigured()) return json({ error: "ADMIN_USER ve ADMIN_PASS ortam değişkenleri ayarlanmamış." }, 503);
  const body = await req.json().catch(() => ({}));
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "bilinmiyor";
  const t = now();

  try {
    const c = await query("SELECT COUNT(*)::int AS n FROM login_attempts WHERE ip=$1 AND ts>$2", [ip, t - 900]);
    if (c.rows[0].n >= 8) return json({ error: "Çok fazla hatalı deneme. 15 dakika sonra tekrar dene." }, 429);
  } catch {}

  if (!checkCredentials(body.user, body.pass)) {
    await query("INSERT INTO login_attempts(ip,ts) VALUES($1,$2)", [ip, t]).catch(() => {});
    return json({ error: "Kullanıcı adı veya şifre hatalı." }, 401);
  }
  await query("DELETE FROM login_attempts WHERE ip=$1", [ip]).catch(() => {});

  const token = await createSession();
  const secure = (req.headers.get("x-forwarded-proto") || new URL(req.url).protocol.replace(":", "")) === "https";
  const res = json({ ok: true });
  res.headers.append(
    "Set-Cookie",
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SEC}${secure ? "; Secure" : ""}`
  );
  return res;
});
