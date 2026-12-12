import { useEffect, useState, type FormEvent } from "react";
import type { VocabularySet, VocabularySetSummary } from "../shared/types";
import { createStudyQueue, type StudyQueueItem } from "../shared/study";
import { LearningScreen, type ProgressUpdate } from "./LearningScreen";

interface ActiveStudySession {
  set: VocabularySet;
  direction: 0 | 1;
  queue: StudyQueueItem<VocabularySet["words"][number]>[];
}

export function App() {
  const [name, setName] = useState("");
  const [firstLanguage, setFirstLanguage] = useState("");
  const [secondLanguage, setSecondLanguage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sets, setSets] = useState<VocabularySetSummary[]>([]);
  const [selectedSet, setSelectedSet] = useState<VocabularySet | null>(null);
  const [studyDirection, setStudyDirection] = useState<0 | 1>(0);
  const [studySession, setStudySession] = useState<ActiveStudySession | null>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function loadSets() {
    const response = await fetch("/api/sets");
    if (!response.ok) throw new Error("Could not load saved vocabulary sets.");
    setSets((await response.json()) as VocabularySetSummary[]);
  }

  useEffect(() => {
    loadSets().catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Could not load saved sets.");
    });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!file) {
      setError("Choose a CSV file first.");
      return;
    }

    setIsSaving(true);
    try {
      const csv = await file.text();
      const response = await fetch("/api/sets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, firstLanguage, secondLanguage, csv }),
      });
      const result = (await response.json()) as VocabularySet | { error: string };
      if (!response.ok) {
        throw new Error("error" in result ? result.error : "Could not save this set.");
      }

      const savedSet = result as VocabularySet;
      setSelectedSet(savedSet);
      await loadSets();
      setName("");
      setFirstLanguage("");
      setSecondLanguage("");
      setFile(null);
      const fileInput = document.getElementById("csv-file") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this set.");
    } finally {
      setIsSaving(false);
    }
  }

  async function showSet(id: string) {
    setError("");
    try {
      const response = await fetch(`/api/sets/${encodeURIComponent(id)}`);
      const result = (await response.json()) as VocabularySet | { error: string };
      if (!response.ok) {
        throw new Error("error" in result ? result.error : "Could not open this set.");
      }
      setSelectedSet(result as VocabularySet);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not open this set.");
    }
  }

  function startLearning() {
    if (!selectedSet) return;
    setStudySession({
      set: selectedSet,
      direction: studyDirection,
      queue: createStudyQueue(selectedSet.words),
    });
  }

  async function finishLearning(updates: ProgressUpdate[]) {
    if (studySession && updates.length > 0) {
      const response = await fetch(`/api/sets/${encodeURIComponent(studySession.set.id)}/progress`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      const result = (await response.json()) as VocabularySet | { error: string };
      if (!response.ok) {
        throw new Error("error" in result ? result.error : "Could not save your progress.");
      }

      const updatedSet = result as VocabularySet;
      setSelectedSet(updatedSet);
      setSets((currentSets) =>
        currentSets.map((set) =>
          set.id === updatedSet.id
            ? {
                ...set,
                languages: updatedSet.languages,
                wordCount: updatedSet.words.length,
                createdAt: updatedSet.createdAt,
              }
            : set,
        ),
      );
    }
    setStudySession(null);
  }

  if (studySession) {
    return (
      <LearningScreen
        set={studySession.set}
        direction={studySession.direction}
        queue={studySession.queue}
        onFinish={finishLearning}
      />
    );
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <p className="eyebrow">MEMORIZE</p>
        <h1>Your words, ready to learn.</h1>
        <p className="intro">
          Create a vocabulary set from a two-column CSV file. You choose the language for each
          column.
        </p>
      </header>

      <div className="content-grid">
        <section className="panel upload-panel" aria-labelledby="upload-heading">
          <div className="section-heading">
            <span className="step-number">01</span>
            <div>
              <h2 id="upload-heading">Create a set</h2>
              <p>One word pair per row. No header row.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <label>
              Set name
              <input
                autoComplete="off"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Travel basics"
              />
            </label>

            <div className="language-fields">
              <label>
                Language in column 1
                <input
                  required
                  value={firstLanguage}
                  onChange={(event) => setFirstLanguage(event.target.value)}
                  placeholder="e.g. English"
                />
              </label>
              <label>
                Language in column 2
                <input
                  required
                  value={secondLanguage}
                  onChange={(event) => setSecondLanguage(event.target.value)}
                  placeholder="e.g. Spanish"
                />
              </label>
            </div>

            <label className="file-picker" htmlFor="csv-file">
              <span className="file-icon" aria-hidden="true">↑</span>
              <span>
                <strong>{file ? file.name : "Choose a CSV file"}</strong>
                <small>{file ? "Click to choose a different file" : "CSV format · two columns"}</small>
              </span>
              <input
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                required
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>

            {error && <p className="error-message" role="alert">{error}</p>}

            <button className="primary-button" type="submit" disabled={isSaving}>
              {isSaving ? "Saving set…" : "Save vocabulary set"}
              <span aria-hidden="true">→</span>
            </button>
          </form>
        </section>

        <section className="panel sets-panel" aria-labelledby="sets-heading">
          <div className="section-heading">
            <span className="step-number">02</span>
            <div>
              <h2 id="sets-heading">Your sets</h2>
              <p>{sets.length ? `${sets.length} saved` : "Saved on this device"}</p>
            </div>
          </div>

          {sets.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon" aria-hidden="true">▤</span>
              <p>Your vocabulary sets will appear here.</p>
            </div>
          ) : (
            <ul className="set-list">
              {sets.map((set) => (
                <li key={set.id}>
                  <button
                    className={`set-card${selectedSet?.id === set.id ? " selected" : ""}`}
                    type="button"
                    onClick={() => {
                      setStudyDirection(0);
                      void showSet(set.id);
                    }}
                  >
                    <span className="set-card-top">
                      <strong>{set.name}</strong>
                      <span className="word-count">{set.wordCount} words</span>
                    </span>
                    <span className="language-pair">{set.languages[0]} <span aria-hidden="true">↔</span> {set.languages[1]}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selectedSet && (
            <div className="word-preview">
              <div className="preview-heading">
                <h3>{selectedSet.name}</h3>
                <span>{selectedSet.words.length} words</span>
              </div>
              <ul>
                {selectedSet.words.slice(0, 5).map((word, index) => (
                  <li key={`${word.first}-${index}`}>
                    <span>{word.first}</span>
                    <span>{word.second}</span>
                  </li>
                ))}
              </ul>
              {selectedSet.words.length > 5 && (
                <p className="more-words">and {selectedSet.words.length - 5} more…</p>
              )}
              <label className="direction-picker">
                Show this language first
                <select
                  value={studyDirection}
                  onChange={(event) => setStudyDirection(event.target.value === "1" ? 1 : 0)}
                >
                  <option value={0}>{selectedSet.languages[0]}</option>
                  <option value={1}>{selectedSet.languages[1]}</option>
                </select>
              </label>
              <button
                className="primary-button start-learning-button"
                type="button"
                onClick={startLearning}
                disabled={selectedSet.words.length === 0}
              >
                Start learning <span aria-hidden="true">→</span>
              </button>
            </div>
          )}
        </section>
      </div>
      <footer>Built for curious minds.</footer>
    </main>
  );
}
