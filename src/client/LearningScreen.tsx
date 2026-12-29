import { useEffect, useRef, useState, type FormEvent } from "react";
import type { LearningDirection, LearningStatus, VocabularySet } from "../shared/types";
import {
  createNextStudyRound,
  getNextLearningStatus,
  getWordLearningStatus,
  type StudyQueueItem,
} from "../shared/study";
import {
  createSpeechRecognizer,
  getSpeechLocale,
  normalizeSpokenAnswer,
  type SpeechRecognizer,
} from "./speech.js";
import { ThemeToggle } from "./ThemeToggle";

export interface ProgressUpdate {
  wordIndex: number;
  direction: LearningDirection;
  known: boolean;
}

interface WordAssessment {
  firstKnown: boolean | null;
  secondKnown: boolean | null;
  known: boolean | null;
  status: LearningStatus | null;
  recognizedAnswer: string | null;
  saved: boolean;
  advanceAfterSave: boolean;
}

function createWordAssessments(count: number): WordAssessment[] {
  return Array.from({ length: count }, () => ({
    firstKnown: null,
    secondKnown: null,
    known: null,
    status: null,
    recognizedAnswer: null,
    saved: false,
    advanceAfterSave: false,
  }));
}

interface LearningScreenProps {
  set: VocabularySet;
  direction: LearningDirection;
  queue: StudyQueueItem<VocabularySet["words"][number]>[];
  onWordRated: (update: ProgressUpdate) => Promise<void>;
  onWordEdited: (
    wordIndex: number,
    field: "first" | "second",
    value: string,
  ) => Promise<VocabularySet["words"][number]>;
  onNewSeries: () => Promise<StudyQueueItem<VocabularySet["words"][number]>[]>;
  onFinish: () => void;
  isDarkTheme: boolean;
  onToggleTheme: () => void;
}

export function LearningScreen({
  set,
  direction,
  queue,
  onWordRated,
  onWordEdited,
  onNewSeries,
  onFinish,
  isDarkTheme,
  onToggleTheme,
}: LearningScreenProps) {
  const [studyQueue, setStudyQueue] = useState(queue);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [round, setRound] = useState(1);
  const [isGroupComplete, setIsGroupComplete] = useState(false);
  const [isRoundComplete, setIsRoundComplete] = useState(false);
  const [assessments, setAssessments] = useState<WordAssessment[]>(() =>
    createWordAssessments(queue.length),
  );
  const [savingIndex, setSavingIndex] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [editingField, setEditingField] = useState<"first" | "second" | null>(null);
  const [editedDescription, setEditedDescription] = useState("");
  const [isSavingWord, setIsSavingWord] = useState(false);
  const recognitionRef = useRef<SpeechRecognizer | null>(null);

  const currentItem = studyQueue[currentIndex];
  const currentAssessment = assessments[currentIndex];
  const secondDirection = direction === 0 ? 1 : 0;
  const firstWord = direction === 0 ? currentItem.word.first : currentItem.word.second;
  const secondWord = direction === 0 ? currentItem.word.second : currentItem.word.first;
  const firstWordField = direction === 0 ? "first" : "second";
  const secondWordField = direction === 0 ? "second" : "first";
  const firstLanguage = set.languages[direction];
  const secondLanguage = set.languages[secondDirection];
  const currentStatus = getWordLearningStatus(currentItem.word, direction);

  useEffect(
    () => () => {
      window.speechSynthesis?.cancel();
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    },
    [],
  );

  function speakWord(word: string, language: string) {
    setSpeechError("");
    const locale = getSpeechLocale(language);
    if (!locale) {
      setSpeechError(
        `Pronunciation for "${language}" is not configured. Choose a known language or enter a locale such as en-US.`,
      );
      return;
    }
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setSpeechError("Speech playback is not available in this browser.");
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = locale;
      utterance.onerror = (event) => {
        if (event.error !== "canceled" && event.error !== "interrupted") {
          setSpeechError(`Could not play pronunciation in ${language}.`);
        }
      };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    } catch (speechFailure) {
      setSpeechError(
        speechFailure instanceof Error
          ? `Could not play pronunciation: ${speechFailure.message}`
          : "Could not play pronunciation.",
      );
    }
  }

  useEffect(() => {
    const scores = assessments.flatMap((assessment) =>
      assessment.status === null ? [] : [assessment.status],
    );
    if (
      scores.length !== studyQueue.length ||
      assessments.some((assessment) => !assessment.saved)
    ) {
      return;
    }

    if (scores.every((status) => status === 5)) {
      setIsGroupComplete(true);
      return;
    }

    if (isRoundComplete) return;

    if (assessments.some(
      (assessment) => assessment.firstKnown === false && assessment.secondKnown === null,
    )) {
      setIsRoundComplete(true);
      return;
    }

    if (isVoiceMode) {
      setIsRoundComplete(true);
      return;
    }

    const nextQueue = createNextStudyRound(studyQueue, scores, direction);
    setStudyQueue(nextQueue);
    setAssessments(createWordAssessments(nextQueue.length));
    setCurrentIndex(0);
    setRound((currentRound) => currentRound + 1);
  }, [assessments, isRoundComplete, isVoiceMode, studyQueue.length]);

  function setAssessment(index: number, update: Partial<WordAssessment>) {
    setAssessments((previous) =>
      previous.map((assessment, queueIndex) =>
        queueIndex === index ? { ...assessment, ...update } : assessment,
      ),
    );
  }

  async function saveRating(
    queueIndex: number,
    known: boolean,
    advanceAfterSave: boolean,
  ) {
    setError("");
    setSavingIndex(queueIndex);
    try {
      await onWordRated({ wordIndex: studyQueue[queueIndex].index, direction, known });
      setAssessment(queueIndex, { saved: true });
      if (
        advanceAfterSave &&
        currentIndex === queueIndex &&
        queueIndex < studyQueue.length - 1
      ) {
        setCurrentIndex(queueIndex + 1);
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your progress.");
    } finally {
      setSavingIndex(null);
    }
  }

  async function saveEditedWord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editingField === null) return;
    const value = editedDescription.trim();
    if (!value) {
      setError("The word cannot be empty.");
      return;
    }
    setError("");
    setIsSavingWord(true);
    try {
      const updatedWord = await onWordEdited(
        currentItem.index,
        editingField,
        value,
      );
      setStudyQueue((currentQueue) =>
        currentQueue.map((item) =>
          item.index === currentItem.index
            ? { ...item, word: updatedWord }
            : item,
        ),
      );
      setEditingField(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this word.");
    } finally {
      setIsSavingWord(false);
    }
  }

  function answerFirst(known: boolean) {
    if (known) {
      setAssessment(currentIndex, { firstKnown: true });
      return;
    }

    const status = getNextLearningStatus(currentStatus, false);
    setAssessment(currentIndex, {
      firstKnown: false,
      known: false,
      status,
      saved: false,
      advanceAfterSave: false,
    });
    void saveRating(currentIndex, false, false);
  }

  function answerSecond(known: boolean) {
    const status = getNextLearningStatus(currentStatus, known);
    setAssessment(currentIndex, {
      secondKnown: known,
      known,
      status,
      saved: false,
      advanceAfterSave: true,
    });
    void saveRating(currentIndex, known, true);
  }

  function cancelVoiceRecognition() {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    recognition?.abort();
    setIsListening(false);
  }

  function recordVoiceAnswer(knewWord: boolean, recognizedAnswer: string | null) {
    setVoiceError("");
    const status = getNextLearningStatus(currentStatus, knewWord);
    setAssessment(currentIndex, {
      firstKnown: true,
      secondKnown: knewWord,
      known: knewWord,
      status,
      recognizedAnswer,
      saved: false,
      advanceAfterSave: false,
    });
    void saveRating(currentIndex, knewWord, false);
  }

  function answerWithVoice(transcript: string) {
    const knewWord =
      normalizeSpokenAnswer(transcript) === normalizeSpokenAnswer(secondWord);
    recordVoiceAnswer(knewWord, transcript);
  }

  function answerUnknown() {
    cancelVoiceRecognition();
    recordVoiceAnswer(false, null);
  }

  function getVoiceRecognitionError(errorCode: string) {
    switch (errorCode) {
      case "not-allowed":
      case "service-not-allowed":
        return "Microphone access was denied. Allow microphone access to use voice answers.";
      case "audio-capture":
        return "No microphone was found. Connect a microphone and try again.";
      case "network":
        return "Speech recognition is unavailable. Check your connection and try again.";
      case "no-speech":
        return "No speech was detected. Try again.";
      default:
        return "Speech recognition failed. Try again.";
    }
  }

  function startVoiceRecognition() {
    setVoiceError("");
    const locale = getSpeechLocale(secondLanguage);
    if (!locale) {
      setVoiceError(
        `Speech recognition for "${secondLanguage}" is not configured. Choose a known language or enter a locale such as en-US.`,
      );
      return;
    }

    let recognition: SpeechRecognizer | null;
    try {
      recognition = createSpeechRecognizer();
    } catch (recognitionFailure) {
      setVoiceError(
        recognitionFailure instanceof Error
          ? `Could not start speech recognition: ${recognitionFailure.message}`
          : "Could not start speech recognition.",
      );
      return;
    }
    if (!recognition) {
      setVoiceError("Speech recognition is not available in this browser.");
      return;
    }

    let receivedResult = false;
    recognition.lang = locale;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      const result = event.results[event.results.length - 1];
      if (!result?.isFinal) return;

      const transcript = result[0]?.transcript.trim();
      if (!transcript) {
        receivedResult = true;
        recognitionRef.current = null;
        setIsListening(false);
        setVoiceError("No speech was detected. Try again.");
        return;
      }

      receivedResult = true;
      recognitionRef.current = null;
      setIsListening(false);
      answerWithVoice(transcript);
    };
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setIsListening(false);
      if (event.error !== "aborted") {
        setVoiceError(getVoiceRecognitionError(event.error));
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setIsListening(false);
      if (!receivedResult) setVoiceError("No speech was detected. Try again.");
    };

    recognitionRef.current = recognition;
    try {
      window.speechSynthesis?.cancel();
      recognition.start();
      setIsListening(true);
    } catch (recognitionFailure) {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceError(
        recognitionFailure instanceof Error
          ? `Could not start speech recognition: ${recognitionFailure.message}`
          : "Could not start speech recognition.",
      );
    }
  }

  function retrySave(queueIndex: number) {
    const assessment = assessments[queueIndex];
    if (assessment.status === null || assessment.known === null || assessment.saved) return;
    void saveRating(queueIndex, assessment.known, assessment.advanceAfterSave);
  }

  function startNextRound() {
    const scores = assessments.flatMap((assessment) =>
      assessment.status === null ? [] : [assessment.status],
    );
    if (
      scores.length !== studyQueue.length ||
      assessments.some((assessment) => !assessment.saved)
    ) {
      return;
    }

    const nextQueue = createNextStudyRound(studyQueue, scores, direction);
    setStudyQueue(nextQueue);
    setAssessments(createWordAssessments(nextQueue.length));
    setCurrentIndex(0);
    setRound((currentRound) => currentRound + 1);
    setIsRoundComplete(false);
    setError("");
    setVoiceError("");
  }

  async function startNewSeries() {
    if (savingIndex !== null || isSavingWord || editingField !== null) return;

    const unsavedIndex = assessments.findIndex(
      (assessment) => assessment.status !== null && !assessment.saved,
    );
    if (unsavedIndex !== -1) {
      setCurrentIndex(unsavedIndex);
      setError("Save the pending word rating before starting a new series.");
      return;
    }

    let nextQueue: StudyQueueItem<VocabularySet["words"][number]>[];
    try {
      nextQueue = await onNewSeries();
    } catch (seriesError) {
      setError(seriesError instanceof Error ? seriesError.message : "Could not create a new series.");
      return;
    }
    if (nextQueue.length === 0) {
      setError("There are no words left to learn in this direction.");
      return;
    }

    cancelVoiceRecognition();
    window.speechSynthesis?.cancel();
    setStudyQueue(nextQueue);
    setCurrentIndex(0);
    setRound(1);
    setIsGroupComplete(false);
    setIsRoundComplete(false);
    setAssessments(createWordAssessments(nextQueue.length));
    setError("");
    setSpeechError("");
    setVoiceError("");
  }

  function finish() {
    if (savingIndex !== null || isSavingWord || editingField !== null) return;
    const unsavedIndex = assessments.findIndex(
      (assessment) => assessment.status !== null && !assessment.saved,
    );
    if (unsavedIndex !== -1) {
      setCurrentIndex(unsavedIndex);
      setError("Save the pending word rating before finishing.");
      return;
    }
    onFinish();
  }

  return (
    <main className="study-screen">
      <header className="study-topbar">
        <p className="study-progress" aria-live="polite">
          Round {round} <span>·</span>{" "}
          {String(currentIndex + 1).padStart(2, "0")} <span>/</span>{" "}
          {String(studyQueue.length).padStart(2, "0")}
        </p>
        <div className="study-topbar-actions">
          <button
            className="finish-button"
            type="button"
            onClick={startNewSeries}
            disabled={
              savingIndex !== null ||
              isSavingWord ||
              editingField !== null ||
              assessments.some((assessment) => assessment.status !== null && !assessment.saved)
            }
          >
            New series
          </button>
          <label className="voice-mode-toggle">
            <input
              type="checkbox"
              checked={isVoiceMode}
              onChange={(event) => {
                const enabled = event.currentTarget.checked;
                if (!enabled) cancelVoiceRecognition();
                setIsVoiceMode(enabled);
                setVoiceError("");
              }}
            />
            <span className="voice-mode-switch" aria-hidden="true" />
            <span>Voice answers</span>
          </label>
          <ThemeToggle isDark={isDarkTheme} onToggle={onToggleTheme} />
          <button
            className="finish-button"
            type="button"
            onClick={finish}
            disabled={savingIndex !== null || isSavingWord || editingField !== null}
          >
            Finish
          </button>
        </div>
      </header>

      <section className="study-content" aria-label="Vocabulary practice">
        <div className="study-word-card">
          <p className="study-language">{firstLanguage}</p>
          {editingField === firstWordField ? (
            <form className="translation-edit-form word-prompt-edit-form" onSubmit={saveEditedWord}>
              <input
                autoFocus
                aria-label={`Edit ${firstLanguage} word`}
                value={editedDescription}
                onChange={(event) => setEditedDescription(event.target.value)}
                disabled={isSavingWord}
              />
              <div className="translation-edit-actions">
                <button className="word-audio-button" type="submit" disabled={isSavingWord}>
                  {isSavingWord ? "Saving…" : "Save"}
                </button>
                <button
                  className="word-audio-button"
                  type="button"
                  onClick={() => setEditingField(null)}
                  disabled={isSavingWord}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="study-word-audio">
              <h1>{firstWord}</h1>
              <button
                className="word-audio-button"
                type="button"
                aria-label={`Listen to ${firstLanguage} pronunciation`}
                disabled={isListening || editingField !== null}
                onClick={() => speakWord(firstWord, firstLanguage)}
              >
                <span aria-hidden="true">♫</span> Listen
              </button>
              <button
                className="edit-word-button"
                type="button"
                onClick={() => {
                  setEditedDescription(firstWord);
                  setEditingField(firstWordField);
                  setError("");
                }}
              >
                Edit
              </button>
            </div>
          )}
          {currentAssessment.firstKnown !== null && (
            <div className="study-translation">
              <p className="study-language">{secondLanguage}</p>
              {editingField === secondWordField ? (
                <form className="translation-edit-form" onSubmit={saveEditedWord}>
                  <input
                    autoFocus
                    aria-label={`Edit ${secondLanguage} translation`}
                    value={editedDescription}
                    onChange={(event) => setEditedDescription(event.target.value)}
                    disabled={isSavingWord}
                  />
                  <div className="translation-edit-actions">
                    <button className="word-audio-button" type="submit" disabled={isSavingWord}>
                      {isSavingWord ? "Saving…" : "Save"}
                    </button>
                    <button
                      className="word-audio-button"
                      type="button"
                      onClick={() => setEditingField(null)}
                      disabled={isSavingWord}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="translation-word-audio">
                    <p>{secondWord}</p>
                    <button
                      className="word-audio-button"
                      type="button"
                      aria-label={`Listen to ${secondLanguage} pronunciation`}
                      disabled={isListening || editingField !== null}
                      onClick={() => speakWord(secondWord, secondLanguage)}
                    >
                      <span aria-hidden="true">♫</span> Listen
                    </button>
                  </div>
                  <button
                    className="edit-word-button"
                    type="button"
                    onClick={() => {
                      setEditedDescription(secondWord);
                      setEditingField(secondWordField);
                      setError("");
                    }}
                  >
                    Edit
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="study-assessment">
          {speechError && <p className="study-error" role="alert">{speechError}</p>}
          {voiceError && <p className="study-error" role="alert">{voiceError}</p>}
          {currentAssessment.status !== null ? (
            <>
              {isGroupComplete && (
                <p className="round-complete" role="status">
                  All selected words are well known.
                </p>
              )}
              {isRoundComplete && (
                <p className="round-ready" role="status">
                  Round complete. Review any word, or continue to the next round.
                </p>
              )}
              {currentAssessment.recognizedAnswer !== null ? (
                <>
                  <p
                    className={`assessment-complete voice-answer-result ${
                      currentAssessment.secondKnown ? "correct" : "incorrect"
                    }`}
                    role="status"
                  >
                    {currentAssessment.secondKnown ? "Correct!" : "Not quite."}
                  </p>
                  <p className="voice-answer-details">
                    You said “{currentAssessment.recognizedAnswer}”.
                    {!currentAssessment.secondKnown && (
                      <> The correct answer is <strong>{secondWord}</strong>.</>
                    )}
                  </p>
                </>
              ) : (
                <p className="assessment-complete" role="status">
                  {currentAssessment.secondKnown === true
                    ? "You knew it"
                    : "Did not know"}
                </p>
              )}
              {savingIndex === currentIndex ? (
                <p className="saving-progress">Saving progress…</p>
              ) : (
                !currentAssessment.saved && (
                  <button
                    className="retry-save-button"
                    type="button"
                    onClick={() => retrySave(currentIndex)}
                  >
                    Retry saving
                  </button>
                )
              )}
            </>
          ) : isVoiceMode ? (
            <>
              <h2>Say the translation aloud.</h2>
              <div className="assessment-buttons voice-answer-actions">
                <button
                  className="answer-button voice-answer-button"
                  type="button"
                  disabled={savingIndex !== null || isSavingWord || editingField !== null}
                  onClick={isListening ? cancelVoiceRecognition : startVoiceRecognition}
                >
                  {isListening ? "Cancel listening" : "Speak answer"}
                </button>
                <button
                  className="answer-button unsure-button voice-answer-button"
                  type="button"
                  disabled={savingIndex !== null || isSavingWord || editingField !== null}
                  onClick={answerUnknown}
                >
                  I don’t know
                </button>
              </div>
              {isListening && (
                <p className="voice-listening" role="status">
                  Listening… Say the word in {secondLanguage}.
                </p>
              )}
            </>
          ) : currentAssessment.firstKnown === null ? (
            <>
              <h2>Do you know this word?</h2>
              <AssessmentButtons
                value={null}
                disabled={savingIndex !== null || isSavingWord || editingField !== null}
                onSelect={answerFirst}
              />
            </>
          ) : (
            <>
              <h2>Did you know the meaning?</h2>
              <AssessmentButtons
                value={null}
                disabled={savingIndex !== null || isSavingWord || editingField !== null}
                onSelect={answerSecond}
              />
            </>
          )}
        </div>

        {error && <p className="study-error" role="alert">{error}</p>}

        <nav className="study-navigation" aria-label="Word navigation">
          <button
            className="navigation-button previous-button"
            type="button"
            onClick={() => {
              cancelVoiceRecognition();
              setCurrentIndex((index) => index - 1);
            }}
            disabled={currentIndex === 0 || isSavingWord || editingField !== null}
          >
            <span aria-hidden="true">←</span> Previous
          </button>
          <button
            className="navigation-button next-button"
            type="button"
            onClick={() => {
              cancelVoiceRecognition();
              if (isRoundComplete && currentIndex === studyQueue.length - 1) {
                startNextRound();
              } else {
                setCurrentIndex((index) => index + 1);
              }
            }}
            disabled={
              isSavingWord ||
              editingField !== null ||
              currentIndex === studyQueue.length - 1 &&
              (isGroupComplete || !isRoundComplete)
            }
          >
            {isRoundComplete && currentIndex === studyQueue.length - 1 ? "Next round" : "Next"}
            <span aria-hidden="true">→</span>
          </button>
        </nav>
      </section>
    </main>
  );
}

interface AssessmentButtonsProps {
  value: boolean | null;
  disabled: boolean;
  onSelect: (known: boolean) => void;
}

function AssessmentButtons({ value, disabled, onSelect }: AssessmentButtonsProps) {
  return (
    <div className="assessment-buttons">
      <button
        className={`answer-button know-button${value === true ? " chosen" : ""}`}
        type="button"
        aria-pressed={value === true}
        disabled={disabled || value !== null}
        onClick={() => onSelect(true)}
      >
        I know it
      </button>
      <button
        className={`answer-button unsure-button${value === false ? " chosen" : ""}`}
        type="button"
        aria-pressed={value === false}
        disabled={disabled || value !== null}
        onClick={() => onSelect(false)}
      >
        I don’t know
      </button>
    </div>
  );
}
