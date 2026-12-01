import type { OptionId, Question } from '../types';
import { isComplete, isMultipleResponse } from '../lib/answers';
import { displayOptions } from '../lib/letters';

type OptionState = 'default' | 'selected' | 'correct' | 'incorrect';

interface Props {
  question: Question;
  optionOrder: OptionId[];
  /** The selected BANK letters; empty when unanswered. */
  selected: readonly OptionId[];
  onSelect: (bankId: OptionId) => void;
  /** True once the learner has pressed Check on this question. */
  revealed: boolean;
}

/**
 * Same visual grammar in every state; only the colour role changes.
 *
 * The left bar is an inset shadow on a uniform 1px border, and the row has no
 * colour transition: a thicker left border on a rounded, animating box left
 * Chromium painting solid blocks of the border colour over the option.
 */
const STATE_STYLES: Record<OptionState, { row: string; chip: string; glyph: string }> = {
  default: {
    row: 'border-border-interactive bg-surface',
    chip: 'border border-border-interactive text-text-muted',
    glyph: 'invisible',
  },
  selected: {
    row: 'border-accent bg-tint-selected font-semibold shadow-[inset_2px_0_0_var(--accent)]',
    chip: 'bg-accent text-accent-on',
    glyph: 'text-accent',
  },
  correct: {
    row: 'border-correct bg-correct-tint font-semibold shadow-[inset_2px_0_0_var(--correct)]',
    chip: 'bg-correct text-correct-on',
    glyph: 'text-correct',
  },
  incorrect: {
    row: 'border-incorrect bg-incorrect-tint font-semibold shadow-[inset_2px_0_0_var(--incorrect)]',
    chip: 'bg-incorrect text-incorrect-on',
    glyph: 'text-incorrect',
  },
};

/**
 * Native inputs inside a fieldset: radios for one answer, checkboxes for
 * multiple-response. No custom key handling, so the platform's own semantics
 * are preserved for assistive technology. Once the required number of boxes is
 * ticked the rest are disabled until one is cleared.
 */
export function OptionList({ question, optionOrder, selected, onSelect, revealed }: Props) {
  const options = displayOptions(question, optionOrder);
  const multiple = isMultipleResponse(question);
  const full = multiple && isComplete(question, selected);

  return (
    <fieldset className="mt-5" disabled={revealed}>
      <legend className="sr-only">{question.question}</legend>
      <div className="flex flex-col gap-3">
        {options.map((option) => {
          const isSelected = selected.includes(option.bankId);
          const isAnswer = question.correctOptionIds.includes(option.bankId);
          const blocked = !revealed && full && !isSelected;

          // Before Check, only the blue selected state exists. After Check, every
          // correct option is marked, and wrong picks are marked too.
          let state: OptionState = isSelected ? 'selected' : 'default';
          if (revealed) {
            if (isAnswer) state = 'correct';
            else if (isSelected) state = 'incorrect';
            else state = 'default';
          }
          const style = STATE_STYLES[state];
          // Shape, not just colour: tick for right, cross for wrong.
          const glyph = state === 'incorrect' ? '✗' : '✓';

          return (
            <label
              key={option.bankId}
              className={[
                'relative block',
                blocked ? 'cursor-not-allowed opacity-60' : revealed ? 'cursor-default' : 'cursor-pointer',
              ].join(' ')}
            >
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name={`q-${question.id}`}
                value={option.bankId}
                checked={isSelected}
                onChange={() => onSelect(option.bankId)}
                disabled={blocked}
                aria-label={`Option ${option.id}: ${option.text}`}
                className="peer sr-only"
              />
              <span
                className={[
                  // No background here: it would override the state tints in the CSS.
                  'flex min-h-12 items-start gap-3 rounded-md border p-4 text-left',
                  // Only an unmarked option reacts to hover; a selected one stays blue.
                  state === 'default' && !revealed && !blocked ? 'hover:bg-tint-hover' : '',
                  'peer-focus-visible:outline peer-focus-visible:outline-[3px]',
                  'peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
                  style.row,
                ].join(' ')}
              >
                <span
                  aria-hidden="true"
                  className={[
                    'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-sm text-xs font-semibold',
                    style.chip,
                  ].join(' ')}
                >
                  {option.id}
                </span>
                <span className="flex-1">{option.text}</span>
                {/* Redundant signal so the state survives greyscale. */}
                <span aria-hidden="true" className={`shrink-0 font-bold ${style.glyph}`}>
                  {glyph}
                </span>
                {revealed && (isAnswer || isSelected) && (
                  <span className="sr-only">
                    {isAnswer
                      ? isSelected
                        ? 'Your answer, correct'
                        : 'Correct answer'
                      : 'Your answer, incorrect'}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
