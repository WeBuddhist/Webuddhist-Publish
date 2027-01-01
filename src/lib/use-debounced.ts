"use client";

import { useEffect, useState } from "react";

const DELAY_MS = 300;

/** The value once it has stayed the same for a moment, to send one request for a word and not one per letter. */
export function useDebounced<T>(value: T): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
}
