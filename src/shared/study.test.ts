import assert from "node:assert/strict";
import test from "node:test";
import { createStudyQueue, getWordStatus } from "./study.js";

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

test("marks a word well-known only when both assessments are positive", () => {
  assert.equal(getWordStatus(true, true), "well-known");
  assert.equal(getWordStatus(true, false), "needs-practice");
  assert.equal(getWordStatus(false, true), "needs-practice");
  assert.equal(getWordStatus(false, false), "needs-practice");
});
