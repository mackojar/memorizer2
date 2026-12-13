import assert from "node:assert/strict";
import test from "node:test";
import {
  createStudyQueue,
  createNextStudyRound,
  getWordLearningStatus,
  getNextLearningStatus,
  getVocabularyStats,
  getWordSelectionWeight,
  normalizeLearningStatus,
  type StudyQueueItem,
} from "./study.js";
import type { VocabularyWord } from "./types.js";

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
  const queue: StudyQueueItem<VocabularyWord>[] = [
    {
      index: 0,
      word: {
        first: "learned",
        second: "nauczone",
        excluded: false,
        firstToSecondStatus: 4,
        secondToFirstStatus: 2,
      },
    },
    {
      index: 1,
      word: {
        first: "still learning",
        second: "nadal do nauki",
        excluded: false,
        firstToSecondStatus: 3,
        secondToFirstStatus: 1,
      },
    },
  ];

  assert.deepEqual(createNextStudyRound(queue, [5, 4], 0), [
    {
      index: 1,
      word: {
        first: "still learning",
        second: "nadal do nauki",
        excluded: false,
        firstToSecondStatus: 4,
        secondToFirstStatus: 1,
      },
    },
  ]);
  assert.deepEqual(createNextStudyRound(queue, [5, 5], 0), []);
  assert.throws(() => createNextStudyRound(queue, [5], 0), /Every queued word/);
});

test("reads and selects learning status independently by direction", () => {
  const words: VocabularyWord[] = [
    {
      first: "forward mastered",
      second: "reverse to learn",
      excluded: false,
      firstToSecondStatus: 5,
      secondToFirstStatus: 1,
    },
    {
      first: "forward to learn",
      second: "reverse mastered",
      excluded: false,
      firstToSecondStatus: 2,
      secondToFirstStatus: 5,
    },
  ];

  assert.equal(getWordLearningStatus(words[0], 0), 5);
  assert.equal(getWordLearningStatus(words[0], 1), 1);
  assert.deepEqual(
    createStudyQueue(words, 10, () => 0, (word) =>
      getWordSelectionWeight(getWordLearningStatus(word, 0)),
    ).map(({ index }) => index),
    [1],
  );
  assert.deepEqual(
    createStudyQueue(words, 10, () => 0, (word) =>
      getWordSelectionWeight(getWordLearningStatus(word, 1)),
    ).map(({ index }) => index),
    [0],
  );
});

test("weights lower-status words more heavily and excludes well-known words", () => {
  const words = [
    { first: "well-known", second: "", excluded: false, firstToSecondStatus: 5 as const, secondToFirstStatus: 5 as const },
    { first: "low", second: "", excluded: false, firstToSecondStatus: 1 as const, secondToFirstStatus: 1 as const },
    { first: "new", second: "", excluded: false, firstToSecondStatus: 0 as const, secondToFirstStatus: 0 as const },
    { first: "nearly-known", second: "", excluded: false, firstToSecondStatus: 4 as const, secondToFirstStatus: 4 as const },
  ];
  const queue = createStudyQueue(words, 10, () =>
    0, (word) => getWordSelectionWeight(word.firstToSecondStatus));

  assert.deepEqual(queue.map(({ index }) => index).sort(), [1, 2, 3]);
  assert.equal(queue.some(({ word }) => word.firstToSecondStatus === 5), false);
  assert.equal(getWordSelectionWeight(0), 6);
  assert.equal(getWordSelectionWeight(4), 2);

  const lowStatusPick = createStudyQueue(words.slice(2), 1, () => 0.7, (word) =>
    getWordSelectionWeight(word.firstToSecondStatus));
  assert.equal(lowStatusPick[0].word.first, "new");

  const higherStatusPick = createStudyQueue(words.slice(2), 1, () => 0.8, (word) =>
    getWordSelectionWeight(word.firstToSecondStatus));
  assert.equal(higherStatusPick[0].word.first, "nearly-known");
  assert.deepEqual(createStudyQueue([words[0]], 10, () => 0, (word) =>
    getWordSelectionWeight(word.firstToSecondStatus)), []);
  assert.deepEqual(
    createStudyQueue(
      [{ ...words[2], excluded: true }],
      10,
      () => 0,
      (word) => word.excluded ? 0 : getWordSelectionWeight(word.firstToSecondStatus),
    ),
    [],
  );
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

test("counts mastery separately for each learning direction", () => {
  assert.deepEqual(
    getVocabularyStats([
      { first: "one", second: "uno", excluded: false, firstToSecondStatus: 5, secondToFirstStatus: 5 },
      { first: "two", second: "dos", excluded: false, firstToSecondStatus: 5, secondToFirstStatus: 1 },
      { first: "three", second: "tres", excluded: true, firstToSecondStatus: 0, secondToFirstStatus: 0 },
      { first: "four", second: "cuatro", excluded: true, firstToSecondStatus: 5, secondToFirstStatus: 5 },
    ]),
    {
      excludedCount: 2,
      firstToSecondStats: { wellKnownCount: 2, toLearnCount: 0 },
      secondToFirstStats: { wellKnownCount: 1, toLearnCount: 1 },
      wellKnownCount: 1,
      toLearnCount: 1,
    },
  );
});
