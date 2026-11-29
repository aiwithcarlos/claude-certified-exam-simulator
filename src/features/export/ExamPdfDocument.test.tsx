// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToBuffer } from '@react-pdf/renderer';
import { ExamPdfDocument } from './ExamPdfDocument';
import { buildExamPdfModel } from './examPdfModel';
import { QUESTION_BANK } from '../../data/loadBank';

describe('ExamPdfDocument', () => {
  it('renders a real PDF from the whole bank', async () => {
    const model = buildExamPdfModel(QUESTION_BANK, new Date('2026-11-17T10:00:00'));
    const buffer = await renderToBuffer(<ExamPdfDocument model={model} />);

    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(20_000);
  }, 60_000);

  it('renders without throwing when a question has no scenario', async () => {
    const model = buildExamPdfModel(
      [{ ...QUESTION_BANK[0], scenario: '' }],
      new Date('2026-11-17T10:00:00'),
    );
    const buffer = await renderToBuffer(<ExamPdfDocument model={model} />);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30_000);
});
