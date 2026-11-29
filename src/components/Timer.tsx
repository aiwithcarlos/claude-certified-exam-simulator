import { formatDuration } from '../lib/time';

interface Props {
  elapsedMs: number;
  /** Present in exam mode only; when set the chip counts down. */
  remainingMs?: number;
}

export function Timer({ elapsedMs, remainingMs }: Props) {
  const countdown = remainingMs !== undefined;
  const value = countdown ? remainingMs : elapsedMs;
  const urgent = countdown && remainingMs < 5 * 60_000;

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-pill border border-border bg-surface px-3 py-1 text-sm tabular ${
        urgent ? 'text-danger font-semibold' : 'text-text-muted'
      }`}
    >
      <span aria-hidden="true">{countdown ? '⏳' : '⏱'}</span>
      {/* Polite, not assertive: a per-second interruption would be unusable with a screen reader. */}
      <span aria-live="off">{formatDuration(value)}</span>
      <span className="sr-only">
        {countdown ? `${formatDuration(value)} remaining` : `${formatDuration(value)} elapsed`}
      </span>
    </span>
  );
}
