import { describe, expect, it } from 'vitest';
import { scoreTest, toPercent } from './scoring';
import type { AnswerMap, OptionId, Question } from '../../types';

const q = (id: string, domain: string, correctOptionId: OptionId = 'A'): Question => ({
  id,
  domain,
  difficulty: 'medium',
  scenario: 'A scenario.',
  question: 'Question?',
  options: [
    { id: 'A', text: 'a' },
    { id: 'B', text: 'b' },
    { id: 'C', text: 'c' },
    { id: 'D', text: 'd' },
  ],
  correctOptionIds: [correctOptionId],
  explanation: 'A is correct. B no. C no. D no.',
  sourceHint: '',
  needsHumanVerification: false,
});

const answerAll = (qs: Question[], pick: (q: Question) => OptionId | undefined): AnswerMap =>
  Object.fromEntries(
    qs.flatMap((x) => {
      const letter = pick(x);
      return letter === undefined ? [] : [[x.id, [letter]]];
    }),
  );

describe('toPercent', () => {
  it('matches the brief: 24 of 30 is 80', () => {
    expect(toPercent(24, 30)).toBe(80);
  });

  it('matches the brief: 1 of 3 rounds to 33', () => {
    expect(toPercent(1, 3)).toBe(33);
  });

  it('rounds 2 of 3 up to 67', () => {
    expect(toPercent(2, 3)).toBe(67);
  });

  it('rounds half away from zero: 1 of 8 is 13', () => {
    expect(toPercent(1, 8)).toBe(13);
  });

  it('returns 0 for an empty test instead of NaN', () => {
    expect(toPercent(0, 0)).toBe(0);
  });
});

describe('multiple-response scoring', () => {
  const multi: Question = { ...q('m1', 'D1'), correctOptionIds: ['B', 'D'] };
  const score = (picked: OptionId[]) => scoreTest([multi], { m1: picked }).correct;

  it('awards the point for exactly the keyed set, whatever its order', () => {
    expect(score(['B', 'D'])).toBe(1);
    expect(score(['D', 'B'])).toBe(1);
  });

  it('gives no partial credit', () => {
    expect(score(['B'])).toBe(0);
    expect(score(['A', 'B'])).toBe(0);
    expect(score(['A', 'B', 'D'])).toBe(0);
  });

  it('counts a partial answer as wrong but not as unanswered', () => {
    expect(scoreTest([multi], { m1: ['B'] }).unanswered).toBe(0);
  });
});

describe('scoreTest', () => {
  const qs = [q('q1', 'D1'), q('q2', 'D1'), q('q3', 'D2')];

  it('scores 0 when every answer is wrong', () => {
    const result = scoreTest(qs, answerAll(qs, () => 'B'));
    expect(result.score).toBe(0);
    expect(result.correct).toBe(0);
    expect(result.incorrect).toBe(3);
    expect(result.unanswered).toBe(0);
  });

  it('scores 100 when every answer is right', () => {
    const result = scoreTest(qs, answerAll(qs, (x) => x.correctOptionIds[0]));
    expect(result.score).toBe(100);
    expect(result.correct).toBe(3);
    expect(result.incorrect).toBe(0);
  });

  it('rounds a partial score: 1 of 3 is 33', () => {
    const result = scoreTest(qs, { q1: ['A'], q2: ['B'], q3: ['C'] });
    expect(result.score).toBe(33);
    expect(result.correct).toBe(1);
  });

  it('counts an unanswered question as incorrect, not as absent', () => {
    const result = scoreTest(qs, { q1: ['A'] });
    expect(result.correct).toBe(1);
    expect(result.incorrect).toBe(2);
    expect(result.unanswered).toBe(2);
    expect(result.total).toBe(3);
    expect(result.score).toBe(33);
  });

  it('does not depend on question order', () => {
    const answers: AnswerMap = { q1: ['A'], q2: ['B'], q3: ['A'] };
    const forwards = scoreTest(qs, answers);
    const backwards = scoreTest([...qs].reverse(), answers);
    expect(backwards.score).toBe(forwards.score);
    expect(backwards.correct).toBe(forwards.correct);
  });

  it('breaks the score down per domain, weakest first', () => {
    const result = scoreTest(qs, { q1: ['A'], q2: ['A'], q3: ['B'] });
    expect(result.byDomain).toEqual([
      { domain: 'D2', correct: 0, total: 1, percent: 0 },
      { domain: 'D1', correct: 2, total: 2, percent: 100 },
    ]);
  });

  it('handles an empty test', () => {
    expect(scoreTest([], {})).toEqual({
      score: 0, correct: 0, incorrect: 0, unanswered: 0, total: 0, byDomain: [],
    });
  });
});
