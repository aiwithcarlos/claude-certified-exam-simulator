import { useId, useState } from 'react';

const COLLAPSE_OVER_CHARS = 420;

/**
 * Distinct inset block above the question. Long scenarios collapse on small
 * screens so the first answer option stays above the fold.
 */
export function ScenarioBlock({ scenario }: { scenario: string }) {
  const id = useId();
  const long = scenario.length > COLLAPSE_OVER_CHARS;
  const [expanded, setExpanded] = useState(false);

  if (!scenario.trim()) return null;

  return (
    <div className="rounded-md border-l-[3px] border-accent bg-surface-sunken p-4">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-muted">Scenario</p>
      <p
        id={id}
        className={`max-w-measure text-sm sm:text-base ${
          long && !expanded ? 'line-clamp-6 sm:line-clamp-none' : ''
        }`}
      >
        {scenario}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls={id}
          className="mt-2 text-sm font-semibold text-accent underline underline-offset-2 sm:hidden"
        >
          {expanded ? 'Show less' : 'Show full scenario'}
        </button>
      )}
    </div>
  );
}
