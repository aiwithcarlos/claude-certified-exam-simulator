import { ThemeToggle } from './ThemeToggle';
import type { Theme } from '../lib/theme';

type Props = { theme: Theme; onThemeChange: (t: Theme) => void };

/** App-wide header: brand on the left, colour-theme switch on the right. */
export function TopBar({ theme, onThemeChange }: Props) {
  return (
    <header className="mx-auto mb-8 flex max-w-3xl items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {/* Decorative: the adjacent text already names the app. */}
        <img src="/favicon.svg" alt="" width={36} height={36} className="h-9 w-9 shrink-0" />
        <span className="truncate text-lg font-bold">
          <span className="sm:hidden" aria-hidden="true">
            CCAR-F
          </span>
          <span className="hidden sm:inline">CCAR-F Exam Simulator</span>
          <span className="sr-only sm:hidden">CCAR-F Exam Simulator</span>
        </span>
      </div>
      <ThemeToggle theme={theme} onChange={onThemeChange} />
    </header>
  );
}
