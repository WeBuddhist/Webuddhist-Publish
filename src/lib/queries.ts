"use client";

import { useQuery } from "@tanstack/react-query";
import { unwrap } from "./api";
import { library } from "./library/client";

// Shared lookups used by many screens. Each list is fetched once and cached.

export function useLanguages() {
  return useQuery({
    queryKey: ["languages"],
    queryFn: () => unwrap(library.GET("/v2/languages")),
    staleTime: 5 * 60_000,
  });
}
