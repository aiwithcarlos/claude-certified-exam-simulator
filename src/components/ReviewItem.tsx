import { isExactMatch, isMultipleResponse } from '../lib/answers';
import { displayLetters } from '../lib/letters';
import type { OptionId, Question } from '../types';
import { AnswerFeedback } from './AnswerFeedback';
import { OptionList } from './OptionList';
import { ScenarioBlock } from './ScenarioBlock';

interface Props {
  number: number;
  question: Question;
  optionOrder: OptionId[];
  /** The BANK letters the learner chose; empty if skipped. */
  given: readonly OptionId[];
}

/** One finished question, marked up the same way Check reveals it. */
export function ReviewItem({ number, question, optionOrder, given }: Props) {
  const correct = isExactMatch(question, given);
  const answered = given.length > 0;
  const letters = (ids: readonly OptionId[]) => displayLetters(ids, optionOrder).join(', ');
  const tone = correct ? 'text-correct' : 'text-incorrect';

  return (
    <li className="rounded-lg border border-border bg-surface p-4 shadow-1 sm:p-8">
      <h2 className={`flex items-center gap-2 font-semibold ${tone}`}>
        <span aria-hidden="true">{correct ? '✓' : '✗'}</span>
        Question {number}: {correct ? 'Correct' : answered ? 'Incorrect' : 'Not answered'}
      </h2>
      <p className="mb-3 mt-2 text-sm text-text-muted">Domain: {question.domain}</p>
      <ScenarioBlock scenario={question.scenario} />
      <p className="mt-5 max-w-measure text-lg font-semibold">{question.question}</p>
      <OptionList
        question={question}
        optionOrder={optionOrder}
        selected={given}
        onSelect={() => {}}
        revealed
      />
      <p className="mt-5 text-sm font-semibold">
        Correct {isMultipleResponse(question) ? 'answers' : 'answer'}:{' '}
        {letters(question.correctOptionIds)}.{' '}
        {answered ? `You chose: ${letters(given)}` : "You didn't choose an answer."}
      </p>
      <AnswerFeedback question={question} optionOrder={optionOrder} />
    </li>
  );
}
