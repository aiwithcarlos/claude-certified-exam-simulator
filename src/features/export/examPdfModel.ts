import type { Question } from '../../types';

export const PDF_TITLE = 'Claude Certified Architect – Foundations';
export const PDF_SUBTITLE = 'Practice Exam Questions';

export interface PdfOption {
  letter: string;
  text: string;
}

export interface PdfQuestion {
  number: number;
  id: string;
  domain: string;
  scenario: string;
  question: string;
  options: PdfOption[];
}

export interface PdfAnswer {
  number: number;
  question: string;
  /** More than one for a multiple-response question. */
  correctLetters: string[];
  explanation: string;
}

export interface ExamPdfModel {
  title: string;
  subtitle: string;
  totalQuestions: number;
  generatedAt: string;
  questions: PdfQuestion[];
  answers: PdfAnswer[];
}

/**
 * Pure: turns the bank into everything the PDF renders, so the document
 * component holds layout only and the content is unit-testable.
 *
 * Options are NOT shuffled here. The export is a static study document, and
 * keeping bank order means the printed letters match `correctOptionIds`
 * directly, with no remapping to get wrong.
 */
export function buildExamPdfModel(bank: readonly Question[], generatedAt: Date = new Date()): ExamPdfModel {
  const questions: PdfQuestion[] = bank.map((q, i) => ({
    number: i + 1,
    id: q.id,
    domain: q.domain,
    scenario: q.scenario,
    question: q.question,
    options: q.options.map((o) => ({ letter: o.id, text: o.text })),
  }));

  const answers: PdfAnswer[] = bank.map((q, i) => ({
    number: i + 1,
    question: q.question,
    correctLetters: [...q.correctOptionIds],
    explanation: q.explanation,
  }));

  return {
    title: PDF_TITLE,
    subtitle: PDF_SUBTITLE,
    totalQuestions: bank.length,
    generatedAt: generatedAt.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    questions,
    answers,
  };
}

/** e.g. ccar-f-practice-questions-2026-11-17.pdf */
export function pdfFileName(generatedAt: Date = new Date()): string {
  const iso = `${generatedAt.getFullYear()}-${String(generatedAt.getMonth() + 1).padStart(2, '0')}-${String(
    generatedAt.getDate(),
  ).padStart(2, '0')}`;
  return `ccar-f-practice-questions-${iso}.pdf`;
}
