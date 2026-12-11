import { NextResponse, type NextRequest } from "next/server";
import { getAuth0 } from "@/lib/auth0";
import { getAccess, isDevBypass } from "@/lib/session";

// Runs before every matched request. Mounts the Auth0 routes (/auth/login,
// /auth/logout, /auth/callback, ...) and keeps every other page and API route
// for logged-in editors only.

const PUBLIC_PATHS = new Set(["/api/health"]);
const FORBIDDEN_PATH = "/forbidden";

function problem(status: number, title: string) {
  return NextResponse.json(
    { title, status },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isDevBypass() && !pathname.startsWith("/auth/")) {
    return NextResponse.next();
  }

  const authResponse = await getAuth0().middleware(request);

  if (pathname.startsWith("/auth/") || PUBLIC_PATHS.has(pathname)) {
    return authResponse;
  }

  const isApi = pathname.startsWith("/api/");
  const access = await getAccess(request);

  if (access.status === "anonymous") {
    if (isApi) return problem(401, "Not logged in");
    const loginUrl = new URL("/auth/login", request.url);
    loginUrl.searchParams.set("returnTo", pathname + search);
    return NextResponse.redirect(loginUrl);
  }

  // Logged-in users without the editor role may only see the "no access" page.
  if (access.status === "forbidden" && pathname !== FORBIDDEN_PATH) {
    if (isApi) return problem(403, "Editor role required");
    return NextResponse.redirect(new URL(FORBIDDEN_PATH, request.url));
  }

  // Return the SDK's response so rolling-session cookie updates are kept.
  return authResponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"],
};
