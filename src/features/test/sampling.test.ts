import { describe, expect, it } from 'vitest';
import { buildItems, sampleQuestions } from './sampling';
import { bankToDisplay, remapExplanation } from '../../lib/letters';
import { OPTION_IDS, type OptionId } from '../../types';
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

describe('option shuffling and letter remapping', () => {
  it('shuffles every option exactly once', () => {
    for (const item of buildItems(QUESTION_BANK.slice(0, 20), seeded(5))) {
      expect([...item.optionOrder].sort()).toEqual(['A', 'B', 'C', 'D']);
    }
  });

  it('round-trips every explanation in the bank without loss', () => {
    const items = buildItems(QUESTION_BANK, seeded(6));
    QUESTION_BANK.forEach((q, i) => {
      const order = items[i].optionOrder;
      const shown = remapExplanation(q.explanation, order);
      // Applying the inverse map must reproduce the original prose byte for byte.
      const forward = bankToDisplay(order);
      const inverse = [] as OptionId[];
      for (const bankLetter of OPTION_IDS) {
        inverse[OPTION_IDS.indexOf(bankLetter)] = forward[bankLetter];
      }
      expect(remapExplanation(shown, inverse)).toBe(q.explanation);
    });
  });
});
