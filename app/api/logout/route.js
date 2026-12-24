import { json, wrap } from "@/lib/api";
import { COOKIE } from "@/lib/auth";
import { getUserFromSession, revokeUserSession } from "@/lib/user-auth";

export const dynamic = "force-dynamic";

export const POST = wrap(async (req) => {
  const token = req.cookies.get(COOKIE)?.value;
  if (token) {
    const user = await getUserFromSession(token, { touch: false });
    if (user) await revokeUserSession(user.session_id);
  }
  const res = json({ ok: true });
  res.headers.append("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  return res;
});
