import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);
const PRIMARY_HOST = "kedacec.edu.ge";

export default function proxy(req: NextRequest) {
  const host = req.headers.get("host") ?? "";
  // www → apex, 301 (Vercel's domain redirect does this too; kept here as a safety net).
  if (host === "www.kedacec.edu.ge") {
    const url = req.nextUrl.clone();
    url.host = PRIMARY_HOST;
    url.protocol = "https";
    url.port = "";
    return NextResponse.redirect(url, 301);
  }

  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") return NextResponse.next();
    const hasSession =
      req.cookies.has("authjs.session-token") || req.cookies.has("__Secure-authjs.session-token");
    if (!hasSession) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    // Full session + role checks happen server-side in the admin layout and in every action.
    return NextResponse.next();
  }
  return intl(req);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)", "/admin/:path*"],
};
