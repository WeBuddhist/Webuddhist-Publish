import type { components } from "./library/schema";
import { displayLocalized } from "./localized.ts";

type Edition = components["schemas"]["EditionOutput"];

/** Short human label for an edition: its type, for whom it is, and its incipit title, style or source. */
export function editionLabel(e: Edition): string {
  const type = e.type.charAt(0).toUpperCase() + e.type.slice(1);
  const name = e.incipit_title ? displayLocalized(e.incipit_title) : (e.style ?? e.source);
  const details = [e.phonetics_for, name].filter(Boolean);
  return details.length ? [type, ...details].join(" · ") : `${type} edition`;
}

/**
 * Whether annotations can be added to the edition and deleted from it. An excerpt shows those of its source edition
 * under the same IDs, so deleting one there would delete it from the source.
 */
export function canAnnotate(edition: Edition | undefined): boolean {
  return !!edition && edition.type !== "excerpt";
}

/** Whether the segments of the edition can be aligned with those of another one. */
export function canAlign(edition: Edition | undefined): boolean {
  return canAnnotate(edition) && edition!.type !== "transliteration";
}
