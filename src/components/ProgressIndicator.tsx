export type ItemStatus = 'answered' | 'skipped' | 'unseen';

interface Props {
  current: number; // 1-based
  total: number;
  statuses: ItemStatus[];
}

/**
 * "Question 7 of 30" plus a bar and a per-question dot strip. A skipped
 * question is marked in --warning so it is visible before Finish; the count is
 * also stated in text, so the warning is never carried by colour alone.
 */
export function ProgressIndicator({ current, total, statuses }: Props) {
  const percent = total > 0 ? (current / total) * 100 : 0;
  const answered = statuses.filter((s) => s === 'answered').length;
  const skipped = statuses.filter((s) => s === 'skipped').length;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 text-sm">
        {/* This is the single announcement of slide changes: the sr-only
            duplicate it replaced caused screen readers to read it twice. */}
        <p className="font-medium" aria-live="polite">
          Question {current} of {total}
        </p>
        <p className="tabular text-text-muted">
          {answered} answered
          {skipped > 0 && (
            <>
              {' · '}
              <span className="font-semibold text-warning">{skipped} skipped</span>
            </>
          )}
        </p>
      </div>

      <div
        className="mt-2 h-1.5 w-full overflow-hidden rounded-pill bg-track"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-valuetext={`Question ${current} of ${total}, ${answered} answered, ${skipped} skipped`}
      >
        <div className="h-full rounded-pill bg-accent transition-[width]" style={{ width: `${percent}%` }} />
      </div>

      {/* Decorative: every value here is already in the text above. */}
      <ul aria-hidden="true" className="mt-2 flex flex-wrap gap-1">
        {statuses.map((status, i) => (
          <li
            key={i}
            className={[
              'h-1.5 w-1.5 rounded-pill',
              status === 'answered' ? 'bg-accent' : status === 'skipped' ? 'bg-warning' : 'bg-track',
              i === current - 1 ? 'ring-2 ring-text ring-offset-1 ring-offset-[var(--bg)]' : '',
            ].join(' ')}
          />
        ))}
      </ul>
    </div>
  );
}
