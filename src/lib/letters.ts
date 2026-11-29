import type { OptionId, Question, QuestionOption } from '../types';
import { OPTION_IDS } from '../types';

/**
 * The single conversion boundary between stored data and the screen.
 *
 * Everything persisted - answers, correctOptionId, scores, history - stays in
 * BANK letters. Only rendering converts. See docs/specs.md, "Decided: shuffled
 * options vs. letter-based explanations".
 */
export function bankToDisplay(optionOrder: readonly OptionId[]): Record<OptionId, OptionId> {
  const map = {} as Record<OptionId, OptionId>;
  optionOrder.forEach((bankLetter, slot) => {
    map[bankLetter] = OPTION_IDS[slot];
  });
  return map;
}

/** Options in display order, each relabelled with the letter the user sees. */
export function displayOptions(
  question: Question,
  optionOrder: readonly OptionId[],
): Array<QuestionOption & { bankId: OptionId }> {
  const source = new Map(question.options.map((o) => [o.id, o]));
  return optionOrder.map((bankId, slot) => ({
    id: OPTION_IDS[slot],
    bankId,
    text: source.get(bankId)?.text ?? '',
  }));
}

/**
 * Rewrites the A-D references in an explanation to the letters the user saw.
 *
 * Safe because every bare A-D in a bank explanation is an option reference -
 * validate_questions.py rejects any that is not.
 */
export function remapExplanation(explanation: string, optionOrder: readonly OptionId[]): string {
  const map = bankToDisplay(optionOrder);
  return explanation.replace(/\b[A-D]\b/g, (letter) => map[letter as OptionId] ?? letter);
}
