import type { OptionId, Question, SessionItem } from '../../types';
import { OPTION_IDS } from '../../types';
import { isMultipleResponse } from '../../lib/answers';
import { shuffle, type Rng } from '../../lib/shuffle';

/** The share of every test that is multiple-response; the rest is multiple-choice. */
export const MULTIPLE_RESPONSE_SHARE = 0.3;

export const multipleResponseTarget = (testLength: number): number =>
  Math.round(testLength * MULTIPLE_RESPONSE_SHARE);

/**
 * Largest-remainder allocation of `total` seats in proportion to `weights`,
 * never giving a group more than its cap. Seats a full group cannot take go to
 * the others; the result falls short only when every group is full.
 */
function apportion(weights: number[], caps: number[], total: number): number[] {
  const sum = weights.reduce((n, w) => n + w, 0);
  const exact = weights.map((w) => (sum > 0 ? (w / sum) * total : 0));
  const seats = exact.map((e, i) => Math.min(Math.floor(e), caps[i]));
  const byRemainder = exact.map((_, i) => i).sort((a, b) => (exact[b] % 1) - (exact[a] % 1));

  let left = total - seats.reduce((n, s) => n + s, 0);
  while (left > 0 && seats.some((s, i) => s < caps[i])) {
    for (const i of byRemainder) {
      if (left > 0 && seats[i] < caps[i]) {
        seats[i] += 1;
        left -= 1;
      }
    }
  }
  return seats;
}

/**
 * Picks min(requested, bank.length) questions, 30% of them multiple-response,
 * stratified by domain so a short test still covers every domain roughly in
 * proportion. Domain quotas are set first, then the multiple-response seats are
 * spread across those quotas. If either type runs short, the other fills in so
 * the test keeps its length.
 */
export function sampleQuestions(
  bank: readonly Question[],
  requested: number,
  rng: Rng = Math.random,
): Question[] {
  const target = Math.max(0, Math.min(requested, bank.length));
  if (target === 0) return [];
  if (target === bank.length) return shuffle(bank, rng);

  const byDomain = new Map<string, Question[]>();
  for (const q of bank) {
    const list = byDomain.get(q.domain) ?? [];
    list.push(q);
    byDomain.set(q.domain, list);
  }

  // Shuffled so that equal remainders do not always favour the same domain.
  const domains = shuffle([...byDomain.values()], rng).map((list) => {
    const pool = shuffle(list, rng);
    return {
      multiple: pool.filter(isMultipleResponse),
      single: pool.filter((q) => !isMultipleResponse(q)),
    };
  });
  const sizes = domains.map((d) => d.multiple.length + d.single.length);
  const quotas = apportion(sizes, sizes, target);

  const available = (type: 'multiple' | 'single') => domains.reduce((n, d) => n + d[type].length, 0);
  // The bank-wide count of each type, adjusted only if one of them runs short.
  const multipleTotal = Math.max(
    Math.min(multipleResponseTarget(target), available('multiple')),
    target - available('single'),
  );
  const multipleSeats = apportion(
    quotas,
    domains.map((d, i) => Math.min(d.multiple.length, quotas[i])),
    multipleTotal,
  );

  const picked = domains.flatMap((d, i) => d.multiple.slice(0, multipleSeats[i]));
  // Singles fill what is left of each quota, topping up elsewhere if a domain runs dry.
  const singleSeats = apportion(
    quotas.map((quota, i) => quota - multipleSeats[i]),
    domains.map((d) => d.single.length),
    target - multipleTotal,
  );
  picked.push(...domains.flatMap((d, i) => d.single.slice(0, singleSeats[i])));

  return shuffle(picked, rng);
}

/** Builds the slides. `optionOrder[i]` is the bank option shown in display slot i. */
export function buildItems(questions: readonly Question[], rng: Rng = Math.random): SessionItem[] {
  return questions.map((q) => ({
    questionId: q.id,
    optionOrder: shuffle(q.options.map((o) => o.id), rng) as OptionId[],
  }));
}

export { OPTION_IDS };
