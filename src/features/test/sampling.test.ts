import { describe, expect, it } from 'vitest';
import { buildItems, sampleQuestions } from './sampling';
import { bankToDisplay, remapExplanation } from '../../lib/letters';
import { isMultipleResponse } from '../../lib/answers';
import { OPTION_IDS, type OptionId, type Question } from '../../types';
import { QUESTION_BANK } from '../../data/loadBank';

/** Deterministic LCG so these assertions do not flake. */
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);

describe('sampleQuestions', () => {
  it('caps at the bank size when more are requested than exist', () => {
    expect(sampleQuestions(QUESTION_BANK, 500, seeded(1))).toHaveLength(QUESTION_BANK.length);
  });

  it('returns the requested count when the bank is large enough', () => {
    expect(sampleQuestions(QUESTION_BANK, 30, seeded(2))).toHaveLength(30);
  });

  it('never repeats a question', () => {
    const picked = sampleQuestions(QUESTION_BANK, 60, seeded(3));
    expect(new Set(picked.map((q) => q.id)).size).toBe(60);
  });

  it('covers every domain in a 30-question test', () => {
    const domains = new Set(QUESTION_BANK.map((q) => q.domain));
    const picked = sampleQuestions(QUESTION_BANK, 30, seeded(4));
    expect(new Set(picked.map((q) => q.domain)).size).toBe(domains.size);
  });
});

describe('question type mix', () => {
  const multipleIn = (qs: Question[]) => qs.filter(isMultipleResponse).length;

  it.each([
    [30, 9],
    [60, 18],
  ])('makes a %i-question test 30%% multiple-response', (length, multiple) => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const picked = sampleQuestions(QUESTION_BANK, length, seeded(seed));
      expect(picked).toHaveLength(length);
      expect(multipleIn(picked)).toBe(multiple);
      expect(new Set(picked.map((q) => q.id)).size).toBe(length);
    }
  });

  it('keeps each domain within one question of its share of the bank', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const picked = sampleQuestions(QUESTION_BANK, 60, seeded(seed));
      for (const domain of new Set(QUESTION_BANK.map((q) => q.domain))) {
        const share =
          (QUESTION_BANK.filter((q) => q.domain === domain).length / QUESTION_BANK.length) * 60;
        const got = picked.filter((q) => q.domain === domain).length;
        expect(Math.abs(got - share)).toBeLessThan(1);
      }
    }
  });

  it('fills with the other type when one runs short, keeping the length', () => {
    const singles = QUESTION_BANK.filter((q) => !isMultipleResponse(q));
    const multiples = QUESTION_BANK.filter(isMultipleResponse);

    const fewMultiple = sampleQuestions([...singles, ...multiples.slice(0, 2)], 30, seeded(7));
    expect(fewMultiple).toHaveLength(30);
    expect(multipleIn(fewMultiple)).toBe(2);

    const fewSingle = sampleQuestions([...singles.slice(0, 5), ...multiples], 20, seeded(8));
    expect(fewSingle).toHaveLength(20);
    expect(multipleIn(fewSingle)).toBe(15);
  });
});

describe('option shuffling and letter remapping', () => {
  it('shuffles every option exactly once', () => {
    buildItems(QUESTION_BANK, seeded(5)).forEach((item, i) => {
      expect([...item.optionOrder].sort()).toEqual(QUESTION_BANK[i].options.map((o) => o.id));
    });
  });

  it('round-trips every explanation in the bank without loss', () => {
    const items = buildItems(QUESTION_BANK, seeded(6));
    QUESTION_BANK.forEach((q, i) => {
      const order = items[i].optionOrder;
      const shown = remapExplanation(q.explanation, order);
      // Applying the inverse map must reproduce the original prose byte for byte.
      const forward = bankToDisplay(order);
      const inverse = [] as OptionId[];
      for (const bankLetter of OPTION_IDS.slice(0, order.length)) {
        inverse[OPTION_IDS.indexOf(bankLetter)] = forward[bankLetter];
      }
      expect(remapExplanation(shown, inverse)).toBe(q.explanation);
    });
  });
});
