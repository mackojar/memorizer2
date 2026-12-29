import { useEffect, useRef, useState, type FormEvent } from "react";
import type {
  LearningDirection,
  VocabularySet,
  VocabularySetDetails,
  VocabularySetSummary,
  VocabularyWord,
} from "../shared/types";
import { getVocabularyStats, type StudyQueueItem } from "../shared/study";
import packageJson from "../../package.json";
import { LearningScreen, type ProgressUpdate } from "./LearningScreen";
import { LanguageCombobox } from "./LanguageCombobox";
import { ThemeToggle } from "./ThemeToggle";

interface ActiveStudySession {
  set: VocabularySet;
  direction: LearningDirection;
  queue: StudyQueueItem<VocabularySet["words"][number]>[];
}

export function App() {
  const [themeMode, setThemeMode] = useState<"system" | "light" | "dark">(() => {
    const savedTheme = window.localStorage.getItem("memorize-theme");
    return savedTheme === "light" || savedTheme === "dark" ? savedTheme : "system";
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [name, setName] = useState("");
  const [firstLanguage, setFirstLanguage] = useState("");
  const [secondLanguage, setSecondLanguage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sets, setSets] = useState<VocabularySetSummary[]>([]);
  const [selectedSet, setSelectedSet] = useState<VocabularySetDetails | null>(null);
  const [studyDirection, setStudyDirection] = useState<LearningDirection>(0);
  const [studySession, setStudySession] = useState<ActiveStudySession | null>(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSetActionPending, setIsSetActionPending] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const createSetDialogRef = useRef<HTMLDialogElement>(null);
  const isDarkTheme = themeMode === "dark" || (themeMode === "system" && systemPrefersDark);

  useEffect(() => {
    const dialog = createSetDialogRef.current;
    if (!dialog) return;
    if (isCreateModalOpen && !dialog.open) dialog.showModal();
    if (!isCreateModalOpen && dialog.open) dialog.close();
  }, [isCreateModalOpen]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystemTheme = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);
    mediaQuery.addEventListener("change", updateSystemTheme);
    return () => mediaQuery.removeEventListener("change", updateSystemTheme);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme =
      themeMode === "system" ? (systemPrefersDark ? "dark" : "light") : themeMode;
    if (themeMode === "system") {
      window.localStorage.removeItem("memorize-theme");
    } else {
      window.localStorage.setItem("memorize-theme", themeMode);
    }
  }, [systemPrefersDark, themeMode]);

  function toggleTheme() {
    setThemeMode(isDarkTheme ? "light" : "dark");
  }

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
      const result = (await response.json()) as
        | { id: string; wordCount: number }
        | { error: string };
      if (!response.ok) {
        throw new Error("error" in result ? result.error : "Could not save this set.");
      }

      setSelectedSet(null);
      await loadSets();
      setName("");
      setFirstLanguage("");
      setSecondLanguage("");
      setFile(null);
      setIsCreateModalOpen(false);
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
      const result = (await response.json()) as VocabularySetDetails | { error: string };
      if (!response.ok) {
        throw new Error("error" in result ? result.error : "Could not open this set.");
      }
      setSelectedSet(result as VocabularySetDetails);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not open this set.");
    }
  }

  async function startLearning() {
    if (!selectedSet) return;
    try {
      const queue = await getStudyQueue(selectedSet.id, studyDirection);
      if (queue.length === 0) return;
      setStudySession({
        set: {
          ...selectedSet,
          words: selectedSet.sampleWords,
        },
        direction: studyDirection,
        queue,
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not start learning.");
    }
  }

  async function getStudyQueue(
    setId: string,
    direction: LearningDirection,
  ): Promise<StudyQueueItem<VocabularyWord>[]> {
    const response = await fetch(`/api/sets/${encodeURIComponent(setId)}/study-series`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direction, limit: 10 }),
    });
    const result = (await response.json()) as
      | { words: StudyQueueItem<VocabularyWord>[] }
      | { error: string };
    if (!response.ok) {
      throw new Error("error" in result ? result.error : "Could not create a study series.");
    }
    return (result as { words: StudyQueueItem<VocabularyWord>[] }).words;
  }

  function updateSetInView(updatedSet: VocabularySet) {
    const stats = getVocabularyStats(updatedSet.words);
    setSelectedSet((currentSet) =>
      currentSet?.id === updatedSet.id
        ? {
            ...updatedSet,
            wordCount: updatedSet.words.length,
            sampleWords: updatedSet.words.slice(0, 5),
            ...stats,
          }
        : currentSet,
    );
    setStudySession((currentSession) =>
      currentSession?.set.id === updatedSet.id
        ? { ...currentSession, set: updatedSet }
        : currentSession,
    );
    setSets((currentSets) =>
      currentSets.map((set) =>
        set.id === updatedSet.id
          ? {
              ...set,
              languages: updatedSet.languages,
              wordCount: updatedSet.words.length,
              ...stats,
              createdAt: updatedSet.createdAt,
            }
          : set,
      ),
    );
  }

  function updateWordInView(wordIndex: number, updatedWord: VocabularyWord) {
    const updatedSet = selectedSet
      ? {
          ...selectedSet,
          sampleWords: selectedSet.sampleWords.map((word, index) =>
            index === wordIndex ? updatedWord : word,
          ),
        }
      : null;
    if (updatedSet) {
      setSelectedSet(updatedSet);
    }
    setStudySession((currentSession) =>
      currentSession
        ? {
            ...currentSession,
            set: {
              ...currentSession.set,
              words: currentSession.set.words.map((word, index) =>
                index === wordIndex ? updatedWord : word,
              ),
            },
          }
        : currentSession,
    );
  }

  async function getNewStudyQueue() {
    if (!studySession) return [];
    return getStudyQueue(studySession.set.id, studySession.direction);
  }

  async function saveWordProgress(update: ProgressUpdate) {
    if (!studySession) throw new Error("The learning session has ended.");
    const response = await fetch(
      `/api/sets/${encodeURIComponent(studySession.set.id)}/words/${update.wordIndex}/progress`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction: update.direction, known: update.known }),
      },
    );
    const result = (await response.json()) as VocabularyWord | { error: string };
    if (!response.ok) {
      throw new Error("error" in result ? result.error : "Could not save your progress.");
    }
    updateWordInView(update.wordIndex, result as VocabularyWord);
  }

  async function saveWordEdit(
    wordIndex: number,
    field: "first" | "second",
    value: string,
  ): Promise<VocabularyWord> {
    if (!studySession) throw new Error("The learning session has ended.");
    const response = await fetch(
      `/api/sets/${encodeURIComponent(studySession.set.id)}/words/${wordIndex}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ field, value }),
      },
    );
    const result = (await response.json()) as VocabularyWord | { error: string };
    if (!response.ok) {
      throw new Error("error" in result ? result.error : "Could not save this word.");
    }
    const updatedWord = result as VocabularyWord;
    updateWordInView(wordIndex, updatedWord);
    return updatedWord;
  }

  async function finishLearning() {
    setStudySession(null);
    await loadSets();
  }

  async function resetSelectedSetProgress() {
    if (!selectedSet || !window.confirm(`Reset learning progress for "${selectedSet.name}"?`)) {
      return;
    }

    setError("");
    setIsSetActionPending(true);
    try {
      const response = await fetch(
        `/api/sets/${encodeURIComponent(selectedSet.id)}/progress/reset`,
        { method: "POST" },
      );
      const result = (await response.json()) as VocabularySet | { error: string };
      if (!response.ok) {
        throw new Error("error" in result ? result.error : "Could not reset learning progress.");
      }
      updateSetInView(result as VocabularySet);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Could not reset learning progress.");
    } finally {
      setIsSetActionPending(false);
    }
  }

  async function removeSelectedSet() {
    if (!selectedSet || !window.confirm(`Remove "${selectedSet.name}" and all its words?`)) {
      return;
    }

    const setId = selectedSet.id;
    setError("");
    setIsSetActionPending(true);
    try {
      const response = await fetch(`/api/sets/${encodeURIComponent(setId)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        throw new Error(result.error ?? "Could not remove this vocabulary set.");
      }
      setSets((currentSets) => currentSets.filter((set) => set.id !== setId));
      setSelectedSet((currentSet) => currentSet?.id === setId ? null : currentSet);
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Could not remove this set.");
    } finally {
      setIsSetActionPending(false);
    }
  }

  const selectedSetStats = selectedSet
    ? sets.find((set) => set.id === selectedSet.id) ?? null
    : null;

  if (studySession) {
    return (
      <LearningScreen
        set={studySession.set}
        direction={studySession.direction}
        queue={studySession.queue}
        onWordRated={saveWordProgress}
        onWordEdited={saveWordEdit}
        onNewSeries={getNewStudyQueue}
        onFinish={finishLearning}
        isDarkTheme={isDarkTheme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <p className="eyebrow">MEMORIZE</p>
          <h1>Your vocabulary sets.</h1>
          <p className="intro">
            Choose a set to review your progress and start learning.
          </p>
        </div>
        <div className="page-header-tools">
          <p className="app-version">{packageJson.version}</p>
          <div className="page-header-actions">
            <button
              className="add-set-button"
              type="button"
              onClick={() => {
                setError("");
                setIsCreateModalOpen(true);
              }}
            >
              <span aria-hidden="true">+</span> Add set
            </button>
            <ThemeToggle isDark={isDarkTheme} onToggle={toggleTheme} />
          </div>
        </div>
      </header>

      <dialog
        ref={createSetDialogRef}
        className="create-set-dialog"
        aria-labelledby="create-set-heading"
        onCancel={() => setIsCreateModalOpen(false)}
        onClose={() => setIsCreateModalOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setIsCreateModalOpen(false);
        }}
      >
        <section className="panel create-set-panel">
          <div className="create-set-dialog-heading">
            <div>
              <h2 id="create-set-heading">Add a vocabulary set</h2>
              <p>One word pair per row. No header row.</p>
            </div>
            <button
              className="dialog-close-button"
              type="button"
              aria-label="Close"
              onClick={() => setIsCreateModalOpen(false)}
            >
              ×
            </button>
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
              <LanguageCombobox
                id="first-language"
                label="Language in column 1"
                value={firstLanguage}
                onChange={setFirstLanguage}
                placeholder="e.g. English"
              />
              <LanguageCombobox
                id="second-language"
                label="Language in column 2"
                value={secondLanguage}
                onChange={setSecondLanguage}
                placeholder="e.g. Spanish"
              />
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
      </dialog>

      <section className="panel sets-panel" aria-labelledby="sets-heading">
        <div className="section-heading">
          <div>
            <h2 id="sets-heading">Your sets</h2>
            <p>{sets.length ? `${sets.length} saved` : "Saved on this device"}</p>
          </div>
        </div>
        {error && !isCreateModalOpen && <p className="error-message" role="alert">{error}</p>}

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
                  <span className="set-stats">
                    <span className="set-stats-row">
                      <span className="set-stats-direction">
                        {set.languages[0]} → {set.languages[1]}
                      </span>
                      <span className="set-stats-values">
                        <span className="known-stat">
                          {set.firstToSecondStats.wellKnownCount} known well
                        </span>
                        <span>{set.firstToSecondStats.toLearnCount} to learn</span>
                      </span>
                    </span>
                    <span className="set-stats-row">
                      <span className="set-stats-direction">
                        {set.languages[1]} → {set.languages[0]}
                      </span>
                      <span className="set-stats-values">
                        <span className="known-stat">
                          {set.secondToFirstStats.wellKnownCount} known well
                        </span>
                        <span>{set.secondToFirstStats.toLearnCount} to learn</span>
                      </span>
                    </span>
                    <span className="set-stats-row">
                      <span className="set-stats-direction">Well known</span>
                      <span className="set-stats-values">
                        <span className="excluded-stat">{set.excludedCount}</span>
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {selectedSet && selectedSetStats && (
          <div className="word-preview">
            <div className="preview-heading">
              <h3>{selectedSet.name}</h3>
              <span>{selectedSet.wordCount} words</span>
            </div>
            <ul>
              {selectedSet.sampleWords.map((word, index) => (
                <li key={`${word.first}-${index}`}>
                  <span>{word.first}</span>
                  <span>{word.second}</span>
                </li>
              ))}
            </ul>
            {selectedSet.wordCount > 5 && (
              <p className="more-words">and {selectedSet.wordCount - 5} more…</p>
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
              disabled={selectedSetStats.toLearnCount === 0}
            >
              {selectedSetStats.toLearnCount === 0
                ? selectedSetStats.excludedCount > 0
                  ? "Nothing left to learn"
                  : "All words are well known"
                : "Start learning"}
              {selectedSetStats.toLearnCount > 0 && <span aria-hidden="true">→</span>}
            </button>
            <div className="set-actions">
              <button
                className="reset-set-button"
                type="button"
                onClick={() => void resetSelectedSetProgress()}
                disabled={isSetActionPending}
              >
                Reset learning status
              </button>
              <button
                className="remove-set-button"
                type="button"
                onClick={() => void removeSelectedSet()}
                disabled={isSetActionPending}
              >
                Remove set
              </button>
            </div>
          </div>
        )}
      </section>
      <footer>Built for curious minds.</footer>
    </main>
  );
}
