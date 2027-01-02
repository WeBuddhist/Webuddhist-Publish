import assert from "node:assert/strict";
import { test } from "node:test";
import { mergePatch } from "./merge-patch.ts";

const person = { id: "P1", name: { en: "Shantideva", bo: "ཞི་བ་ལྷ།" }, alt_names: [{ en: "Bhusuku" }], bdrc: "P6161" };

test("nothing changed", () => {
  assert.equal(mergePatch(person, { ...person }), undefined);
});

test("the order of the languages is not a change", () => {
  assert.equal(mergePatch(person, { name: { bo: "ཞི་བ་ལྷ།", en: "Shantideva" } }), undefined);
});

test("only the fields and languages that changed", () => {
  const after = { ...person, name: { ...person.name, en: "Śāntideva", sa: "शान्तिदेव" } };
  assert.deepEqual(mergePatch(person, after), { name: { en: "Śāntideva", sa: "शान्तिदेव" } });
});

test("null removes a language", () => {
  assert.deepEqual(mergePatch(person, { name: { bo: "ཞི་བ་ལྷ།" } }), { name: { en: null } });
});

test("null removes a value or a whole title", () => {
  assert.deepEqual(mergePatch(person, { name: null, bdrc: null }), { name: null, bdrc: null });
});

test("a title for a record without one", () => {
  assert.deepEqual(mergePatch({ title: null }, { title: { en: "Slow" } }), { title: { en: "Slow" } });
});

test("a list is replaced as a whole", () => {
  const altNames = [{ en: "Bhusuku" }, { en: "Santideva" }];
  assert.deepEqual(mergePatch(person, { alt_names: altNames }), { alt_names: altNames });
  assert.deepEqual(mergePatch(person, { alt_names: [] }), { alt_names: [] });
});
