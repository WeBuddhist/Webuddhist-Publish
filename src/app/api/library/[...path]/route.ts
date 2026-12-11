import type { NextRequest } from "next/server";
import { getLibraryConfig } from "@/lib/library/config";

// Proxy from /api/library/v2/... to <LIBRARY_API_URL>/v2/...
// The library API key is added here, on the server, so it never reaches the browser.

const FORWARD_REQUEST_HEADERS = ["accept", "content-type", "x-application"];
const FORWARD_RESPONSE_HEADERS = ["content-type", "content-disposition", "location"];
const UPSTREAM_TIMEOUT_MS = 60_000;

function problem(status: number, title: string, detail?: string) {
  return Response.json(
    { title, status, detail },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

async function proxy(request: NextRequest, ctx: RouteContext<"/api/library/[...path]">) {
  const { path } = await ctx.params;

  // Only the versioned library API is reachable through the proxy.
  if (path[0] !== "v2") {
    return problem(404, "Not Found", "Only /api/library/v2/* is proxied");
  }

  let config;
  try {
    config = getLibraryConfig();
  } catch (err) {
    console.error(err);
    return problem(500, "Proxy not configured", "Library API settings are missing on the server");
  }

  const target = `${config.url}/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;

  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (!headers.has("x-application") && config.application) {
    headers.set("x-application", config.application);
  }
  headers.set("x-api-key", config.apiKey);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (err) {
    console.error(`Library request failed: ${request.method} ${target}`, err);
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    return timedOut
      ? problem(504, "Gateway Timeout", "The library API did not respond in time")
      : problem(502, "Bad Gateway", "Could not reach the library API");
  }

  const responseHeaders = new Headers({ "cache-control": "no-store" });
  for (const name of FORWARD_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
