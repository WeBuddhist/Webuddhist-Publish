import createClient from "openapi-fetch";
import type { paths } from "./schema";

/**
 * Typed library client for the browser. Requests go through this app's proxy
 * (/api/library/...), which adds the API key on the server.
 *
 *   const { data, error } = await library.GET("/v2/texts", { params: { query: { limit: 20 } } });
 */
export const library = createClient<paths>({ baseUrl: "/api/library" });
