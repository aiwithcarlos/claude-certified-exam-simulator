import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HomeScreen } from './HomeScreen';

const baseProps = {
  bankSize: 109,
  onStart: vi.fn(),
  resumable: null,
  onResume: vi.fn(),
  onDiscardResume: vi.fn(),
  historyCount: 0,
  onViewHistory: vi.fn(),
};

describe('Export to PDF', () => {
  it('offers the export and names how many questions it covers', () => {
    render(<HomeScreen {...baseProps} onExportPdf={vi.fn().mockResolvedValue(undefined)} />);

    expect(screen.getByRole('button', { name: /export to pdf/i })).toBeEnabled();
    expect(screen.getByText(/export all 109 questions/i)).toBeInTheDocument();
  });

  it('runs the export and reports progress while it works', async () => {
    const user = userEvent.setup();
    let release: () => void = () => {};
    const onExportPdf = vi.fn(() => new Promise<void>((resolve) => { release = resolve; }));
    render(<HomeScreen {...baseProps} onExportPdf={onExportPdf} />);

    await user.click(screen.getByRole('button', { name: /export to pdf/i }));

    const button = screen.getByRole('button', { name: /preparing pdf/i });
    expect(button).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/building the document/i);

    release();
    await waitFor(() => expect(screen.getByRole('button', { name: /export to pdf/i })).toBeEnabled());
    expect(onExportPdf).toHaveBeenCalledTimes(1);
  });

  it('surfaces a failure instead of leaving the button stuck', async () => {
    const user = userEvent.setup();
    const onExportPdf = vi.fn().mockRejectedValue(new Error('out of memory'));
    render(<HomeScreen {...baseProps} onExportPdf={onExportPdf} />);

    await user.click(screen.getByRole('button', { name: /export to pdf/i }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/could not be generated/i));
    expect(screen.getByRole('button', { name: /export to pdf/i })).toBeEnabled();
  });
});
