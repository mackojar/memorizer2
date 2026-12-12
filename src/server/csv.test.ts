import assert from "node:assert/strict";
import test from "node:test";
import { parseVocabularyCsv } from "./csv.js";

test("parses two-column CSV including quoted commas and a BOM", () => {
  assert.deepEqual(
    parseVocabularyCsv('\uFEFF"hello, there",hola\n"good morning",buenos días\n'),
    [
      ["hello, there", "hola"],
      ["good morning", "buenos días"],
    ],
  );
});

test("rejects rows with a missing or empty column", () => {
  assert.throws(() => parseVocabularyCsv("one,two,three"), /exactly two columns/);
  assert.throws(() => parseVocabularyCsv("one,"), /Both columns/);
});

test("rejects empty CSV files", () => {
  assert.throws(() => parseVocabularyCsv(" \n"), /does not contain any words/);
});
