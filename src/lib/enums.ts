import type { components } from "./library/schema";

type S = components["schemas"];

// Option lists for the library's enum fields, with readable labels.

export const LICENSES: Record<S["LicenseType"], string> = {
  public: "Public domain",
  cc0: "CC0",
  "cc-by": "CC BY",
  "cc-by-sa": "CC BY-SA",
  "cc-by-nd": "CC BY-ND",
  "cc-by-nc": "CC BY-NC",
  "cc-by-nc-sa": "CC BY-NC-SA",
  "cc-by-nc-nd": "CC BY-NC-ND",
  copyrighted: "Copyrighted",
  unknown: "Unknown",
};

export const ROLES: S["ContributorRole"][] = [
  "author",
  "translator",
  "reviser",
  "scholar",
  "narrator",
  "singer",
  "musician",
];

/** Roles the library accepts on an audio (the performers). */
export const AUDIO_ROLES: S["ContributorRole"][] = ["narrator", "singer", "musician"];

export const EDITION_TYPES: { value: S["EditionType"]; label: string; help: string }[] = [
  { value: "diplomatic", label: "Diplomatic", help: "Transcription of one witness" },
  { value: "critical", label: "Critical", help: "Edited from several witnesses" },
  { value: "collated", label: "Collated", help: "Several witnesses compared" },
  { value: "excerpt", label: "Excerpt", help: "Made of spans of another edition" },
];

export const BIBLIOGRAPHY_TYPES: S["BibliographyType"][] = [
  "title",
  "alt_title",
  "author",
  "person",
  "colophon",
  "incipit",
  "alt_incipit",
];
