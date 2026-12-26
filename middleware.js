import { NextResponse } from "next/server";
import { COOKIE } from "./lib/auth";
import { getUserFromSession } from "./lib/user-auth";

const OPEN = new Set(["/login", "/api/login", "/api/cron", "/api/health"]);

export async function middleware(req) {
  const { pathname } = req.nextUrl;
  if (OPEN.has(pathname)) return NextResponse.next();

  try {
    const token = req.cookies.get(COOKIE)?.value;
    const user = await getUserFromSession(token);
    if (user) return NextResponse.next();
  } catch (error) {
    console.error("Session verification failed:", error);
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Kimlik doğrulama hizmeti şu anda kullanılamıyor." }, { status: 503 });
    }
    return new NextResponse("Kimlik doğrulama hizmeti şu anda kullanılamıyor.", { status: 503 });
  }

  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|world-map-login\\.png|world-map\\.png|(?:logo|favicon|icon|apple-touch-icon)[\\w-]*\\.(?:png|svg|ico|jpg|jpeg|webp)).*)"],
};
