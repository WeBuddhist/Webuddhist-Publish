import assert from "node:assert/strict";
import { test } from "node:test";
import { belongsTo } from "./texts.ts";

const parents: Record<string, { translation_of?: string; commentary_of?: string }> = {
  root: {},
  translation: { translation_of: "root" },
  commentary: { commentary_of: "root" },
  commentaryTranslation: { translation_of: "commentary" },
};
const check = (textId: string, originalId: string) =>
  belongsTo(textId, originalId, async (id) => ({ translation_of: null, commentary_of: null, ...parents[id] }));

test("a translation or commentary belongs to its original, also through another text", async () => {
  assert.equal(await check("translation", "root"), true);
  assert.equal(await check("commentary", "root"), true);
  assert.equal(await check("commentaryTranslation", "commentary"), true);
  assert.equal(await check("commentaryTranslation", "root"), true);
});

test("an original doesn't belong to its translation or commentary", async () => {
  assert.equal(await check("root", "translation"), false);
  assert.equal(await check("root", "commentaryTranslation"), false);
});

test("a text belongs neither to itself nor to another text of the same original", async () => {
  assert.equal(await check("root", "root"), false);
  assert.equal(await check("translation", "translation"), false);
  assert.equal(await check("translation", "commentary"), false);
});
