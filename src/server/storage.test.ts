import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

const dataDirectory = await mkdtemp(path.join(tmpdir(), "memorize-storage-test-"));
process.env.DATA_DIR = dataDirectory;
const storage = await import("./storage.js");
const setId = "1a41574a-c199-4beb-810b-b0f76012f4e5";

test("reads legacy scores as zero without migrating and stores new progress by direction", async (t) => {
  t.after(() => rm(dataDirectory, { recursive: true, force: true }));

  const filePath = path.join(dataDirectory, `${setId}.json`);
  await writeFile(
    filePath,
    JSON.stringify({
      id: setId,
      name: "Legacy set",
      languages: ["English", "Polish"],
      words: [
        { first: "known", second: "znane", status: 5 },
        { first: "unknown", second: "nieznane", status: "needs-practice" },
      ],
      createdAt: "2026-01-01T00:00:00.000Z",
    }),
    "utf8",
  );

  const set = await storage.getVocabularySet(setId);
  assert.deepEqual(set?.words.map(({ excluded }) => excluded), [false, false]);
  assert.deepEqual(
    set?.words.map(({ firstToSecondStatus, secondToFirstStatus }) => [
      firstToSecondStatus,
      secondToFirstStatus,
    ]),
    [[0, 0], [0, 0]],
  );

  const storedLegacySet = JSON.parse(await readFile(filePath, "utf8"));
  assert.equal(storedLegacySet.words[0].status, 5);
  assert.equal("firstToSecondStatus" in storedLegacySet.words[0], false);

  const updatedWord = await storage.updateVocabularyWordProgress(setId, 0, 1, true);
  assert.equal(updatedWord?.firstToSecondStatus, 0);
  assert.equal(updatedWord?.secondToFirstStatus, 5);
  const storedUpdatedSet = JSON.parse(await readFile(filePath, "utf8"));
  assert.equal("status" in storedUpdatedSet.words[0], false);

  const resetSet = await storage.resetVocabularyProgress(setId);
  assert.deepEqual(
    resetSet?.words.map(({ firstToSecondStatus, secondToFirstStatus }) => [
      firstToSecondStatus,
      secondToFirstStatus,
    ]),
    [[0, 0], [0, 0]],
  );

  const newSet = await storage.createVocabularySet({
    name: "New set",
    languages: ["English", "Polish"],
    words: [["new", "nowy"]],
  });
  assert.deepEqual(
    [
      newSet.words[0].firstToSecondStatus,
      newSet.words[0].secondToFirstStatus,
    ],
    [0, 0],
  );
  assert.equal(newSet.words[0].excluded, false);

  const excludedWord = await storage.updateVocabularyWordProgress(newSet.id, 0, 0, true);
  assert.equal(excludedWord?.excluded, true);
  assert.equal(excludedWord?.firstToSecondStatus, 5);
  const savedSet = JSON.parse(
    await readFile(path.join(dataDirectory, `${newSet.id}.json`), "utf8"),
  );
  assert.equal(savedSet.words[0].excluded, true);

  const resetExcludedSet = await storage.resetVocabularyProgress(newSet.id);
  assert.equal(resetExcludedSet?.words[0].excluded, true);
  assert.equal(resetExcludedSet?.words[0].firstToSecondStatus, 0);

  const editedWord = await storage.updateVocabularyWord(newSet.id, 0, "second", "zmienione");
  assert.equal(editedWord?.second, "zmienione");
  assert.equal(editedWord?.excluded, true);
});
