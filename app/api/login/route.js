import { query, now } from "@/lib/db";
import { json, wrap } from "@/lib/api";
import { COOKIE } from "@/lib/auth";
import { ensureInitialAdmin, findUserForLogin, verifyPassword, createUserSession } from "@/lib/user-auth";

export const dynamic = "force-dynamic";

export const POST = wrap(async (req) => {
  try {
    await ensureInitialAdmin();
  } catch (error) {
    return json({ error: error?.message || "İlk yönetici hesabı kurulamadı." }, 503);
  }

  const body = await req.json().catch(() => ({}));
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "bilinmiyor";
  const t = now();

  try {
    const c = await query("SELECT COUNT(*)::int AS n FROM login_attempts WHERE ip=$1 AND ts>$2", [ip, t - 900]);
    if (c.rows[0].n >= 8) return json({ error: "Çok fazla hatalı deneme. 15 dakika sonra tekrar dene." }, 429);
  } catch {}

  const user = await findUserForLogin(body.user);
  const valid = Boolean(user?.is_active && await verifyPassword(String(body.pass || ""), user.password_hash));
  if (!valid) {
    await query("INSERT INTO login_attempts(ip,ts) VALUES($1,$2)", [ip, t]).catch(() => {});
    return json({ error: "Kullanıcı adı veya şifre hatalı." }, 401);
  }
  await query("DELETE FROM login_attempts WHERE ip=$1", [ip]).catch(() => {});
  await query("UPDATE users SET last_login_at=$2, updated_at=$2 WHERE id=$1", [user.id, t]);

  const token = await createUserSession(user.id, {
    userAgent: req.headers.get("user-agent")?.slice(0, 500) || null,
    ip: ip.slice(0, 100),
  });
  const secure = (req.headers.get("x-forwarded-proto") || new URL(req.url).protocol.replace(":", "")) === "https";
  const maxAge = Math.max(1, Number.parseInt(process.env.SESSION_MAX_HOURS || "24", 10) || 24) * 3600;
  const res = json({ ok: true, user: { username: user.username, displayName: user.display_name, mustChangePassword: user.must_change_password } });
  res.headers.append("Set-Cookie", `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`);
  return res;
});
