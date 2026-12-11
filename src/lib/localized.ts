/** Language code → text, as the library stores titles and names. */
export type Localized = Record<string, string>;

const PREFERRED = ["en", "bo"];

/** Picks one value to show: English, then Tibetan, then the first one. */
export function displayLocalized(value: Localized | null | undefined, fallback = "—"): string {
  if (!value) return fallback;
  for (const lang of PREFERRED) {
    if (value[lang]) return value[lang];
  }
  const first = Object.values(value)[0];
  return first || fallback;
}

/** Drops empty languages; returns null when nothing is left. */
export function cleanLocalized(value: Localized | null | undefined): Localized | null {
  if (!value) return null;
  const entries = Object.entries(value)
    .map(([k, v]) => [k.trim(), v.trim()] as const)
    .filter(([k, v]) => k && v);
  return entries.length ? Object.fromEntries(entries) : null;
}
