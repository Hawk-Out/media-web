import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

const PUBLIC_PATHS = ["/welcome", "/login", "/signup", "/admin-login"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const pass = () => NextResponse.next();
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return pass();
  }
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    const url = req.nextUrl.clone();
    // The home page shows the landing page first; deep links (e.g. from emails) go straight to sign-in.
    url.pathname = pathname === "/" ? "/welcome" : "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return pass();
}

export const config = {
  // Everything except Next.js internals, uploaded photos and static files.
  matcher: ["/((?!_next/static|_next/image|uploads/|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico)$).*)"],
};
