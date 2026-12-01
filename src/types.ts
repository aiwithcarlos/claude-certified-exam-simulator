/** E only occurs on multiple-response questions, which have five options. */
export type OptionId = 'A' | 'B' | 'C' | 'D' | 'E';
export const OPTION_IDS: readonly OptionId[] = ['A', 'B', 'C', 'D', 'E'] as const;

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface QuestionOption {
  id: OptionId;
  text: string;
}

/**
 * A question as the app uses it. loadBank.ts normalizes the bank's two item
 * types into this one shape.
 */
export interface Question {
  id: string;
  domain: string;
  difficulty: Difficulty;
  /** Optional in the schema; rendered above the question when non-empty. */
  scenario: string;
  question: string;
  options: QuestionOption[];
  /** One id for multiple-choice, two or three for multiple-response. */
  correctOptionIds: OptionId[];
  explanation: string;
  sourceHint: string;
  needsHumanVerification: boolean;
}

export type TestMode = 'practice' | 'exam';
export type TestLength = 30 | 60;

/**
 * One slide of a session. `optionOrder` is presentation only:
 * display slot i shows bank option optionOrder[i].
 */
export interface SessionItem {
  questionId: string;
  optionOrder: OptionId[];
}

/**
 * Answers are keyed by question id, never by slide index, so scoring is
 * independent of presentation order. Values are the selected BANK letters,
 * sorted; a question with nothing selected has no entry.
 */
export type AnswerMap = Readonly<Record<string, OptionId[] | undefined>>;

export interface TestSession {
  id: string;
  schemaVersion: 3;
  startedAt: number;
  endedAt: number | null;
  /** When the clock was stopped, or null while running. */
  pausedAt: number | null;
  /** Total time already spent paused, excluded from elapsed time. */
  pausedMs: number;
  mode: TestMode;
  requestedLength: TestLength;
  status: 'in-progress' | 'finished';
  items: SessionItem[];
  answers: AnswerMap;
  currentIndex: number;
}

export interface DomainScore {
  domain: string;
  correct: number;
  total: number;
  percent: number;
}

export interface ScoreResult {
  /** 0-100, rounded. */
  score: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  total: number;
  byDomain: DomainScore[];
}

export interface HistoryEntry {
  id: string;
  schemaVersion: 1;
  finishedAt: number;
  score: number;
  correct: number;
  total: number;
  elapsedMs: number;
  mode: TestMode;
  byDomain: DomainScore[];
}
