export const LEARNING_STATUSES = [0, 1, 2, 3, 4, 5] as const;

export type LearningStatus = (typeof LEARNING_STATUSES)[number];

export interface VocabularyWord {
  first: string;
  second: string;
  status: LearningStatus;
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
  wellKnownCount: number;
  toLearnCount: number;
  createdAt: string;
}
