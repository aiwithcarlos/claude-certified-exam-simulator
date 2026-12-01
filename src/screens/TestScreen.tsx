import { useEffect, useRef, useState } from 'react';
import { AnswerFeedback } from '../components/AnswerFeedback';
import { ProgressIndicator, type ItemStatus } from '../components/ProgressIndicator';
import { QuestionCard } from '../components/QuestionCard';
import { Timer } from '../components/Timer';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { isComplete, isExactMatch, isMultipleResponse } from '../lib/answers';
import type { OptionId, Question, SessionItem } from '../types';

interface Props {
  question: Question;
  item: SessionItem;
  index: number;
  total: number;
  statuses: ItemStatus[];
  selected: readonly OptionId[];
  isLast: boolean;
  isFirst: boolean;
  elapsedMs: number;
  remainingMs?: number;
  notice: string | null;
  onSelect: (optionId: OptionId) => void;
  onNext: () => void;
  onPrev: () => void;
  onFinish: () => void;
  onDiscard: () => void;
  isPaused: boolean;
  onPause: () => void;
  onUnpause: () => void;
  /** False in exam mode, where Check is not offered at all. */
  canCheck: boolean;
  revealed: boolean;
  onCheck: () => void;
}

export function TestScreen(props: Props) {
  const { question, item, index, total, selected, isLast, isFirst } = props;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  // Move focus to the new question on each slide so keyboard and screen-reader
  // users are not left at the bottom of the previous one.
  useEffect(() => {
    headingRef.current?.focus();
  }, [question.id]);

  const unanswered = props.statuses.filter((s) => s !== 'answered').length;
  const multiple = isMultipleResponse(question);
  const required = question.correctOptionIds.length;
  const complete = isComplete(question, selected);

  return (
    <section className="mx-auto max-w-3xl">
      {/* Top-left controls, sitting below the theme switch in the page shell. */}
      <div className="mb-6 flex flex-wrap gap-3">
        <Button type="button" variant="secondary" onClick={() => setConfirmingDiscard(true)}>
          Discard
        </Button>
        <Button type="button" variant="secondary" onClick={props.onPause}>
          Pause
        </Button>
      </div>

      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-48 flex-1">
          <ProgressIndicator current={index + 1} total={total} statuses={props.statuses} />
        </div>
        <Timer elapsedMs={props.elapsedMs} remainingMs={props.remainingMs} />
      </header>

      {props.notice && (
        <p className="mb-4 rounded-md bg-surface-sunken p-3 text-sm text-text-muted" role="status">
          {props.notice}
        </p>
      )}

      {/* A form, so Enter on a focused option submits and advances. */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          // Skipping is allowed: advancing never requires a selection.
          if (isLast) props.onFinish();
          else props.onNext();
        }}
      >
        <QuestionCard
          ref={headingRef}
          question={question}
          optionOrder={item.optionOrder}
          selected={selected}
          onSelect={props.onSelect}
          revealed={props.revealed}
        />

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="secondary" onClick={props.onPrev} disabled={isFirst}>
              Previous
            </Button>
            {props.canCheck && (
              <Button
                type="button"
                variant="secondary"
                onClick={props.onCheck}
                disabled={!complete || props.revealed}
              >
                Check
              </Button>
            )}
          </div>
          <Button type="submit">{isLast ? 'Finish the test' : 'Next question'}</Button>
        </div>
      </form>

      <p className="mt-3 text-sm" role="status" aria-live="polite">
        {props.revealed ? (
          isExactMatch(question, selected) ? (
            <span className="font-semibold text-correct">Correct.</span>
          ) : (
            <span className="font-semibold text-incorrect">
              Not quite — the correct {multiple ? 'answers are' : 'answer is'} marked in green.
            </span>
          )
        ) : selected.length === 0 ? (
          <span className="text-text-muted">
            {multiple && `Select ${required} answers. `}
            You can continue without answering. Skipped questions are marked wrong.
          </span>
        ) : multiple ? (
          <span className="text-text-muted">
            {selected.length} of {required} selected.{' '}
            {complete
              ? 'Clear one to choose a different answer.'
              : 'An incomplete answer is marked wrong.'}
          </span>
        ) : null}
      </p>

      {props.revealed && <AnswerFeedback question={question} optionOrder={item.optionOrder} />}

      <Modal
        open={confirmingDiscard}
        title="Discard this test?"
        description={
          unanswered > 0
            ? `The test ends now and you go straight to your results. ${unanswered} unanswered ${
                unanswered === 1 ? 'question' : 'questions'
              } will be marked wrong.`
            : 'The test ends now and you go straight to your results.'
        }
        onCancel={() => setConfirmingDiscard(false)}
      >
        <Button variant="secondary" onClick={() => setConfirmingDiscard(false)}>
          Cancel
        </Button>
        <Button
          onClick={() => {
            setConfirmingDiscard(false);
            props.onDiscard();
          }}
        >
          Discard and see results
        </Button>
      </Modal>

      {/* Not dismissible: paused means paused, so Resume is the only way out. */}
      <Modal
        open={props.isPaused}
        title="Test is paused"
        description="Click on the Resume button to continue with the test."
        onCancel={props.onUnpause}
        dismissible={false}
      >
        <Button onClick={props.onUnpause}>Resume</Button>
      </Modal>
    </section>
  );
}
