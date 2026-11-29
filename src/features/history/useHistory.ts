import { useCallback, useState } from 'react';
import type { HistoryEntry, ScoreResult, TestSession } from '../../types';
import { clearHistory, loadHistory, saveHistory } from '../../lib/storage';

export function toHistoryEntry(session: TestSession, result: ScoreResult): HistoryEntry {
  const finishedAt = session.endedAt ?? Date.now();
  return {
    id: session.id,
    schemaVersion: 1,
    finishedAt,
    score: result.score,
    correct: result.correct,
    total: result.total,
    elapsedMs: Math.max(0, finishedAt - session.startedAt - session.pausedMs),
    mode: session.mode,
    byDomain: result.byDomain,
  };
}

export function useHistory() {
  const [entries, setEntries] = useState<HistoryEntry[]>(loadHistory);

  /** Idempotent: finishing re-renders, and a session must not be recorded twice. */
  const record = useCallback((entry: HistoryEntry) => {
    setEntries((prev) => {
      if (prev.some((e) => e.id === entry.id)) return prev;
      const next = [entry, ...prev].sort((a, b) => b.finishedAt - a.finishedAt);
      saveHistory(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    clearHistory();
    setEntries([]);
  }, []);

  return { entries, record, clear };
}
