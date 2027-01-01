"use client";

import { useQuery } from "@tanstack/react-query";
import { unwrap } from "./api";
import { api, library } from "./library/client";

// Requests used by several screens.

type MaybeId = string | null | undefined;

const RARELY_CHANGES = { staleTime: 5 * 60_000 };

/** Puts the variants of each language behind it in one list. */
export function withVariants<T extends object>(languages: (T & { variants: T[] })[]): T[] {
  return languages.flatMap((language) => [language, ...language.variants]);
}

/** All languages, each followed by its variants, such as zh and then zh-Hant. */
export function useLanguages() {
  return api.useQuery(
    "get",
    "/v2/languages",
    {},
    { select: (languages) => withVariants(languages), ...RARELY_CHANGES },
  );
}

export function useTags() {
  return api.useQuery("get", "/v2/tags", {}, RARELY_CHANGES);
}

/** Categories under `parentId`, or the top-level ones when it is null. */
export function useCategories(parentId: string | null) {
  return api.useQuery("get", "/v2/categories", { params: { query: { parent_id: parentId } } }, RARELY_CHANGES);
}

export function useCategory(id: string) {
  return api.useQuery("get", "/v2/categories/{category_id}", { params: { path: { category_id: id } } }, RARELY_CHANGES);
}

export function useText(id: MaybeId) {
  return api.useQuery("get", "/v2/texts/{text_id}", { params: { path: { text_id: id! } } }, { enabled: !!id });
}

const MAX_TEXTS = 100;

/** Several texts by their ID. Those that don't exist are left out. */
export function useTexts(ids: string[]) {
  return useQuery({
    queryKey: ["texts", ids],
    queryFn: async () => {
      const requests = [];
      for (let i = 0; i < ids.length; i += MAX_TEXTS) {
        const query = { id: ids.slice(i, i + MAX_TEXTS), limit: MAX_TEXTS };
        requests.push(unwrap(library.GET("/v2/texts", { params: { query } })));
      }
      const pages = await Promise.all(requests);
      return new Map(pages.flatMap((page) => page.items).map((text) => [text.id, text]));
    },
    enabled: ids.length > 0,
  });
}

export function useTextEditions(textId: MaybeId) {
  const init = { params: { path: { text_id: textId! } } };
  return api.useQuery("get", "/v2/texts/{text_id}/editions", init, { enabled: !!textId });
}

export function useEdition(id: MaybeId) {
  return api.useQuery("get", "/v2/editions/{edition_id}", { params: { path: { edition_id: id! } } }, { enabled: !!id });
}

export function useEditionContent(id: string) {
  return api.useQuery(
    "get",
    "/v2/editions/{edition_id}/content",
    { params: { path: { edition_id: id } } },
    { staleTime: 0 },
  );
}

/** The edition's segmentations, with the default one first. */
export function useSegmentations(editionId: MaybeId) {
  const init = { params: { path: { edition_id: editionId! } } };
  return api.useQuery("get", "/v2/editions/{edition_id}/segmentations", init, { enabled: !!editionId });
}

export function useAudio(id: MaybeId) {
  return api.useQuery("get", "/v2/audios/{audio_id}", { params: { path: { audio_id: id! } } }, { enabled: !!id });
}
