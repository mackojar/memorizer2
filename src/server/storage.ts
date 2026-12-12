import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  VocabularySet,
  VocabularySetSummary,
  VocabularyWord,
  WordStatus,
} from "../shared/types.js";
import { getVocabularyStats } from "../shared/study.js";

const setsDirectory = path.resolve(process.env.DATA_DIR ?? "data/sets");

export async function listVocabularySets(): Promise<VocabularySetSummary[]> {
  await mkdir(setsDirectory, { recursive: true });
  const files = await readdir(setsDirectory);
  const sets = await Promise.all(
    files
      .filter((file) => file.endsWith(".json"))
      .map(async (file) => {
        const content = await readFile(path.join(setsDirectory, file), "utf8");
        const set = JSON.parse(content) as VocabularySet;
        return summarizeSet(set);
      }),
  );

  return sets.sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

export async function getVocabularySet(id: string): Promise<VocabularySet | null> {
  if (!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id)) {
    return null;
  }

  const filePath = path.join(setsDirectory, `${id}.json`);
  try {
    const content = await readFile(filePath, "utf8");
    return JSON.parse(content) as VocabularySet;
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
    status: "unknown",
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
  updates: Array<{ wordIndex: number; status: WordStatus }>,
): Promise<VocabularySet | null> {
  const set = await getVocabularySet(id);
  if (!set) return null;

  for (const { wordIndex, status } of updates) {
    if (wordIndex >= set.words.length) {
      throw new RangeError(`Word index ${wordIndex} is outside this vocabulary set.`);
    }
    set.words[wordIndex].status = status;
  }

  await writeFile(
    path.join(setsDirectory, `${set.id}.json`),
    `${JSON.stringify(set, null, 2)}\n`,
    "utf8",
  );
  return set;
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

function isFileNotFound(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
