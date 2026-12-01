import { describe, expect, it } from 'vitest';
import { PDF_SUBTITLE, PDF_TITLE, buildExamPdfModel, pdfFileName } from './examPdfModel';
import { QUESTION_BANK } from '../../data/loadBank';

const at = new Date('2026-11-17T10:00:00');

describe('buildExamPdfModel', () => {
  const model = buildExamPdfModel(QUESTION_BANK, at);

  it('carries the exam title and the practice subtitle', () => {
    expect(model.title).toBe('Claude Certified Architect – Foundations');
    expect(model.subtitle).toBe('Practice Exam Questions');
    expect(PDF_TITLE).toBe(model.title);
    expect(PDF_SUBTITLE).toBe(model.subtitle);
  });

  it('states the total number of questions and includes every one of them', () => {
    expect(model.totalQuestions).toBe(QUESTION_BANK.length);
    expect(model.questions).toHaveLength(QUESTION_BANK.length);
    expect(model.answers).toHaveLength(QUESTION_BANK.length);
  });

  it('numbers questions from 1, with answers on the same numbering', () => {
    expect(model.questions[0].number).toBe(1);
    expect(model.questions.at(-1)?.number).toBe(QUESTION_BANK.length);
    expect(model.answers.map((a) => a.number)).toEqual(model.questions.map((q) => q.number));
  });

  it('letters every option in bank order, A to D or A to E', () => {
    for (const [i, q] of model.questions.entries()) {
      expect(q.options.map((o) => o.letter)).toEqual(QUESTION_BANK[i].options.map((o) => o.id));
      expect(q.options.every((o) => o.text.length > 0)).toBe(true);
    }
  });

  it('keeps bank order, so the printed letters match correctOptionIds', () => {
    QUESTION_BANK.forEach((source, i) => {
      expect(model.questions[i].options.map((o) => o.text)).toEqual(source.options.map((o) => o.text));
      expect(model.answers[i].correctLetters).toEqual(source.correctOptionIds);
    });
  });

  it('carries the question text and explanation into the answer key', () => {
    expect(model.answers[0].question).toBe(QUESTION_BANK[0].question);
    expect(model.answers[0].explanation).toBe(QUESTION_BANK[0].explanation);
    expect(model.answers.every((a) => a.explanation.length > 0)).toBe(true);
  });

  it('handles an empty bank without throwing', () => {
    const empty = buildExamPdfModel([], at);
    expect(empty.totalQuestions).toBe(0);
    expect(empty.questions).toEqual([]);
  });
});

describe('pdfFileName', () => {
  it('is dated and stable', () => {
    expect(pdfFileName(at)).toBe('ccar-f-practice-questions-2026-11-17.pdf');
  });

  it('zero-pads single-digit months and days', () => {
    expect(pdfFileName(new Date('2026-01-05T10:00:00'))).toBe('ccar-f-practice-questions-2026-01-05.pdf');
  });
});
