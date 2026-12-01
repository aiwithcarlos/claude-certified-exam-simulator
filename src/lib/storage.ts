import type { HistoryEntry, Question, TestSession } from '../types';

export const SESSION_KEY = 'ccarf:session';
export const HISTORY_KEY = 'ccarf:history';
/**
 * 2 added pause state (a v1 session cannot be resumed). 3 made each answer a
 * list of letters; v2 sessions are migrated on load.
 */
export const SESSION_SCHEMA_VERSION = 3;
/** History entries are unaffected by session changes, so they stay at 1. */
export const HISTORY_SCHEMA_VERSION = 1;

/**
 * Every access is wrapped: localStorage throws in private mode, when site data
 * is blocked, and in some embedded webviews. Storage failure must degrade to
 * "no history, no resume", never to a crashed app.
 */
function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Quota exceeded or storage blocked: the test still works, it just won't persist. */
  }
}

function remove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* no-op */
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number => Number.isFinite(value) && Number(value) >= 0;

const isMode = (value: unknown) => value === 'practice' || value === 'exam';

/**
 * Stored data is untrusted: it can be hand-edited, truncated or written by an
 * extension. Anything the app would later read has to be checked here.
 */
function isSession(value: unknown): value is TestSession {
  if (!isObject(value)) return false;
  const { items, answers, currentIndex } = value;
  return (
    value.schemaVersion === SESSION_SCHEMA_VERSION &&
    typeof value.id === 'string' &&
    isCount(value.startedAt) &&
    isCount(value.pausedMs) &&
    (value.pausedAt === null || isCount(value.pausedAt)) &&
    isMode(value.mode) &&
    Array.isArray(items) &&
    items.every(
      (item) =>
        isObject(item) && typeof item.questionId === 'string' && Array.isArray(item.optionOrder),
    ) &&
    isObject(answers) &&
    Object.values(answers).every(Array.isArray) &&
    Number.isInteger(currentIndex) &&
    Number(currentIndex) >= 0 &&
    Number(currentIndex) < items.length
  );
}

/** Every slide shows each of its question's options once, and answers pick from them. */
function matchesBank(session: TestSession, bank: readonly Question[]): boolean {
  const optionsById = new Map(bank.map((q) => [q.id, q.options.map((o) => o.id)]));
  return session.items.every(({ questionId, optionOrder }) => {
    const options = optionsById.get(questionId);
    return (
      options !== undefined &&
      optionOrder.length === options.length &&
      options.every((id) => optionOrder.includes(id)) &&
      (session.answers[questionId] ?? []).every((id) => options.includes(id))
    );
  });
}

/** v2 stored one letter per answer. Anything else is returned untouched. */
function migrate(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  const s = value as { schemaVersion?: unknown; answers?: unknown };
  if (s.schemaVersion !== 2 || !isObject(s.answers)) return value;
  const answers = Object.fromEntries(
    Object.entries(s.answers).map(([id, letter]) => [id, [letter]]),
  );
  return { ...s, schemaVersion: SESSION_SCHEMA_VERSION, answers };
}

/**
 * Returns the stored session only if it is in progress AND every question it
 * refers to is still in the bank with the same options. A bank edit between
 * sessions would otherwise resume into a slide with missing content.
 */
export function loadResumableSession(bank: readonly Question[]): TestSession | null {
  const stored = migrate(read<unknown>(SESSION_KEY));
  if (!isSession(stored) || stored.status !== 'in-progress') return null;

  if (!matchesBank(stored, bank)) {
    clearSession();
    return null;
  }
  return stored;
}

export function saveSession(session: TestSession): void {
  write(SESSION_KEY, session);
}

export function clearSession(): void {
  remove(SESSION_KEY);
}

export function loadHistory(): HistoryEntry[] {
  const stored = read<unknown>(HISTORY_KEY);
  if (!Array.isArray(stored)) return [];
  return stored
    .filter((e): e is HistoryEntry => {
      if (!isObject(e)) return false;
      return (
        e.schemaVersion === HISTORY_SCHEMA_VERSION &&
        typeof e.id === 'string' &&
        [e.finishedAt, e.score, e.correct, e.total, e.elapsedMs].every(isCount) &&
        isMode(e.mode)
      );
    })
    .sort((a, b) => b.finishedAt - a.finishedAt);
}

export function saveHistory(entries: HistoryEntry[]): void {
  write(HISTORY_KEY, entries);
}

export function clearHistory(): void {
  remove(HISTORY_KEY);
}
