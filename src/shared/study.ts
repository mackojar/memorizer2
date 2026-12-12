import type { WordStatus } from "./types.js";

export interface StudyQueueItem<T> {
  index: number;
  word: T;
}

export function getWordStatus(firstKnown: boolean, secondKnown: boolean): WordStatus {
  return firstKnown && secondKnown ? "well-known" : "needs-practice";
}

export function createStudyQueue<T>(
  words: readonly T[],
  maxWords = 10,
  random: () => number = Math.random,
): StudyQueueItem<T>[] {
  if (!Number.isSafeInteger(maxWords) || maxWords < 0) {
    throw new RangeError("maxWords must be a non-negative integer.");
  }

  const indices = Array.from(words.keys());
  for (let index = indices.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [indices[index], indices[swapIndex]] = [indices[swapIndex], indices[index]];
  }

  return indices.slice(0, maxWords).map((index) => ({
    index,
    word: words[index],
  }));
}
