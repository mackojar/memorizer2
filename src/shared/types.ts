export const LEARNING_STATUSES = [0, 1, 2, 3, 4, 5] as const;

export type LearningStatus = (typeof LEARNING_STATUSES)[number];
export type LearningDirection = 0 | 1;

export interface VocabularyWord {
  first: string;
  second: string;
  excluded: boolean;
  firstToSecondStatus: LearningStatus;
  secondToFirstStatus: LearningStatus;
}

export interface VocabularySet {
  id: string;
  name: string;
  languages: [string, string];
  words: VocabularyWord[];
  createdAt: string;
}

export interface VocabularySetSummary {
  id: string;
  name: string;
  languages: [string, string];
  wordCount: number;
  firstToSecondStats: DirectionalVocabularyStats;
  secondToFirstStats: DirectionalVocabularyStats;
  excludedCount: number;
  wellKnownCount: number;
  toLearnCount: number;
  createdAt: string;
}

export interface VocabularySetDetails {
  id: string;
  name: string;
  languages: [string, string];
  wordCount: number;
  sampleWords: VocabularyWord[];
  firstToSecondStats: DirectionalVocabularyStats;
  secondToFirstStats: DirectionalVocabularyStats;
  excludedCount: number;
  wellKnownCount: number;
  toLearnCount: number;
  createdAt: string;
}

export interface DirectionalVocabularyStats {
  wellKnownCount: number;
  toLearnCount: number;
}
