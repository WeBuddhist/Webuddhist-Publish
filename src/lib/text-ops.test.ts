import assert from "node:assert/strict";
import { test } from "node:test";
import { applyOperation, contentOperations, generateSegments } from "./text-ops.ts";

/** Checks the operations, and that they lead to the new text when they are sent in this order. */
function check(before: string, after: string, expected: ReturnType<typeof contentOperations>) {
  const operations = contentOperations(before, after);
  assert.deepEqual(operations, expected);
  assert.equal(operations.reduce(applyOperation, before), after);
}

test("no change", () => check("one two", "one two", []));

test("a single insertion, deletion or replacement", () => {
  check("one three", "one two three", [{ type: "insert", position: 4, text: "two " }]);
  check("one two three", "one three", [{ type: "delete", start: 4, end: 8 }]);
  check("one two three", "one six three", [{ type: "replace", start: 4, end: 7, text: "six" }]);
});

test("only the characters of a word that changed", () => {
  check("one color", "one colour", [{ type: "insert", position: 8, text: "u" }]);
});

test("the text between two changes is not replaced, and the last change comes first", () => {
  check("First verse.\nSecond verse.\nThird verse.", "The first verse.\nSecond verse.\nThird line.", [
    { type: "replace", start: 33, end: 37, text: "lin" },
    { type: "replace", start: 0, end: 1, text: "The f" },
  ]);
});

test("Tibetan syllables, in a text without line breaks", () => {
  check("བདེ་གཤེགས་ཆོས་ཀྱི་སྐུ་མངའ་སྲས་བཅས།", "བདེ་གཤེགས་ཆོས་སྐུ་མངའ་སྲས་དང་བཅས།", [
    { type: "insert", position: 30, text: "དང་" },
    { type: "delete", start: 14, end: 18 },
  ]);
});

test("Chinese characters", () => {
  check("皈依發心文", "歸依發心經", [
    { type: "replace", start: 4, end: 5, text: "經" },
    { type: "replace", start: 0, end: 1, text: "歸" },
  ]);
});

test("positions count code points", () => {
  check("😀 one 𠮷 two", "😀 one 𠮷 three", [{ type: "replace", start: 9, end: 11, text: "hree" }]);
});

test("the whole text", () => {
  check("old", "", [{ type: "delete", start: 0, end: 3 }]);
  const before = "a ".repeat(3000);
  const after = "b ".repeat(3000);
  check(before, after, [{ type: "replace", start: 0, end: 5999, text: after.trimEnd() }]);
});

test("generated segments cover the text, and have a reference to be aligned by", () => {
  const text = "one\ntwo\n\nthree\n";
  assert.deepEqual(generateSegments(text, "line"), [
    { reference: "1", type: "paragraph", lines: [{ start: 0, end: 4 }] },
    { reference: "2", type: "paragraph", lines: [{ start: 4, end: 8 }, { start: 8, end: 9 }] },
    { reference: "3", type: "paragraph", lines: [{ start: 9, end: 15 }] },
  ]);
  assert.deepEqual(generateSegments(text, "paragraph"), [
    { reference: "1", type: "paragraph", lines: [{ start: 0, end: 4 }, { start: 4, end: 8 }, { start: 8, end: 9 }] },
    { reference: "2", type: "paragraph", lines: [{ start: 9, end: 15 }] },
  ]);
});
