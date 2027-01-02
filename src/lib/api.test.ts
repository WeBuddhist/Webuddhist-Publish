import assert from "node:assert/strict";
import { test } from "node:test";
import { apiError, readAll } from "./api.ts";

const message = async (body: unknown, status = 422) =>
  (await apiError(new Response(typeof body === "string" ? body : JSON.stringify(body), { status }))).message;

test("an error names each invalid part of the request", async () => {
  const errors = [
    { pointer: "#/body/title/en", detail: "Must not be empty" },
    { pointer: "#/query/limit", detail: "Must be at most 100" },
  ];
  assert.equal(
    await message({ title: "Unprocessable Content", status: 422, detail: "Invalid request", errors }),
    "title/en: Must not be empty; limit: Must be at most 100",
  );
});

test("an error of the whole request has only its text", async () => {
  const errors = [{ pointer: "#/body", detail: "The title needs the language of the text" }];
  assert.equal(await message({ title: "Unprocessable Content", errors }), "The title needs the language of the text");
});

test("an error without invalid parts has the detail, or else the title", async () => {
  assert.equal(await message({ title: "Not Found", detail: "Text 'x' not found" }, 404), "Text 'x' not found");
  assert.equal(await message({ title: "Not logged in", errors: [] }, 401), "Not logged in");
});

test("an error that is not a problem has the status", async () => {
  assert.equal(await message("<html>Bad gateway</html>", 502), "Request failed (502)");
  assert.equal((await apiError(new Response("null", { status: 503 }))).status, 503);
});

test("all pages of a list are read in order", async () => {
  const offsets: number[] = [];
  const items = await readAll(2, async ({ limit, offset }) => {
    offsets.push(offset);
    return { items: [1, 2, 3, 4, 5].slice(offset, offset + limit), has_more: offset + limit < 5 };
  });
  assert.deepEqual(items, [1, 2, 3, 4, 5]);
  assert.deepEqual(offsets, [0, 2, 4]);
});
