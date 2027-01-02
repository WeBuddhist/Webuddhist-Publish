"use client";

import { useEffect, useState } from "react";

const DELAY_MS = 300;

/** What the library needs at least to search for names, titles and content. */
export const MIN_CHARACTERS = 2;

/**
 * The text to search for once typing pauses, to send one request for a word and not one per letter. It is undefined
 * while the text is shorter than `minCharacters`.
 */
export function useSearchTerm(text: string, minCharacters = 1): string | undefined {
  const [term, setTerm] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text), DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);
  const trimmed = term.trim();
  return trimmed.length >= minCharacters ? trimmed : undefined;
}
