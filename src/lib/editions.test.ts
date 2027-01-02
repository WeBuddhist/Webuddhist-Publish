import assert from "node:assert/strict";
import { test } from "node:test";
import { canAlign, canAnnotate, editionLabel } from "./editions.ts";

type Edition = Parameters<typeof editionLabel>[0];

const edition: Edition = { type: "critical", phonetics_for: null, style: null, source: null };
const excerpt: Edition = { ...edition, type: "excerpt" };
const transliteration: Edition = {
  type: "transliteration",
  phonetics_for: "zh-Hant",
  style: "Kagyu Monlam",
  source: "https://example.org",
};

test("a label has the type and the source", () => {
  assert.equal(editionLabel(edition), "Critical edition");
  assert.equal(editionLabel({ ...edition, source: "Derge Kangyur" }), "Critical · Derge Kangyur");
});

test("transliterations of a text have different labels", () => {
  assert.equal(editionLabel(transliteration), "Transliteration · zh-Hant · Kagyu Monlam");
  assert.equal(editionLabel({ ...transliteration, phonetics_for: "ru" }), "Transliteration · ru · Kagyu Monlam");
  assert.equal(editionLabel({ ...transliteration, style: null }), "Transliteration · zh-Hant · https://example.org");
});

test("the annotations of an excerpt can't be changed, because they belong to its source", () => {
  assert.equal(canAnnotate(excerpt), false);
  assert.equal(canAnnotate(edition), true);
  assert.equal(canAnnotate(transliteration), true);
});

test("neither excerpts nor transliterations can be aligned", () => {
  assert.equal(canAlign(excerpt), false);
  assert.equal(canAlign(transliteration), false);
  assert.equal(canAlign(edition), true);
});

test("nothing can be changed while the edition is loading", () => {
  assert.equal(canAnnotate(undefined), false);
  assert.equal(canAlign(undefined), false);
});
