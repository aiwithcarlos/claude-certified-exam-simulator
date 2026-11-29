import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { formatDuration } from '../lib/time';
import type { TestLength, TestMode, TestSession } from '../types';

interface Props {
  bankSize: number;
  onStart: (length: TestLength, mode: TestMode) => void;
  resumable: TestSession | null;
  onResume: () => void;
  onDiscardResume: () => void;
  historyCount: number;
  onViewHistory: () => void;
  onExportPdf: () => Promise<void>;
}

const LENGTHS: Array<{ value: TestLength; label: string; hint: string }> = [
  { value: 30, label: 'Quick test', hint: '30 questions' },
  { value: 60, label: 'Full simulation', hint: '60 questions, like the real exam' },
];

export function HomeScreen({
  bankSize,
  onStart,
  resumable,
  onResume,
  onDiscardResume,
  historyCount,
  onViewHistory,
  onExportPdf,
}: Props) {
  const [length, setLength] = useState<TestLength>(30);
  const [examMode, setExamMode] = useState(false);
  const [exporting, setExporting] = useState(false);
  // Snapshot for the "time left" hint; Date.now() must not be called during render.
  const [renderedAt] = useState(() => Date.now());
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      await onExportPdf();
    } catch {
      // Rendering a large PDF can fail on low memory; never leave the button stuck.
      setExportError('The PDF could not be generated. Please try again.');
    } finally {
      setExporting(false);
    }
  };
  const short = bankSize < length;

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold sm:text-3xl">Practice for the CCAR-F exam</h1>
      <p className="mt-2 text-text-muted">
        Practice questions for the <b>Claude Certified Architect – Foundations</b> exam.
      </p>

      {resumable && (
        <div
          className="mt-6 rounded-lg border border-accent bg-tint-selected p-5"
          role="region"
          aria-label="Unfinished test"
        >
          <p className="font-semibold">You have an unfinished test.</p>
          <p className="mt-1 text-sm text-text-muted">
            Question {resumable.currentIndex + 1} of {resumable.items.length}, started{' '}
            {new Date(resumable.startedAt).toLocaleString()}
            {resumable.mode === 'exam' &&
              ` · exam mode, ${formatDuration(
                Math.max(0, 120 * 60_000 - (renderedAt - resumable.startedAt)),
              )} left`}
            .
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={onResume}>Resume test</Button>
            <Button variant="secondary" onClick={onDiscardResume}>
              Discard
            </Button>
          </div>
        </div>
      )}

      <div className="mt-8 rounded-lg border border-border bg-surface p-6 shadow-1">
        <fieldset>
          <legend className="text-sm font-semibold">Test length</legend>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            {LENGTHS.map((option) => {
              const isSelected = length === option.value;
              return (
                <label key={option.value} className="flex-1 cursor-pointer">
                  <input
                    type="radio"
                    name="length"
                    checked={isSelected}
                    onChange={() => setLength(option.value)}
                    className="peer sr-only"
                    aria-label={`${option.label}, ${option.hint}`}
                  />
                  <span
                    className={[
                      'block rounded-md border p-4 transition-colors',
                      'peer-focus-visible:outline peer-focus-visible:outline-[3px]',
                      'peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
                      isSelected
                        ? 'border-accent bg-tint-selected font-semibold'
                        : 'border-border-interactive hover:bg-tint-hover',
                    ].join(' ')}
                  >
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className={isSelected ? 'text-accent' : 'invisible'}>
                        ✓
                      </span>
                      {option.label}
                    </span>
                    <span className="mt-1 block text-sm font-normal text-text-muted">{option.hint}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <label className="mt-6 flex items-start gap-3">
          <input
            type="checkbox"
            checked={examMode}
            onChange={(e) => setExamMode(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[var(--accent)]"
          />
          <span>
            <span className="font-medium">Exam mode</span>
            <span className="block text-sm text-text-muted">
              Counts down from 120 minutes and finishes automatically at 00:00.
            </span>
          </span>
        </label>

        {short && (
          <p className="mt-6 rounded-md bg-surface-sunken p-3 text-sm text-text-muted" role="status">
            The bank holds {bankSize} questions, so this test will use all {bankSize}.
          </p>
        )}

        <Button className="mt-6 w-full sm:w-auto" onClick={() => onStart(length, examMode ? 'exam' : 'practice')}>
          Start test
        </Button>
      </div>

      <div className="mt-6 rounded-lg border border-border bg-surface p-6 shadow-1">
        <h2 className="text-sm font-semibold">Study offline</h2>
        <p className="mt-1 text-sm text-text-muted">
          Export all {bankSize} questions, their options and the correct answers with explanations as a PDF.
        </p>
        <Button
          variant="secondary"
          className="mt-4 w-full sm:w-auto"
          onClick={handleExport}
          disabled={exporting}
        >
          {exporting ? 'Preparing PDF…' : 'Export to PDF'}
        </Button>
        <p role="status" aria-live="polite" className="mt-3 text-sm">
          {exporting && <span className="text-text-muted">Building the document, this can take a moment.</span>}
          {exportError && <span className="text-danger">{exportError}</span>}
        </p>
      </div>

      <div className="mt-6 text-center sm:text-left">
        <button
          type="button"
          onClick={onViewHistory}
          className="text-sm font-semibold text-accent underline underline-offset-4"
        >
          View test history{historyCount > 0 ? ` (${historyCount})` : ''}
        </button>
      </div>
    </section>
  );
}
