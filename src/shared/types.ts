export type WordStatus = "well-known" | "needs-practice" | "unknown";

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
  createdAt: string;
}
