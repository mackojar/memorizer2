export const WORD_STATUSES = ["well-known", "needs-practice", "unknown"] as const;

export type WordStatus = (typeof WORD_STATUSES)[number];

export interface VocabularyWord {
  first: string;
  second: string;
  status: WordStatus;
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
