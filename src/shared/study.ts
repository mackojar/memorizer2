import type { VocabularyWord, WordStatus } from "./types.js";

export interface StudyQueueItem<T> {
  index: number;
  word: T;
}

export function getWordStatus(firstKnown: boolean, secondKnown: boolean): WordStatus {
  return firstKnown && secondKnown ? "well-known" : "needs-practice";
}

export function getVocabularyStats(words: readonly VocabularyWord[]) {
  const wellKnownCount = words.filter((word) => word.status === "well-known").length;
  return {
    wellKnownCount,
    toLearnCount: words.length - wellKnownCount,
  };
}

export function createStudyQueue<T>(
  words: readonly T[],
  maxWords = 10,
  random: () => number = Math.random,
  includeWord: (word: T) => boolean = () => true,
): StudyQueueItem<T>[] {
  if (!Number.isSafeInteger(maxWords) || maxWords < 0) {
    throw new RangeError("maxWords must be a non-negative integer.");
  }

  const indices = Array.from(words.keys()).filter((index) => includeWord(words[index]));
  for (let index = indices.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [indices[index], indices[swapIndex]] = [indices[swapIndex], indices[index]];
  }

  return indices.slice(0, maxWords).map((index) => ({
    index,
    word: words[index],
  }));
}
