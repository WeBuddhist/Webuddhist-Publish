import type { paths } from "./schema";

/**
 * The library paths with the X-Application header left out of every operation:
 * the proxy (and libraryServer) add it from LIBRARY_APPLICATION, so callers
 * never pass it.
 */
type WithoutHeader<Op> = Op extends { parameters: infer P }
  ? Omit<Op, "parameters"> & { parameters: Omit<P, "header"> & { header?: never } }
  : Op;

export type LibraryPaths = {
  [P in keyof paths]: { [M in keyof paths[P]]: WithoutHeader<paths[P][M]> };
};
