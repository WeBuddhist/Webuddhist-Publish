import createFetchClient from "openapi-fetch";
import createQueryClient from "openapi-react-query";
import { apiError } from "../api";
import type { paths } from "./schema";

/** An operation without the X-Application header, because the proxy adds it. */
type WithoutHeader<Op> = Op extends { parameters: infer P }
  ? Omit<Op, "parameters"> & { parameters: Omit<P, "header"> & { header?: never } }
  : Op;

type LibraryPaths = {
  [P in keyof paths]: { [M in keyof paths[P]]: WithoutHeader<paths[P][M]> };
};

/**
 * Typed library client for the browser. Requests go through this app's proxy (/api/library/...), which adds the API key
 * and X-Application on the server. A request that the library refuses throws an ApiError.
 *
 *   const { data } = await library.GET("/v2/texts", { params: { query: { limit: 20 } } });
 */
export const library = createFetchClient<LibraryPaths>({ baseUrl: "/api/library" });

library.use({
  async onResponse({ response }) {
    if (!response.ok) throw await apiError(response);
  },
});

/** The same client as hooks: `api.useQuery("get", "/v2/texts", { params: { query: { limit: 20 } } })`. */
export const api = createQueryClient(library);
