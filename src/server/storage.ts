import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  LearningDirection,
  VocabularySet,
  VocabularySetDetails,
  VocabularySetSummary,
  VocabularyWord,
} from "../shared/types.js";
import {
  getNextLearningStatus,
  getVocabularyStats,
  normalizeLearningStatus,
} from "../shared/study.js";

const setsDirectory = path.resolve(process.env.DATA_DIR ?? "data/sets");

export async function listVocabularySets(): Promise<VocabularySetSummary[]> {
  await mkdir(setsDirectory, { recursive: true });
  const files = await readdir(setsDirectory);
  const sets = await Promise.all(
    files
      .filter((file) => file.endsWith(".json"))
      .map((file) => readVocabularySet(path.join(setsDirectory, file))),
  );

  return sets
    .map(summarizeSet)
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

export async function getVocabularySet(id: string): Promise<VocabularySet | null> {
  const filePath = getSetFilePath(id);
  if (!filePath) return null;
  try {
    return await readVocabularySet(filePath);
  } catch (error) {
    if (isFileNotFound(error)) {
      return null;
    }
    throw error;
  }
}

export async function getVocabularySetDetails(
  id: string,
): Promise<VocabularySetDetails | null> {
  const set = await getVocabularySet(id);
  if (!set) return null;
  const stats = getVocabularyStats(set.words);
  return {
    id: set.id,
    name: set.name,
    languages: set.languages,
    wordCount: set.words.length,
    sampleWords: set.words.slice(0, 5),
    ...stats,
    createdAt: set.createdAt,
  };
}

export async function createVocabularySet(input: {
  name: string;
  languages: [string, string];
  words: Array<[string, string]>;
}): Promise<VocabularySet> {
  await mkdir(setsDirectory, { recursive: true });
  const words: VocabularyWord[] = input.words.map(([first, second]) => ({
    first,
    second,
    excluded: false,
    firstToSecondStatus: 0,
    secondToFirstStatus: 0,
  }));
  const set: VocabularySet = {
    id: randomUUID(),
    name: input.name,
    languages: input.languages,
    words,
    createdAt: new Date().toISOString(),
  };

  await writeFile(
    path.join(setsDirectory, `${set.id}.json`),
    `${JSON.stringify(set, null, 2)}\n`,
    "utf8",
  );
  return set;
}

export async function updateVocabularyWordProgress(
  id: string,
  wordIndex: number,
  direction: LearningDirection,
  known: boolean,
): Promise<VocabularyWord | null> {
  const set = await getVocabularySet(id);
  if (!set) return null;

  if (!Number.isSafeInteger(wordIndex) || wordIndex < 0 || wordIndex >= set.words.length) {
    throw new RangeError(`Word index ${wordIndex} is outside this vocabulary set.`);
  }

  const word = set.words[wordIndex];
  const previousStatus =
    direction === 0 ? word.firstToSecondStatus : word.secondToFirstStatus;
  const status = getNextLearningStatus(previousStatus, known);
  if (previousStatus === 0 && status === 5) {
    word.excluded = true;
  }
  if (direction === 0) {
    word.firstToSecondStatus = status;
  } else {
    word.secondToFirstStatus = status;
  }

  await writeVocabularySet(set);
  return word;
}

export async function resetVocabularyProgress(id: string): Promise<VocabularySet | null> {
  const set = await getVocabularySet(id);
  if (!set) return null;
  for (const word of set.words) {
    word.firstToSecondStatus = 0;
    word.secondToFirstStatus = 0;
  }
  await writeVocabularySet(set);
  return set;
}

export async function updateVocabularyWord(
  id: string,
  wordIndex: number,
  field: "first" | "second",
  value: string,
): Promise<VocabularyWord | null> {
  const set = await getVocabularySet(id);
  if (!set) return null;
  if (!Number.isSafeInteger(wordIndex) || wordIndex < 0 || wordIndex >= set.words.length) {
    throw new RangeError(`Word index ${wordIndex} is outside this vocabulary set.`);
  }
  set.words[wordIndex][field] = value;
  await writeVocabularySet(set);
  return set.words[wordIndex];
}

export async function deleteVocabularySet(id: string): Promise<boolean> {
  const filePath = getSetFilePath(id);
  if (!filePath) return false;
  try {
    await unlink(filePath);
    return true;
  } catch (error) {
    if (isFileNotFound(error)) return false;
    throw error;
  }
}

function summarizeSet(set: VocabularySet): VocabularySetSummary {
  const stats = getVocabularyStats(set.words);
  return {
    id: set.id,
    name: set.name,
    languages: set.languages,
    wordCount: set.words.length,
    ...stats,
    createdAt: set.createdAt,
  };
}

async function readVocabularySet(filePath: string): Promise<VocabularySet> {
  const content = await readFile(filePath, "utf8");
  const storedSet = JSON.parse(content) as Omit<VocabularySet, "words"> & {
    words: Array<{
      first: string;
      second: string;
      excluded?: unknown;
      firstToSecondStatus?: unknown;
      secondToFirstStatus?: unknown;
    }>;
  };
  const words = storedSet.words.map((word) => {
    return {
      first: word.first,
      second: word.second,
      excluded: Object.hasOwn(word, "excluded")
        ? normalizeExcluded(word.excluded)
        : false,
      firstToSecondStatus: Object.hasOwn(word, "firstToSecondStatus")
        ? normalizeLearningStatus(word.firstToSecondStatus)
        : 0,
      secondToFirstStatus: Object.hasOwn(word, "secondToFirstStatus")
        ? normalizeLearningStatus(word.secondToFirstStatus)
        : 0,
    };
  });
  return { ...storedSet, words };
}

function normalizeExcluded(excluded: unknown): boolean {
  if (typeof excluded !== "boolean") {
    throw new Error(`Unsupported vocabulary exclusion flag: ${String(excluded)}`);
  }
  return excluded;
}

async function writeVocabularySet(set: VocabularySet): Promise<void> {
  await writeFile(
    path.join(setsDirectory, `${set.id}.json`),
    `${JSON.stringify(set, null, 2)}\n`,
    "utf8",
  );
}

function getSetFilePath(id: string): string | null {
  if (!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id)) {
    return null;
  }
  return path.join(setsDirectory, `${id}.json`);
}

function isFileNotFound(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
