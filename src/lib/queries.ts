"use client";

import { useQuery } from "@tanstack/react-query";
import { ApiError, unwrap } from "./api";
import { library } from "./library/client";

// Shared lookups used by many screens. Each list is fetched once and cached.

export function useLanguages() {
  return useQuery({
    queryKey: ["languages"],
    queryFn: () => unwrap(library.GET("/v2/languages")),
    staleTime: 5 * 60_000,
  });
}

export function useTags() {
  return useQuery({
    queryKey: ["tags"],
    queryFn: () => unwrap(library.GET("/v2/tags")),
    staleTime: 5 * 60_000,
  });
}

/** Categories under `parentId`, or the top-level ones when it is null. */
export function useCategories(parentId: string | null) {
  return useQuery({
    queryKey: ["categories", "children", parentId],
    queryFn: () =>
      unwrap(library.GET("/v2/categories", { params: { query: parentId ? { parent_id: parentId } : {} } })),
    staleTime: 5 * 60_000,
  });
}

export function useText(id: string | null | undefined) {
  return useQuery({
    queryKey: ["texts", "one", id],
    queryFn: () => unwrap(library.GET("/v2/texts/{text_id}", { params: { path: { text_id: id! } } })),
    enabled: !!id,
  });
}

export function useEdition(id: string | null | undefined) {
  return useQuery({
    queryKey: ["editions", "one", id],
    queryFn: () => unwrap(library.GET("/v2/editions/{edition_id}", { params: { path: { edition_id: id! } } })),
    enabled: !!id,
  });
}

export function useTextEditions(textId: string | null | undefined) {
  return useQuery({
    queryKey: ["editions", "of-text", textId],
    queryFn: () => unwrap(library.GET("/v2/texts/{text_id}/editions", { params: { path: { text_id: textId! } } })),
    enabled: !!textId,
  });
}

export function useEditionContent(id: string | null | undefined) {
  return useQuery({
    queryKey: ["editions", "content", id],
    queryFn: () =>
      unwrap(library.GET("/v2/editions/{edition_id}/content", { params: { path: { edition_id: id! } } })),
    enabled: !!id,
    staleTime: 0,
  });
}

/** The edition's segmentation, or null when it has none. */
export function useSegmentation(editionId: string | null | undefined) {
  return useQuery({
    queryKey: ["segmentation", editionId],
    queryFn: async () => {
      try {
        return await unwrap(
          library.GET("/v2/editions/{edition_id}/segmentation", { params: { path: { edition_id: editionId! } } }),
        );
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
    enabled: !!editionId,
  });
}

export function useCategory(id: string | null | undefined) {
  return useQuery({
    queryKey: ["categories", "one", id],
    queryFn: () => unwrap(library.GET("/v2/categories/{category_id}", { params: { path: { category_id: id! } } })),
    enabled: !!id,
    staleTime: 5 * 60_000,
  });
}

export function useAudio(id: string | null | undefined) {
  return useQuery({
    queryKey: ["audios", id],
    queryFn: () => unwrap(library.GET("/v2/audios/{audio_id}", { params: { path: { audio_id: id! } } })),
    enabled: !!id,
  });
}

export function useRecording(id: string | null | undefined) {
  return useQuery({
    queryKey: ["recordings", id],
    queryFn: () =>
      unwrap(library.GET("/v2/recordings/{recording_id}", { params: { path: { recording_id: id! } } })),
    enabled: !!id,
  });
}
