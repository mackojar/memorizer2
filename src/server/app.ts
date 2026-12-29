import express, { type NextFunction, type Request, type Response } from "express";
import path from "node:path";
import {
  createVocabularySet,
  deleteVocabularySet,
  getVocabularySet,
  getVocabularySetDetails,
  listVocabularySets,
  resetVocabularyProgress,
  updateVocabularyWordProgress,
  updateVocabularyWord,
} from "./storage.js";
import { CsvValidationError, parseVocabularyCsv } from "./csv.js";
import type { LearningDirection } from "../shared/types.js";
import {
  createStudyQueue,
  getWordLearningStatus,
  getWordSelectionWeight,
} from "../shared/study.js";

export const app = express();

app.use(express.json({ limit: "2mb" }));

app.get("/api/sets", async (_request, response, next) => {
  try {
    response.json(await listVocabularySets());
  } catch (error) {
    next(error);
  }
});

app.get("/api/sets/:id", async (request, response, next) => {
  try {
    const set = await getVocabularySetDetails(request.params.id);
    if (!set) {
      response.status(404).json({ error: "Vocabulary set not found." });
      return;
    }
    response.json(set);
  } catch (error) {
    next(error);
  }
});

app.delete("/api/sets/:id", async (request, response, next) => {
  try {
    if (!(await deleteVocabularySet(request.params.id))) {
      response.status(404).json({ error: "Vocabulary set not found." });
      return;
    }
    response.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.post("/api/sets", async (request, response, next) => {
  const body: unknown = request.body;
  if (!isCreateSetRequest(body)) {
    response.status(400).json({
      error: "Provide a set name, both language names, and CSV content.",
    });
    return;
  }

  const name = body.name.trim();
  const firstLanguage = body.firstLanguage.trim();
  const secondLanguage = body.secondLanguage.trim();
  if (!name || !firstLanguage || !secondLanguage) {
    response.status(400).json({ error: "Set name and language names cannot be empty." });
    return;
  }

  try {
    const words = parseVocabularyCsv(body.csv);
    const set = await createVocabularySet({
      name,
      languages: [firstLanguage, secondLanguage],
      words,
    });
    response.status(201).json({
      id: set.id,
      wordCount: set.words.length,
    });
  } catch (error) {
    if (error instanceof CsvValidationError) {
      response.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.post("/api/sets/:id/progress/reset", async (request, response, next) => {
  try {
    const set = await resetVocabularyProgress(request.params.id);
    if (!set) {
      response.status(404).json({ error: "Vocabulary set not found." });
      return;
    }
    response.json(set);
  } catch (error) {
    next(error);
  }
});

app.post("/api/sets/:id/study-series", async (request, response, next) => {
  const body: unknown = request.body;
  if (!isStudySeriesRequest(body)) {
    response.status(400).json({ error: "Provide a valid learning direction and limit." });
    return;
  }

  try {
    const set = await getVocabularySet(request.params.id);
    if (!set) {
      response.status(404).json({ error: "Vocabulary set not found." });
      return;
    }
    const words = createStudyQueue(
      set.words,
      body.limit,
      Math.random,
      (word) =>
        word.excluded
          ? 0
          : getWordSelectionWeight(getWordLearningStatus(word, body.direction)),
    );
    response.json({ words });
  } catch (error) {
    next(error);
  }
});

app.put("/api/sets/:id/words/:wordIndex/progress", async (request, response, next) => {
  const body: unknown = request.body;
  if (!isWordProgressRequest(body)) {
    response.status(400).json({ error: "Provide a valid direction and answer result." });
    return;
  }

  const wordIndex = Number(request.params.wordIndex);
  if (!Number.isSafeInteger(wordIndex) || wordIndex < 0) {
    response.status(400).json({ error: "A word index is outside this vocabulary set." });
    return;
  }

  try {
    const updatedWord = await updateVocabularyWordProgress(
      request.params.id,
      wordIndex,
      body.direction,
      body.known,
    );
    if (!updatedWord) {
      response.status(404).json({ error: "Vocabulary set not found." });
      return;
    }
    response.json(updatedWord);
  } catch (error) {
    if (error instanceof RangeError) {
      response.status(400).json({ error: "A word index is outside this vocabulary set." });
      return;
    }
    next(error);
  }
});

app.put("/api/sets/:id/words/:wordIndex", async (request, response, next) => {
  const body: unknown = request.body;
  if (!isVocabularyWordEditRequest(body)) {
    response.status(400).json({ error: "Provide a valid vocabulary word edit." });
    return;
  }

  const wordIndex = Number(request.params.wordIndex);
  if (!Number.isSafeInteger(wordIndex) || wordIndex < 0) {
    response.status(400).json({ error: "A word index is outside this vocabulary set." });
    return;
  }

  try {
    const updatedWord = await updateVocabularyWord(
      request.params.id,
      wordIndex,
      body.field,
      body.value.trim(),
    );
    if (!updatedWord) {
      response.status(404).json({ error: "Vocabulary set not found." });
      return;
    }
    response.json(updatedWord);
  } catch (error) {
    if (error instanceof RangeError) {
      response.status(400).json({ error: "A word index is outside this vocabulary set." });
      return;
    }
    next(error);
  }
});

app.use("/api", (_request, response) => {
  response.status(404).json({ error: "API endpoint not found." });
});

const clientBuildDirectory = path.resolve("dist/client");
app.use(express.static(clientBuildDirectory));
app.get("/{*splat}", (_request, response, next) => {
  response.sendFile(path.join(clientBuildDirectory, "index.html"), (error) => {
    if (error) next(error);
  });
});

app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
  console.error(error);
  if (error instanceof SyntaxError && "body" in error) {
    response.status(400).json({ error: "Request body must contain valid JSON." });
    return;
  }
  response.status(500).json({ error: "An unexpected server error occurred." });
});

function isCreateSetRequest(
  value: unknown,
): value is { name: string; firstLanguage: string; secondLanguage: string; csv: string } {
  if (typeof value !== "object" || value === null) return false;
  const request = value as Record<string, unknown>;
  return (
    typeof request.name === "string" &&
    typeof request.firstLanguage === "string" &&
    typeof request.secondLanguage === "string" &&
    typeof request.csv === "string"
  );
}

function isStudySeriesRequest(
  value: unknown,
): value is { direction: LearningDirection; limit: number } {
  if (typeof value !== "object" || value === null) return false;
  const request = value as Record<string, unknown>;
  return (
    (request.direction === 0 || request.direction === 1) &&
    Number.isSafeInteger(request.limit) &&
    typeof request.limit === "number" &&
    request.limit >= 0 &&
    request.limit <= 10
  );
}

function isWordProgressRequest(
  value: unknown,
): value is { direction: LearningDirection; known: boolean } {
  if (typeof value !== "object" || value === null) return false;
  const request = value as Record<string, unknown>;
  return (
    (request.direction === 0 || request.direction === 1) &&
    typeof request.known === "boolean"
  );
}

function isVocabularyWordEditRequest(
  value: unknown,
): value is { field: "first" | "second"; value: string } {
  if (typeof value !== "object" || value === null) return false;
  const request = value as Record<string, unknown>;
  return (
    (request.field === "first" || request.field === "second") &&
    typeof request.value === "string" &&
    request.value.trim().length > 0
  );
}

