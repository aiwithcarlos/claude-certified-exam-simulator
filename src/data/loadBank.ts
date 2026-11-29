import bank from '../../data/bank-of-questions.json';
import type { Question } from '../types';

/**
 * The bank is the only source of question content. No component may hardcode
 * a question, option or domain name.
 */
export const QUESTION_BANK = bank as Question[];
export const BANK_SIZE = QUESTION_BANK.length;
