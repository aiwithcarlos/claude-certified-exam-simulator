import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { formatDuration } from '../lib/time';
import type { HistoryEntry } from '../types';

interface Props {
  entries: HistoryEntry[];
  onBack: () => void;
  onClear: () => void;
}

const formatDate = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export function HistoryScreen({ entries, onBack, onClear }: Props) {
  const [confirming, setConfirming] = useState(false);

  return (
    <section className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Test history</h1>
        <Button variant="secondary" onClick={onBack}>
          Back to start
        </Button>
      </div>

      {entries.length === 0 ? (
        <p className="mt-8 rounded-lg border border-border bg-surface p-6 text-text-muted shadow-1">
          No completed tests yet. Your results will appear here once you finish one.
        </p>
      ) : (
        <>
          <div className="mt-6 overflow-hidden rounded-lg border border-border bg-surface shadow-1">
            <table className="history-table w-full text-left text-sm">
              <caption className="sr-only">
                Completed tests, most recent first: date, score, time taken and number of questions.
              </caption>
              <thead className="hidden border-b border-border text-xs uppercase tracking-wide text-text-muted sm:table-header-group">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Score</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Time</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Questions</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Mode</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="block border-b border-border last:border-0 sm:table-row"
                  >
                    <td data-label="Date" className="block px-5 py-1 sm:table-cell sm:py-3">
                      {formatDate(entry.finishedAt)}
                    </td>
                    <td data-label="Score" className="block px-5 py-1 font-semibold tabular sm:table-cell sm:py-3">
                      {entry.score}
                      <span className="font-normal text-text-muted">
                        {' '}
                        ({entry.correct}/{entry.total})
                      </span>
                    </td>
                    <td data-label="Time" className="block px-5 py-1 tabular sm:table-cell sm:py-3">
                      {formatDuration(entry.elapsedMs)}
                    </td>
                    <td data-label="Questions" className="block px-5 py-1 tabular sm:table-cell sm:py-3">
                      {entry.total}
                    </td>
                    <td data-label="Mode" className="block px-5 py-1 pb-4 sm:table-cell sm:py-3 sm:pb-3">
                      {entry.mode === 'exam' ? 'Exam' : 'Practice'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6">
            {confirming ? (
              <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Confirm clearing history">
                <p className="text-sm">Delete all {entries.length} saved results?</p>
                <Button
                  onClick={() => {
                    onClear();
                    setConfirming(false);
                  }}
                >
                  Yes, clear history
                </Button>
                <Button variant="secondary" onClick={() => setConfirming(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button variant="secondary" onClick={() => setConfirming(true)}>
                Clear history
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
