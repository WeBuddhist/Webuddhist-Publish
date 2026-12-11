import type { components } from "./library/schema";

type S = components["schemas"];

// Option lists for the library's enum fields, with readable labels.

export const LICENSES: { value: S["LicenseType"]; label: string }[] = [
  { value: "public", label: "Public domain" },
  { value: "cc0", label: "CC0" },
  { value: "cc-by", label: "CC BY" },
  { value: "cc-by-sa", label: "CC BY-SA" },
  { value: "cc-by-nd", label: "CC BY-ND" },
  { value: "cc-by-nc", label: "CC BY-NC" },
  { value: "cc-by-nc-sa", label: "CC BY-NC-SA" },
  { value: "cc-by-nc-nd", label: "CC BY-NC-ND" },
  { value: "copyrighted", label: "Copyrighted" },
  { value: "unknown", label: "Unknown" },
];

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

export const SEGMENT_TYPES: S["SegmentType"][] = [
  "paragraph",
  "verse",
  "title",
  "front_matter",
  "back_matter",
  "top_segment",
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

export const AUDIO_FORMATS: S["AudioFormat"][] = ["mp3", "wav", "m4a", "ogg", "flac"];
