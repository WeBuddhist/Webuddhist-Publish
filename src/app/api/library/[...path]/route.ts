import type { NextRequest } from "next/server";
import { getLibraryConfig } from "@/lib/library/config";
import { getAccess } from "@/lib/session";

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

function pickHeaders(source: Headers, names: string[]): Headers {
  const picked = new Headers();
  for (const name of names) {
    const value = source.get(name);
    if (value) picked.set(name, value);
  }
  return picked;
}

async function fetchUpstream(
  target: string,
  init: { method: string; headers: Headers; body?: ArrayBuffer },
): Promise<{ upstream: Response } | { error: Response }> {
  try {
    const upstream = await fetch(target, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    return { upstream };
  } catch (err) {
    console.error(`Library request failed: ${init.method} ${target}`, err);
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    return {
      error: timedOut
        ? problem(504, "Gateway Timeout", "The library API did not respond in time")
        : problem(502, "Bad Gateway", "Could not reach the library API"),
    };
  }
}

async function proxy(request: NextRequest, ctx: RouteContext<"/api/library/[...path]">) {
  // src/proxy.ts already checks this; checked again here because this route
  // holds the library API key.
  const access = await getAccess();
  if (access.status === "anonymous") return problem(401, "Not logged in");
  if (access.status === "forbidden") return problem(403, "Editor role required");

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

  const headers = pickHeaders(request.headers, FORWARD_REQUEST_HEADERS);
  if (!headers.has("x-application") && config.application) {
    headers.set("x-application", config.application);
  }
  headers.set("x-api-key", config.apiKey);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.arrayBuffer() : undefined;

  const result = await fetchUpstream(target, {
    method: request.method,
    headers,
    body: body && body.byteLength > 0 ? body : undefined,
  });
  if ("error" in result) return result.error;
  const { upstream } = result;

  const responseHeaders = pickHeaders(upstream.headers, FORWARD_RESPONSE_HEADERS);
  responseHeaders.set("cache-control", "no-store");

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
