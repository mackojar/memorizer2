import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  LearningStatus,
  VocabularySet,
  VocabularySetSummary,
  VocabularyWord,
} from "../shared/types.js";
import { getVocabularyStats, normalizeLearningStatus } from "../shared/study.js";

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

export async function createVocabularySet(input: {
  name: string;
  languages: [string, string];
  words: Array<[string, string]>;
}): Promise<VocabularySet> {
  await mkdir(setsDirectory, { recursive: true });
  const words: VocabularyWord[] = input.words.map(([first, second]) => ({
    first,
    second,
    status: 0,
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

export async function updateVocabularyProgress(
  id: string,
  updates: Array<{ wordIndex: number; status: LearningStatus }>,
): Promise<VocabularySet | null> {
  const set = await getVocabularySet(id);
  if (!set) return null;

  for (const { wordIndex, status } of updates) {
    if (wordIndex < 0 || wordIndex >= set.words.length) {
      throw new RangeError(`Word index ${wordIndex} is outside this vocabulary set.`);
    }
    set.words[wordIndex].status = status;
  }

  await writeVocabularySet(set);
  return set;
}

export async function resetVocabularyProgress(id: string): Promise<VocabularySet | null> {
  const set = await getVocabularySet(id);
  if (!set) return null;
  for (const word of set.words) word.status = 0;
  await writeVocabularySet(set);
  return set;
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
    words: Array<Omit<VocabularyWord, "status"> & { status: unknown }>;
  };
  let needsMigration = false;
  const words = storedSet.words.map((word) => {
    const status = normalizeLearningStatus(word.status);
    if (status !== word.status) needsMigration = true;
    return { ...word, status };
  });
  const set: VocabularySet = { ...storedSet, words };
  if (needsMigration) await writeVocabularySet(set);
  return set;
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
