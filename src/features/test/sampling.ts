import type { OptionId, Question, SessionItem } from '../../types';
import { OPTION_IDS } from '../../types';
import { shuffle, type Rng } from '../../lib/shuffle';

/**
 * Picks min(requested, bank.length) questions, stratified by domain so a short
 * test still covers every domain roughly in proportion. Largest-remainder
 * allocation, then a shuffled top-up if rounding leaves a gap.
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

  const quotas = [...byDomain.entries()].map(([domain, list]) => {
    const exact = (list.length / bank.length) * target;
    return { domain, pool: shuffle(list, rng), take: Math.floor(exact), remainder: exact % 1 };
  });

  let allocated = quotas.reduce((n, q) => n + q.take, 0);
  for (const q of [...quotas].sort((a, b) => b.remainder - a.remainder)) {
    if (allocated >= target) break;
    if (q.take < q.pool.length) {
      q.take += 1;
      allocated += 1;
    }
  }

  const picked = quotas.flatMap((q) => q.pool.slice(0, q.take));
  // Rounding can still leave a gap when a domain runs dry; backfill at random.
  if (picked.length < target) {
    const taken = new Set(picked.map((q) => q.id));
    picked.push(...shuffle(bank.filter((q) => !taken.has(q.id)), rng).slice(0, target - picked.length));
  }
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
