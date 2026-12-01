import { beforeEach, describe, expect, it } from 'vitest';
import {
  HISTORY_KEY,
  SESSION_KEY,
  clearSession,
  loadHistory,
  loadResumableSession,
  saveHistory,
  saveSession,
} from './storage';
import type { HistoryEntry, Question, TestSession } from '../types';

const question = (id: string): Question => ({
  id,
  domain: 'D1',
  difficulty: 'easy',
  scenario: '',
  question: 'q',
  options: [
    { id: 'A', text: 'a' },
    { id: 'B', text: 'b' },
    { id: 'C', text: 'c' },
    { id: 'D', text: 'd' },
  ],
  correctOptionIds: ['A'],
  explanation: 'A B C D',
  sourceHint: '',
  needsHumanVerification: false,
});

const bank = [question('q1'), question('q2')];

const session = (over: Partial<TestSession> = {}): TestSession => ({
  id: 's1',
  schemaVersion: 3,
  startedAt: 1_000,
  endedAt: null,
  pausedAt: null,
  pausedMs: 0,
  mode: 'practice',
  requestedLength: 30,
  status: 'in-progress',
  items: [
    { questionId: 'q1', optionOrder: ['C', 'A', 'D', 'B'] },
    { questionId: 'q2', optionOrder: ['A', 'B', 'C', 'D'] },
  ],
  answers: { q1: ['C'] },
  currentIndex: 1,
  ...over,
});

const entry = (over: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: 'h1',
  schemaVersion: 1,
  finishedAt: 5_000,
  score: 80,
  correct: 24,
  total: 30,
  elapsedMs: 600_000,
  mode: 'practice',
  byDomain: [],
  ...over,
});

beforeEach(() => localStorage.clear());

describe('session persistence', () => {
  it('round-trips an in-progress session, answers and shuffle included', () => {
    saveSession(session());
    const loaded = loadResumableSession(bank);
    expect(loaded).toEqual(session());
    expect(loaded?.items[0].optionOrder).toEqual(['C', 'A', 'D', 'B']);
  });

  it('does not resume a finished session', () => {
    saveSession(session({ status: 'finished', endedAt: 9_000 }));
    expect(loadResumableSession(bank)).toBeNull();
  });

  it('does not resume a session whose questions have left the bank', () => {
    saveSession(session());
    expect(loadResumableSession([question('q1')])).toBeNull();
    // and it cleans up after itself rather than asking again next load
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('ignores a v1 session, written before pause state existed', () => {
    const { pausedAt, pausedMs, ...v1 } = { ...session(), schemaVersion: 1 };
    void pausedAt;
    void pausedMs;
    localStorage.setItem(SESSION_KEY, JSON.stringify(v1));
    expect(loadResumableSession(bank)).toBeNull();
  });

  it('migrates a v2 session, wrapping each single answer in a list', () => {
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ ...session(), schemaVersion: 2, answers: { q1: 'C' } }),
    );
    expect(loadResumableSession(bank)).toEqual(session());
  });

  it('does not resume when a question has gained or lost options', () => {
    saveSession(session());
    const changed = question('q1');
    changed.options = [...changed.options, { id: 'E', text: 'e' }];
    expect(loadResumableSession([changed, question('q2')])).toBeNull();
  });

  it('round-trips an accumulated pause', () => {
    saveSession(session({ pausedAt: 4_000, pausedMs: 12_345 }));
    const loaded = loadResumableSession(bank);
    expect(loaded?.pausedAt).toBe(4_000);
    expect(loaded?.pausedMs).toBe(12_345);
  });

  it('survives corrupt JSON instead of throwing', () => {
    localStorage.setItem(SESSION_KEY, '{ not json');
    expect(loadResumableSession(bank)).toBeNull();
  });

  it.each([
    ['a missing item', { items: [null] }],
    ['an option order with repeats', { items: [{ questionId: 'q1', optionOrder: ['A', 'A', 'A', 'A'] }], currentIndex: 0 }],
    ['an answer that is not a list', { answers: { q1: 'C' } }],
    ['an answer naming no option', { answers: { q1: ['Z'] } }],
    ['a slide number out of range', { currentIndex: 5 }],
    ['an unknown mode', { mode: 'cheat' }],
  ])('rejects a tampered session with %s', (_label, over) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session(), ...over }));
    expect(loadResumableSession(bank)).toBeNull();
  });

  it('clears on demand', () => {
    saveSession(session());
    clearSession();
    expect(loadResumableSession(bank)).toBeNull();
  });
});

describe('history persistence', () => {
  it('returns entries most recent first', () => {
    saveHistory([entry({ id: 'old', finishedAt: 1 }), entry({ id: 'new', finishedAt: 99 })]);
    expect(loadHistory().map((e) => e.id)).toEqual(['new', 'old']);
  });

  it('drops malformed entries but keeps the good ones', () => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([entry(), { id: 'junk' }, null, 7]));
    expect(loadHistory()).toHaveLength(1);
  });

  it('drops entries with wrongly typed fields', () => {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify([entry({ id: 'ok' }), { ...entry(), correct: {} }, { ...entry(), elapsedMs: null }]),
    );
    expect(loadHistory().map((e) => e.id)).toEqual(['ok']);
  });

  it('returns an empty list when nothing is stored', () => {
    expect(loadHistory()).toEqual([]);
  });

  it('returns an empty list when the stored value is not an array', () => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify({ nope: true }));
    expect(loadHistory()).toEqual([]);
  });
});
