import type { OptionId, Question } from '../types';

export const isMultipleResponse = (question: Question): boolean =>
  question.correctOptionIds.length > 1;

/** True once as many options are selected as the question asks for. */
export const isComplete = (question: Question, selected: readonly OptionId[] = []): boolean =>
  selected.length === question.correctOptionIds.length;

/**
 * All or nothing: every keyed option and no other. A partly right
 * multiple-response answer earns no credit.
 */
export const isExactMatch = (question: Question, selected: readonly OptionId[] = []): boolean =>
  isComplete(question, selected) &&
  question.correctOptionIds.every((id) => selected.includes(id));

/**
 * The selection after the learner picks an option. A single-answer question
 * replaces it; a multiple-response one toggles, never exceeding the number asked.
 */
export function nextSelection(
  question: Question,
  selected: readonly OptionId[],
  optionId: OptionId,
): OptionId[] {
  if (!isMultipleResponse(question)) return [optionId];
  if (selected.includes(optionId)) return selected.filter((id) => id !== optionId);
  if (isComplete(question, selected)) return [...selected];
  return [...selected, optionId].sort();
}
