import { useState } from 'react';
import { DomainBreakdown } from '../components/DomainBreakdown';
import { ReviewItem } from '../components/ReviewItem';
import { Button } from '../components/ui/Button';
import { formatDuration } from '../lib/time';
import type { Question, ScoreResult, SessionItem, AnswerMap } from '../types';

interface Props {
  result: ScoreResult;
  questions: Question[];
  items: SessionItem[];
  answers: AnswerMap;
  elapsedMs: number;
  onRestart: () => void;
  onViewHistory: () => void;
}

export function ResultsScreen({
  result,
  questions,
  items,
  answers,
  elapsedMs,
  onRestart,
  onViewHistory,
}: Props) {
  const [showReview, setShowReview] = useState(false);

  return (
    <section className="mx-auto max-w-3xl">
      <div className="rounded-lg border border-border bg-surface p-6 text-center shadow-1 sm:p-8">
        <h1 className="text-sm font-semibold uppercase tracking-wide text-text-muted">Your score</h1>
        <p className="mt-2 text-3xl font-bold tabular sm:text-5xl">{result.score}</p>
        <p className="mt-1 text-text-muted">
          {result.correct} of {result.total} correct · {formatDuration(elapsedMs)}
          {result.unanswered > 0 && ` · ${result.unanswered} unanswered`}
        </p>

        <DomainBreakdown byDomain={result.byDomain} />

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button onClick={onRestart}>Restart the test</Button>
          <Button variant="secondary" onClick={() => setShowReview((v) => !v)} aria-expanded={showReview}>
            {showReview ? 'Hide answers' : 'Review answers'}
          </Button>
          <Button variant="secondary" onClick={onViewHistory}>
            View history
          </Button>
        </div>
      </div>

      {showReview && (
        <ul className="mt-6 flex flex-col gap-4">
          {questions.map((question, i) => (
            <ReviewItem
              key={question.id}
              number={i + 1}
              question={question}
              optionOrder={items[i].optionOrder}
              given={answers[question.id] ?? []}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
