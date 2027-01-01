import type { NextRequest } from "next/server";
import { getLibraryConfig } from "@/lib/library/config";
import { getAccess } from "@/lib/session";

// Proxy from /api/library/v2/... to <LIBRARY_API_URL>/v2/...
// The library API key is added here, on the server, so it never reaches the browser.

const UPSTREAM_TIMEOUT_MS = 60_000;

function problem(status: number, title: string) {
  return Response.json({ title, status }, { status, headers: { "content-type": "application/problem+json" } });
}

/** The content type alone: no other header is passed on, in either direction. */
function contentType({ headers }: { headers: Headers }): Record<string, string> {
  const type = headers.get("content-type");
  return type ? { "content-type": type } : {};
}

async function proxy(request: NextRequest, ctx: RouteContext<"/api/library/[...path]">) {
  // src/proxy.ts already checks this; checked again here because this route
  // holds the library API key.
  const access = await getAccess();
  if (access.status === "anonymous") return problem(401, "Not logged in");
  if (access.status === "forbidden") return problem(403, "Editor role required");

  // Only the versioned library API is reachable through the proxy.
  const { path } = await ctx.params;
  if (path[0] !== "v2") return problem(404, "Only /api/library/v2/* is proxied");

  const { url, apiKey, application } = getLibraryConfig();
  const target = `${url}/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  const body = await request.arrayBuffer();
  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers: { ...contentType(request), "x-api-key": apiKey, "x-application": application },
      body: body.byteLength ? body : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { ...contentType(upstream), "cache-control": "no-store" },
    });
  } catch (err) {
    console.error(`Library request failed: ${request.method} ${target}`, err);
    return err instanceof DOMException && err.name === "TimeoutError"
      ? problem(504, "The library API did not respond in time")
      : problem(502, "Could not reach the library API");
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
