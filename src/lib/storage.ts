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

function isSession(value: unknown): value is TestSession {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Partial<TestSession>;
  return (
    s.schemaVersion === SESSION_SCHEMA_VERSION &&
    typeof s.id === 'string' &&
    typeof s.startedAt === 'number' &&
    typeof s.pausedMs === 'number' &&
    (s.pausedAt === null || typeof s.pausedAt === 'number') &&
    Array.isArray(s.items) &&
    typeof s.answers === 'object' &&
    s.answers !== null &&
    typeof s.currentIndex === 'number'
  );
}

/** v2 stored one letter per answer. Anything else is returned untouched. */
function migrate(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  const s = value as { schemaVersion?: unknown; answers?: unknown };
  if (s.schemaVersion !== 2 || typeof s.answers !== 'object' || s.answers === null) return value;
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

  const optionCounts = new Map(bank.map((q) => [q.id, q.options.length]));
  if (!stored.items.every((item) => optionCounts.get(item.questionId) === item.optionOrder?.length)) {
    clearSession();
    return null;
  }
  if (stored.items.length === 0) {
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
      if (typeof e !== 'object' || e === null) return false;
      const h = e as Partial<HistoryEntry>;
      return (
        h.schemaVersion === HISTORY_SCHEMA_VERSION &&
        typeof h.id === 'string' &&
        typeof h.finishedAt === 'number' &&
        typeof h.score === 'number' &&
        typeof h.total === 'number'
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
