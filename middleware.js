import { NextResponse } from "next/server";
import { verifySession, createSession, COOKIE } from "./lib/auth";

const OPEN = new Set(["/login", "/api/login", "/api/cron", "/api/health"]);

export async function middleware(req) {
  const { pathname } = req.nextUrl;
  if (OPEN.has(pathname)) return NextResponse.next();
  const iat = await verifySession(req.cookies.get(COOKIE)?.value);
  if (iat) {
    const res = NextResponse.next();
    // Kullanıldıkça oturum tazelenir: boşta kalma süresi son işlemden itibaren sayılır
    if (Date.now() / 1000 - iat > 120) {
      const secure = (req.headers.get("x-forwarded-proto") || req.nextUrl.protocol.replace(":", "")) === "https";
      res.cookies.set(COOKIE, await createSession(), { path: "/", httpOnly: true, sameSite: "lax", secure });
    }
    return res;
  }
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|(?:logo|favicon|icon|apple-touch-icon)[\\w-]*\\.(?:png|svg|ico|jpg|jpeg|webp)).*)"],
};
