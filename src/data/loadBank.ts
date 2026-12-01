import bank from '../../data/bank-of-questions.json';
import type { OptionId, Question } from '../types';

/**
 * One entry of data/bank-of-questions.json. Multiple-choice items key a single
 * `correctOptionId`; multiple-response items key `correctOptionIds`.
 */
export type BankEntry = Omit<Question, 'correctOptionIds'> & {
  responseType?: 'single' | 'multiple';
  correctOptionId?: OptionId;
  correctOptionIds?: OptionId[];
};

export function toQuestion(entry: BankEntry): Question {
  const { responseType, correctOptionId, correctOptionIds, ...rest } = entry;
  void responseType; // The number of keyed options already says which type it is.
  return {
    ...rest,
    correctOptionIds: correctOptionIds ?? (correctOptionId ? [correctOptionId] : []),
  };
}

/**
 * The bank is the only source of question content. No component may hardcode
 * a question, option or domain name.
 */
export const QUESTION_BANK: Question[] = (bank as BankEntry[]).map(toQuestion);
export const BANK_SIZE = QUESTION_BANK.length;
