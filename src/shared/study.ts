import {
  LEARNING_STATUSES,
  type LearningDirection,
  type LearningStatus,
  type VocabularyWord,
} from "./types.js";

export interface StudyQueueItem<T> {
  index: number;
  word: T;
}

export function getWordLearningStatus(
  word: VocabularyWord,
  direction: LearningDirection,
): LearningStatus {
  return direction === 0 ? word.firstToSecondStatus : word.secondToFirstStatus;
}

export function createNextStudyRound(
  queue: readonly StudyQueueItem<VocabularyWord>[],
  statuses: readonly LearningStatus[],
  direction: LearningDirection,
): StudyQueueItem<VocabularyWord>[] {
  if (statuses.length !== queue.length) {
    throw new RangeError("Every queued word must have a learning status.");
  }

  return queue.flatMap(({ index, word }, queueIndex) => {
    const status = statuses[queueIndex];
    if (status === 5) return [];
    return [{
      index,
      word:
        direction === 0
          ? { ...word, firstToSecondStatus: status }
          : { ...word, secondToFirstStatus: status },
    }];
  });
}

export function getNextLearningStatus(current: LearningStatus, knewWord: boolean): LearningStatus {
  if (current === 0) return knewWord ? 5 : 1;
  return Math.min(5, Math.max(1, current + (knewWord ? 1 : -1))) as LearningStatus;
}

export function normalizeLearningStatus(status: unknown): LearningStatus {
  if (isLearningStatus(status)) return status;
  if (status === "well-known") return 5;
  if (status === "needs-practice") return 1;
  if (status === "unknown") return 0;
  throw new Error(`Unsupported vocabulary learning status: ${String(status)}`);
}

export function isLearningStatus(status: unknown): status is LearningStatus {
  return LEARNING_STATUSES.some((learningStatus) => learningStatus === status);
}

export function getWordSelectionWeight(status: LearningStatus): number {
  return status === 5 ? 0 : 6 - status;
}

export function getVocabularyStats(words: readonly VocabularyWord[]) {
  const firstToSecondWellKnownCount = words.filter(
    (word) => !word.excluded && word.firstToSecondStatus === 5,
  ).length;
  const secondToFirstWellKnownCount = words.filter(
    (word) => !word.excluded && word.secondToFirstStatus === 5,
  ).length;
  const wellKnownCount = words.filter(
    (word) =>
      !word.excluded &&
      word.firstToSecondStatus === 5 &&
      word.secondToFirstStatus === 5,
  ).length;
  return {
    excludedCount: words.filter((word) => word.excluded).length,
    firstToSecondStats: {
      wellKnownCount: firstToSecondWellKnownCount,
      toLearnCount: words.filter(
        (word) => !word.excluded && word.firstToSecondStatus !== 5,
      ).length,
    },
    secondToFirstStats: {
      wellKnownCount: secondToFirstWellKnownCount,
      toLearnCount: words.filter(
        (word) => !word.excluded && word.secondToFirstStatus !== 5,
      ).length,
    },
    wellKnownCount,
    toLearnCount: words.filter(
      (word) =>
        !word.excluded &&
        !(word.firstToSecondStatus === 5 && word.secondToFirstStatus === 5),
    ).length,
  };
}

export function createStudyQueue<T>(
  words: readonly T[],
  maxWords = 10,
  random: () => number = Math.random,
  getWeight: (word: T) => number = () => 1,
): StudyQueueItem<T>[] {
  if (!Number.isSafeInteger(maxWords) || maxWords < 0) {
    throw new RangeError("maxWords must be a non-negative integer.");
  }

  const remaining = Array.from(words.keys()).flatMap((index) => {
    const weight = getWeight(words[index]);
    if (!Number.isFinite(weight) || weight < 0) {
      throw new RangeError("Word selection weights must be finite and non-negative.");
    }
    return weight === 0 ? [] : [{ index, weight }];
  });
  const selected: number[] = [];

  while (selected.length < maxWords && remaining.length > 0) {
    const totalWeight = remaining.reduce((total, item) => total + item.weight, 0);
    let threshold = random() * totalWeight;
    const selectedIndex = remaining.findIndex(({ weight }) => {
      threshold -= weight;
      return threshold < 0;
    });
    const [item] = remaining.splice(selectedIndex === -1 ? remaining.length - 1 : selectedIndex, 1);
    selected.push(item.index);
  }

  return selected.map((index) => ({
    index,
    word: words[index],
  }));
}
