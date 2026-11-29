import type { AnswerMap, DomainScore, Question, ScoreResult } from '../../types';

/**
 * correct / total x 100, rounded to the nearest integer.
 * An empty test scores 0 rather than dividing by zero.
 */
export function toPercent(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

export function isCorrect(question: Question, answers: AnswerMap): boolean {
  return answers[question.id] === question.correctOptionId;
}

/**
 * Pure. Takes the questions that were asked and an id-keyed answer map and
 * returns the whole result, including the per-domain breakdown.
 *
 * Deliberately knows nothing about slide order, option shuffling or React:
 * `answers` holds BANK letters, which is what `correctOptionId` is in.
 * Unanswered questions count as incorrect.
 */
export function scoreTest(questions: readonly Question[], answers: AnswerMap): ScoreResult {
  let correct = 0;
  let unanswered = 0;
  const domains = new Map<string, { correct: number; total: number }>();

  for (const q of questions) {
    const given = answers[q.id];
    const hit = given === q.correctOptionId;
    if (given === undefined) unanswered += 1;
    if (hit) correct += 1;

    const bucket = domains.get(q.domain) ?? { correct: 0, total: 0 };
    bucket.total += 1;
    if (hit) bucket.correct += 1;
    domains.set(q.domain, bucket);
  }

  const total = questions.length;
  const byDomain: DomainScore[] = [...domains.entries()]
    .map(([domain, { correct: c, total: t }]) => ({
      domain,
      correct: c,
      total: t,
      percent: toPercent(c, t),
    }))
    // Weakest first: the result screen exists to tell the learner what to study.
    .sort((a, b) => a.percent - b.percent || a.domain.localeCompare(b.domain));

  return {
    score: toPercent(correct, total),
    correct,
    incorrect: total - correct,
    unanswered,
    total,
    byDomain,
  };
}
