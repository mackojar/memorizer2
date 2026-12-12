import assert from "node:assert/strict";
import test from "node:test";
import {
  createStudyQueue,
  createNextStudyRound,
  getNextLearningStatus,
  getVocabularyStats,
  getWordSelectionWeight,
  normalizeLearningStatus,
  type StudyQueueItem,
} from "./study.js";
import type { LearningStatus } from "./types.js";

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

test("removes words that reach status five from the next round", () => {
  const queue: StudyQueueItem<{ first: string; status: LearningStatus }>[] = [
    { index: 0, word: { first: "learned", status: 4 } },
    { index: 1, word: { first: "still learning", status: 3 } },
  ];

  assert.deepEqual(createNextStudyRound(queue, [5, 4]), [
    { index: 1, word: { first: "still learning", status: 4 } },
  ]);
  assert.deepEqual(createNextStudyRound(queue, [5, 5]), []);
  assert.throws(() => createNextStudyRound(queue, [5]), /Every queued word/);
});

test("weights lower-status words more heavily and excludes well-known words", () => {
  const words = [
    { first: "well-known", status: 5 as const },
    { first: "low", status: 1 as const },
    { first: "new", status: 0 as const },
    { first: "nearly-known", status: 4 as const },
  ];
  const queue = createStudyQueue(words, 10, () => 0, (word) => getWordSelectionWeight(word.status));

  assert.deepEqual(queue.map(({ index }) => index).sort(), [1, 2, 3]);
  assert.equal(queue.some(({ word }) => word.status === 5), false);
  assert.equal(getWordSelectionWeight(0), 6);
  assert.equal(getWordSelectionWeight(4), 2);

  const lowStatusPick = createStudyQueue(words.slice(2), 1, () => 0.7, (word) =>
    getWordSelectionWeight(word.status));
  assert.equal(lowStatusPick[0].word.first, "new");

  const higherStatusPick = createStudyQueue(words.slice(2), 1, () => 0.8, (word) =>
    getWordSelectionWeight(word.status));
  assert.equal(higherStatusPick[0].word.first, "nearly-known");
  assert.deepEqual(createStudyQueue([words[0]], 10, () => 0, (word) =>
    getWordSelectionWeight(word.status)), []);
});

test("moves learning status from the default, with a minimum of one and maximum of five", () => {
  assert.equal(getNextLearningStatus(0, true), 5);
  assert.equal(getNextLearningStatus(0, false), 1);
  assert.equal(getNextLearningStatus(1, false), 1);
  assert.equal(getNextLearningStatus(3, false), 2);
  assert.equal(getNextLearningStatus(4, true), 5);
  assert.equal(getNextLearningStatus(5, true), 5);
  assert.equal(getNextLearningStatus(5, false), 4);
});

test("migrates the previous string-based learning statuses", () => {
  assert.equal(normalizeLearningStatus("unknown"), 0);
  assert.equal(normalizeLearningStatus("needs-practice"), 1);
  assert.equal(normalizeLearningStatus("well-known"), 5);
  assert.equal(normalizeLearningStatus(3), 3);
  assert.throws(() => normalizeLearningStatus("invalid"), /Unsupported vocabulary/);
});

test("counts words to learn as every status except well-known", () => {
  assert.deepEqual(
    getVocabularyStats([
      { first: "one", second: "uno", status: 5 },
      { first: "two", second: "dos", status: 1 },
      { first: "three", second: "tres", status: 0 },
    ]),
    { wellKnownCount: 1, toLearnCount: 2 },
  );
});
