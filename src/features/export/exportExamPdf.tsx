import type { Question } from '../../types';
import { buildExamPdfModel, pdfFileName } from './examPdfModel';

/**
 * Builds the PDF and hands the browser a download.
 *
 * The renderer is imported dynamically: it is by far the largest dependency in
 * the app, and nobody should pay for it on first paint just to take a test.
 */
export async function exportExamPdf(bank: readonly Question[], now: Date = new Date()): Promise<void> {
  const [{ pdf }, { ExamPdfDocument }] = await Promise.all([
    import('@react-pdf/renderer'),
    import('./ExamPdfDocument'),
  ]);

  const model = buildExamPdfModel(bank, now);
  const blob = await pdf(<ExamPdfDocument model={model} />).toBlob();
  const url = URL.createObjectURL(blob);

  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = pdfFileName(now);
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // Revoking immediately can cancel the download in some browsers.
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}
