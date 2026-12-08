import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

/**
 * Route protection: runs on the server before protected pages render.
 * No session cookie → redirect to /login?next=<requested path>.
 * This is an optimistic check (cookie present). Real authorization happens in the FastAPI backend (Firebase ID token on every call).
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

// Every page that needs login. Add new app routes here (matchers must be static literals).
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/habits/:path*",
    "/forecast/:path*",
    "/progress/:path*",
    "/coach/:path*",
    "/settings/:path*",
    "/check-in/:path*",
    "/onboarding/:path*",
  ],
};
