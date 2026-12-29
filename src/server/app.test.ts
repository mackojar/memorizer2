import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import request from "supertest";

const dataDirectory = await mkdtemp(path.join(tmpdir(), "memorize-api-test-"));
process.env.DATA_DIR = dataDirectory;
const { app } = await import("./app.js");

test("supports the saved-set API lifecycle and rejects invalid requests", async (t) => {
  t.after(() => rm(dataDirectory, { recursive: true, force: true }));

  const invalidCsv = await request(app).post("/api/sets").send({
    name: "Set",
    firstLanguage: "English",
    secondLanguage: "Polish",
    csv: "one,two,three",
  });
  assert.equal(invalidCsv.status, 400);

  const created = await request(app).post("/api/sets").send({
    name: "Basics",
    firstLanguage: "English",
    secondLanguage: "Polish",
    csv: "house,dom\ncat,kot",
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.wordCount, 2);
  assert.deepEqual(Object.keys(created.body).sort(), ["id", "wordCount"]);

  const setId = created.body.id as string;
  const setResponse = await request(app).get(`/api/sets/${setId}`);
  assert.equal(setResponse.status, 200);
  assert.equal(setResponse.body.name, "Basics");
  assert.equal(setResponse.body.wordCount, 2);
  assert.equal(setResponse.body.sampleWords.length, 2);

  const studySeries = await request(app)
    .post(`/api/sets/${setId}/study-series`)
    .send({ direction: 0, limit: 10 });
  assert.equal(studySeries.status, 200);
  assert.equal(studySeries.body.words.length, 2);
  assert.equal(studySeries.body.words[0].word.firstToSecondStatus, 0);

  const invalidProgress = await request(app)
    .put(`/api/sets/${setId}/words/8/progress`)
    .send({ direction: 0, known: true });
  assert.equal(invalidProgress.status, 400);

  const updatedProgress = await request(app)
    .put(`/api/sets/${setId}/words/0/progress`)
    .send({ direction: 0, known: true });
  assert.equal(updatedProgress.status, 200);
  assert.equal(updatedProgress.body.excluded, true);
  assert.equal(updatedProgress.body.firstToSecondStatus, 5);

  const summary = await request(app).get("/api/sets");
  assert.equal(summary.status, 200);
  assert.equal(summary.body[0].excludedCount, 1);
  assert.equal(summary.body[0].firstToSecondStats.wellKnownCount, 0);

  const invalidEdit = await request(app)
    .put(`/api/sets/${setId}/words/0`)
    .send({ field: "first", value: "  " });
  assert.equal(invalidEdit.status, 400);

  const editedFirstWord = await request(app)
    .put(`/api/sets/${setId}/words/0`)
    .send({ field: "first", value: "home" });
  assert.equal(editedFirstWord.status, 200);
  assert.equal(editedFirstWord.body.first, "home");

  const editedSecondWord = await request(app)
    .put(`/api/sets/${setId}/words/0`)
    .send({ field: "second", value: "mieszkanie" });
  assert.equal(editedSecondWord.status, 200);
  assert.equal(editedSecondWord.body.second, "mieszkanie");

  const reset = await request(app).post(`/api/sets/${setId}/progress/reset`);
  assert.equal(reset.status, 200);
  assert.equal(reset.body.words[0].firstToSecondStatus, 0);
  assert.equal(reset.body.words[0].excluded, true);

  const missingSet = await request(app).get(
    "/api/sets/00000000-0000-4000-8000-000000000000",
  );
  assert.equal(missingSet.status, 404);

  const deleted = await request(app).delete(`/api/sets/${setId}`);
  assert.equal(deleted.status, 204);
  assert.deepEqual((await request(app).get("/api/sets")).body, []);
});
