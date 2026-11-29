import { forwardRef } from 'react';
import type { OptionId, Question } from '../types';
import { OptionList } from './OptionList';
import { ScenarioBlock } from './ScenarioBlock';

interface Props {
  question: Question;
  optionOrder: OptionId[];
  selected: OptionId | undefined;
  onSelect: (bankId: OptionId) => void;
  revealed: boolean;
}

/** Receives everything it renders. It never reads the bank itself. */
export const QuestionCard = forwardRef<HTMLHeadingElement, Props>(function QuestionCard(
  { question, optionOrder, selected, onSelect, revealed },
  headingRef,
) {
  return (
    <article className="rounded-lg border border-border bg-surface p-4 shadow-1 sm:p-8">
      <p className="mb-3 inline-block rounded-pill bg-surface-sunken px-3 py-1 text-xs font-medium text-text-muted">
        {question.domain}
      </p>
      <ScenarioBlock scenario={question.scenario} />
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="mt-5 max-w-measure text-lg font-semibold sm:text-xl focus:outline-none"
      >
        {question.question}
      </h2>
      <OptionList
        question={question}
        optionOrder={optionOrder}
        selected={selected}
        onSelect={onSelect}
        revealed={revealed}
      />
    </article>
  );
});
