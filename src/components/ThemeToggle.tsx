import type { Theme } from '../lib/theme';

const OPTIONS: Theme[] = ['light', 'dark', 'system'];

export function ThemeToggle({ theme, onChange }: { theme: Theme; onChange: (t: Theme) => void }) {
  return (
    <fieldset className="inline-flex rounded-pill border border-border bg-surface p-1">
      <legend className="sr-only">Colour theme</legend>
      {OPTIONS.map((option) => {
        const isSelected = theme === option;
        return (
          <label key={option} className="cursor-pointer">
            <input
              type="radio"
              name="theme"
              checked={isSelected}
              onChange={() => onChange(option)}
              className="peer sr-only"
            />
            <span
              className={[
                'block rounded-pill px-3 py-1 text-xs font-semibold capitalize transition-colors',
                'peer-focus-visible:outline peer-focus-visible:outline-[3px]',
                'peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
                isSelected ? 'bg-accent text-accent-on' : 'text-text-muted hover:bg-tint-hover',
              ].join(' ')}
            >
              {option}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
