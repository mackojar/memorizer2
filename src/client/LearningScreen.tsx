import { useState } from "react";
import type { VocabularySet, WordStatus } from "../shared/types";
import { getWordStatus, type StudyQueueItem } from "../shared/study";
import { ThemeToggle } from "./ThemeToggle";

export interface ProgressUpdate {
  wordIndex: number;
  status: WordStatus;
}

interface WordAssessment {
  firstKnown: boolean | null;
  secondKnown: boolean | null;
}

interface LearningScreenProps {
  set: VocabularySet;
  direction: 0 | 1;
  queue: StudyQueueItem<VocabularySet["words"][number]>[];
  onFinish: (updates: ProgressUpdate[]) => Promise<void>;
  isDarkTheme: boolean;
  onToggleTheme: () => void;
}

export function LearningScreen({
  set,
  direction,
  queue,
  onFinish,
  isDarkTheme,
  onToggleTheme,
}: LearningScreenProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [assessments, setAssessments] = useState<WordAssessment[]>(() =>
    queue.map(() => ({ firstKnown: null, secondKnown: null })),
  );
  const [isFinishing, setIsFinishing] = useState(false);
  const [error, setError] = useState("");

  const currentItem = queue[currentIndex];
  const currentAssessment = assessments[currentIndex];
  const secondDirection = direction === 0 ? 1 : 0;
  const firstWord = direction === 0 ? currentItem.word.first : currentItem.word.second;
  const secondWord = direction === 0 ? currentItem.word.second : currentItem.word.first;

  function answerFirst(known: boolean) {
    setAssessments((previous) =>
      previous.map((assessment, index) =>
        index === currentIndex && assessment.firstKnown === null
          ? { ...assessment, firstKnown: known }
          : assessment,
      ),
    );
  }

  function answerSecond(known: boolean) {
    setAssessments((previous) =>
      previous.map((assessment, index) =>
        index === currentIndex && assessment.secondKnown === null
          ? { ...assessment, secondKnown: known }
          : assessment,
      ),
    );
    if (currentIndex < queue.length - 1) {
      setCurrentIndex((index) => index + 1);
    }
  }

  async function finish() {
    setError("");
    setIsFinishing(true);
    const updates = queue.flatMap(({ index }, queueIndex) => {
      const assessment = assessments[queueIndex];
      if (assessment.firstKnown === null || assessment.secondKnown === null) return [];
      return [{
        wordIndex: index,
        status: getWordStatus(assessment.firstKnown, assessment.secondKnown),
      }];
    });

    try {
      await onFinish(updates);
    } catch (finishError) {
      setError(finishError instanceof Error ? finishError.message : "Could not save your progress.");
    } finally {
      setIsFinishing(false);
    }
  }

  return (
    <main className="study-screen">
      <header className="study-topbar">
        <p className="study-progress" aria-live="polite">
          {String(currentIndex + 1).padStart(2, "0")} <span>/</span>{" "}
          {String(queue.length).padStart(2, "0")}
        </p>
        <div className="study-topbar-actions">
          <ThemeToggle isDark={isDarkTheme} onToggle={onToggleTheme} />
          <button className="finish-button" type="button" onClick={() => void finish()} disabled={isFinishing}>
            {isFinishing ? "Saving…" : "Finish"}
          </button>
        </div>
      </header>

      <section className="study-content" aria-label="Vocabulary practice">
        <div className="study-word-card">
          <p className="study-language">{set.languages[direction]}</p>
          <h1>{firstWord}</h1>
          {currentAssessment.firstKnown !== null && (
            <div className="study-translation">
              <p className="study-language">{set.languages[secondDirection]}</p>
              <p>{secondWord}</p>
            </div>
          )}
        </div>

        <div className="study-assessment">
          {currentAssessment.firstKnown === null ? (
            <>
              <h2>Do you know this word?</h2>
              <AssessmentButtons value={null} onSelect={answerFirst} />
            </>
          ) : currentAssessment.secondKnown === null ? (
            <>
              <h2>Did you know the meaning?</h2>
              <AssessmentButtons value={null} onSelect={answerSecond} />
            </>
          ) : (
            <p className="assessment-complete" role="status">Answer recorded</p>
          )}
        </div>

        {error && <p className="study-error" role="alert">{error}</p>}

        <nav className="study-navigation" aria-label="Word navigation">
          <button
            className="navigation-button previous-button"
            type="button"
            onClick={() => setCurrentIndex((index) => index - 1)}
            disabled={currentIndex === 0 || isFinishing}
          >
            <span aria-hidden="true">←</span> Previous
          </button>
          <button
            className="navigation-button next-button"
            type="button"
            onClick={() => setCurrentIndex((index) => index + 1)}
            disabled={currentIndex === queue.length - 1 || isFinishing}
          >
            Next <span aria-hidden="true">→</span>
          </button>
        </nav>
      </section>
    </main>
  );
}

interface AssessmentButtonsProps {
  value: boolean | null;
  onSelect: (known: boolean) => void;
}

function AssessmentButtons({ value, onSelect }: AssessmentButtonsProps) {
  return (
    <div className="assessment-buttons">
      <button
        className={`answer-button know-button${value === true ? " chosen" : ""}`}
        type="button"
        aria-pressed={value === true}
        disabled={value !== null}
        onClick={() => onSelect(true)}
      >
        I know it
      </button>
      <button
        className={`answer-button unsure-button${value === false ? " chosen" : ""}`}
        type="button"
        aria-pressed={value === false}
        disabled={value !== null}
        onClick={() => onSelect(false)}
      >
        I don’t know
      </button>
    </div>
  );
}
