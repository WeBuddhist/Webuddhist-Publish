import type { components } from "@/lib/library/schema";
import { displayLocalized } from "@/lib/localized";

type Edition = components["schemas"]["EditionOutput"];

/** Short human label for an edition: its type plus incipit title or source. */
export function editionLabel(e: Edition): string {
  const type = e.type.charAt(0).toUpperCase() + e.type.slice(1);
  const name = e.incipit_title ? displayLocalized(e.incipit_title) : e.source;
  return name ? `${type} · ${name}` : `${type} edition`;
}
