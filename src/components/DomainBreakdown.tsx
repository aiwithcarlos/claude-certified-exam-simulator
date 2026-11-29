import type { DomainScore } from '../types';

/** Weakest domain first - the point of the breakdown is what to study next. */
export function DomainBreakdown({ byDomain }: { byDomain: DomainScore[] }) {
  return (
    <section aria-labelledby="breakdown-heading" className="mt-8">
      <h3 id="breakdown-heading" className="text-base font-semibold">
        Score by domain
      </h3>
      <ul className="mt-4 flex flex-col gap-4">
        {byDomain.map((d) => (
          <li key={d.domain}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className="font-medium">{d.domain}</span>
              <span className="tabular text-text-muted">
                {d.correct}/{d.total} · {d.percent}%
              </span>
            </div>
            <div
              className="mt-1.5 h-1.5 w-full overflow-hidden rounded-pill bg-track"
              role="img"
              aria-label={`${d.domain}: ${d.correct} of ${d.total} correct, ${d.percent} percent`}
            >
              <div className="h-full rounded-pill bg-accent" style={{ width: `${d.percent}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
