import type { components } from "./library/schema";

type Relations = Pick<components["schemas"]["TextOutput"], "translation_of" | "commentary_of">;

/** Whether a text is a translation or commentary of `originalId`, directly or through other texts. */
export async function belongsTo(
  textId: string,
  originalId: string,
  read: (textId: string) => Promise<Relations>,
): Promise<boolean> {
  const { translation_of, commentary_of } = await read(textId);
  const parentId = translation_of ?? commentary_of;
  return !!parentId && (parentId === originalId || belongsTo(parentId, originalId, read));
}
