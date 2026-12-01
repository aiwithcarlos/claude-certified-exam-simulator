import { remapExplanation } from '../lib/letters';
import { linkify } from '../lib/linkify';
import type { OptionId, Question } from '../types';

interface Props {
  question: Question;
  optionOrder: OptionId[];
}

/** Shown after Check and in the results review. Styled like a selected option: blue border, left bar and tint. */
export function AnswerFeedback({ question, optionOrder }: Props) {
  return (
    <div
      role="group"
      aria-label="Answer feedback"
      className="mt-3 rounded-md border border-l-[3px] border-accent bg-tint-selected p-4 text-sm"
    >
      <h3 className="font-semibold">Explanation:</h3>
      {/* Letters are remapped to the order this learner is looking at. */}
      <p className="mt-1 max-w-measure">{remapExplanation(question.explanation, optionOrder)}</p>

      {question.sourceHint && (
        <>
          <h3 className="mt-5 font-semibold">Source:</h3>
          <p className="mt-1 max-w-measure break-words">
            {linkify(question.sourceHint).map((segment, i) =>
              segment.href ? (
                <a
                  key={i}
                  href={segment.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-accent underline hover:text-accent-hover"
                >
                  {segment.text}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                segment.text
              ),
            )}
          </p>
        </>
      )}
    </div>
  );
}
