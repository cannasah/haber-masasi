import { COOKIE } from "@/lib/auth";
import { json } from "@/lib/api";
import { getUserFromSession, hasPermission } from "@/lib/user-auth";

/** Authenticate the request and enforce a permission on the server. */
export async function authorize(req, permission) {
  const token = req.cookies?.get(COOKIE)?.value;
  const user = await getUserFromSession(token);
  if (!user) return { user: null, response: json({ error: "Giriş gerekli." }, 401) };
  if (permission && !(await hasPermission(user.id, permission))) {
    return { user: null, response: json({ error: "Bu işlem için yetkin yok." }, 403) };
  }
  return { user, response: null };
}
