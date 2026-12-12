import assert from "node:assert/strict";
import test from "node:test";
import { createStudyQueue, getVocabularyStats, getWordStatus } from "./study.js";

test("creates a random, unique queue of up to ten words", () => {
  const words = Array.from({ length: 20 }, (_, index) => `word-${index}`);
  const queue = createStudyQueue(words, 10, () => 0.5);

  assert.equal(queue.length, 10);
  assert.equal(new Set(queue.map((item) => item.index)).size, 10);
  assert.deepEqual(
    queue.map((item) => item.word),
    queue.map((item) => words[item.index]),
  );
});

test("uses every word when the set contains fewer than ten", () => {
  const words = ["one", "two", "three"];

  assert.deepEqual(
    createStudyQueue(words, 10, () => 0).map((item) => item.word).sort(),
    [...words].sort(),
  );
});

test("excludes well-known words and preserves original indexes", () => {
  const words = [
    { first: "one", status: "well-known" },
    { first: "two", status: "needs-practice" },
    { first: "three", status: "unknown" },
  ];
  const queue = createStudyQueue(words, 10, () => 0, (word) => word.status !== "well-known");

  assert.deepEqual(queue.map(({ index }) => index).sort(), [1, 2]);
  assert.deepEqual(queue.map(({ word }) => word.first).sort(), ["three", "two"]);
  assert.deepEqual(createStudyQueue([words[0]], 10, () => 0, () => false), []);
});

test("marks a word well-known only when both assessments are positive", () => {
  assert.equal(getWordStatus(true, true), "well-known");
  assert.equal(getWordStatus(true, false), "needs-practice");
  assert.equal(getWordStatus(false, true), "needs-practice");
  assert.equal(getWordStatus(false, false), "needs-practice");
});

test("counts words to learn as every status except well-known", () => {
  assert.deepEqual(
    getVocabularyStats([
      { first: "one", second: "uno", status: "well-known" },
      { first: "two", second: "dos", status: "needs-practice" },
      { first: "three", second: "tres", status: "unknown" },
    ]),
    { wellKnownCount: 1, toLearnCount: 2 },
  );
});
