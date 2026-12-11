import "server-only";
import createClient from "openapi-fetch";
import { getLibraryConfig } from "./config";
import type { paths } from "./schema";

/**
 * Typed library client for server code (server components, server actions).
 * Calls the library API directly with the API key; never import it in client code.
 */
export function libraryServer() {
  const { url, apiKey, application } = getLibraryConfig();
  return createClient<paths>({
    baseUrl: url,
    headers: {
      "X-API-Key": apiKey,
      ...(application ? { "X-Application": application } : {}),
    },
    cache: "no-store",
  });
}
