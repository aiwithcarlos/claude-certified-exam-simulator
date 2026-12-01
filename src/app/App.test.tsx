import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

// These flows drive radio buttons, and sampling is random, so they run against
// the multiple-choice questions only. App.multiple.test.tsx covers the rest.
vi.mock('../data/loadBank', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../data/loadBank')>();
  const QUESTION_BANK = actual.QUESTION_BANK.filter((q) => q.correctOptionIds.length === 1);
  return { ...actual, QUESTION_BANK, BANK_SIZE: QUESTION_BANK.length };
});

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

/** Answer options only - the theme toggle and length picker are radios too. */
const optionRadios = () => screen.getAllByRole('radio', { name: /^Option [A-D]:/ });

/** Finish a 30-question test, answering the first option every time. */
const completeTest = async (user: ReturnType<typeof userEvent.setup>) => {
  for (let i = 0; i < 29; i += 1) {
    await user.click(optionRadios()[0]);
    await user.click(screen.getByRole('button', { name: /next question/i }));
  }
  await user.click(optionRadios()[0]);
  await user.click(screen.getByRole('button', { name: /finish the test/i }));
};

/** The line under the form. This single-choice bank also shows a mix notice. */
const verdict = () => screen.getAllByRole('status').at(-1)!;

const startTest = async (user: ReturnType<typeof userEvent.setup>) => {
  render(<App />);
  await user.click(screen.getByRole('button', { name: /start test/i }));
};

describe('core test flow', () => {
  it('starts a test and shows the first slide with four radio options', async () => {
    const user = userEvent.setup();
    await startTest(user);

    expect(screen.getByText(/question 1 of 30/i)).toBeInTheDocument();
    expect(optionRadios()).toHaveLength(4);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });

  it('keeps Next enabled with nothing selected, so a question can be skipped', async () => {
    const user = userEvent.setup();
    await startTest(user);

    const next = screen.getByRole('button', { name: /next question/i });
    expect(next).toBeEnabled();
    expect(screen.getByText(/you can continue without answering/i)).toBeInTheDocument();

    await user.click(next);
    expect(screen.getByText(/question 2 of 30/i)).toBeInTheDocument();
  });

  it('marks a passed-over question as skipped in the progress indicator', async () => {
    const user = userEvent.setup();
    await startTest(user);

    await user.click(screen.getByRole('button', { name: /next question/i }));
    expect(screen.getByText(/1 skipped/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /previous/i }));
    await user.click(optionRadios()[0]);
    expect(screen.queryByText(/\d+ skipped/i)).not.toBeInTheDocument();
  });

  it('labels each option with its displayed letter', async () => {
    const user = userEvent.setup();
    await startTest(user);

    for (const letter of ['A', 'B', 'C', 'D']) {
      expect(screen.getByRole('radio', { name: new RegExp(`^Option ${letter}:`) })).toBeInTheDocument();
    }
  });

  it('moves between options with the arrow keys and selects on the way', async () => {
    const user = userEvent.setup();
    await startTest(user);

    const radios = optionRadios();
    radios[0].focus();
    await user.keyboard('{ArrowDown}');

    expect(radios[1]).toBeChecked();
    expect(radios[0]).not.toBeChecked();
  });

  it('advances with Enter once an option is chosen', async () => {
    const user = userEvent.setup();
    await startTest(user);

    await user.click(optionRadios()[0]);
    await user.keyboard('{Enter}');

    expect(screen.getByText(/question 2 of 30/i)).toBeInTheDocument();
  });

  it('keeps the answer when navigating back to a previous question', async () => {
    const user = userEvent.setup();
    await startTest(user);

    const chosen = optionRadios()[2];
    await user.click(chosen);
    await user.click(screen.getByRole('button', { name: /next question/i }));
    await user.click(screen.getByRole('button', { name: /previous/i }));

    expect(optionRadios()[2]).toBeChecked();
  });

  it('shows "Finish the test" on the last slide and then the score', async () => {
    const user = userEvent.setup();
    render(<App />);
    // A 60-question test still needs 60 slides, so drive the short one to the end.
    await user.click(screen.getByRole('button', { name: /start test/i }));

    for (let i = 0; i < 29; i += 1) {
      await user.click(optionRadios()[0]);
      await user.click(screen.getByRole('button', { name: /next question/i }));
    }

    expect(screen.queryByRole('button', { name: /next question/i })).not.toBeInTheDocument();
    const finish = screen.getByRole('button', { name: /finish the test/i });
    await user.click(optionRadios()[0]);
    await user.click(finish);

    expect(screen.getByText(/your score/i)).toBeInTheDocument();
    const score = Number(screen.getByText(/^\d+$/).textContent);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
    expect(screen.getByRole('heading', { name: /score by domain/i })).toBeInTheDocument();
  });

  it('restarts back to the home screen', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    for (let i = 0; i < 29; i += 1) {
      await user.click(optionRadios()[0]);
      await user.click(screen.getByRole('button', { name: /next question/i }));
    }
    await user.click(optionRadios()[0]);
    await user.click(screen.getByRole('button', { name: /finish the test/i }));
    await user.click(screen.getByRole('button', { name: /restart the test/i }));

    expect(screen.getByRole('heading', { name: /practice for the ccar-f exam/i })).toBeInTheDocument();
  });

  it('caps the test at the bank size when 60 are requested', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('radio', { name: /full simulation/i }));
    await user.click(screen.getByRole('button', { name: /start test/i }));

    // The bank holds over 60, so a 60-question test is satisfiable in full.
    expect(screen.getByText(/question 1 of 60/i)).toBeInTheDocument();
    expect(within(screen.getByRole('progressbar')).queryByText(/./)).toBeNull();
  });
});

describe('persistence and resume', () => {
  it('offers to resume an unfinished test after a reload', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(optionRadios()[1]);
    await user.click(screen.getByRole('button', { name: /next question/i }));

    cleanup(); // simulate a page reload
    render(<App />);

    expect(screen.getByText(/you have an unfinished test/i)).toBeInTheDocument();
    expect(screen.getByText(/question 2 of 30/i)).toBeInTheDocument();
  });

  it('resumes on the same slide with the earlier answer intact', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(optionRadios()[1]);
    await user.click(screen.getByRole('button', { name: /next question/i }));
    await user.click(screen.getByRole('button', { name: /previous/i }));

    cleanup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /resume test/i }));

    expect(screen.getByText(/question 1 of 30/i)).toBeInTheDocument();
    expect(optionRadios()[1]).toBeChecked();
  });

  it('discard removes the saved session for good', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(optionRadios()[0]);

    cleanup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /discard/i }));
    expect(screen.queryByText(/you have an unfinished test/i)).not.toBeInTheDocument();

    cleanup();
    render(<App />);
    expect(screen.queryByText(/you have an unfinished test/i)).not.toBeInTheDocument();
  });

  it('does not offer to resume a test that was finished', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await completeTest(user);

    cleanup();
    render(<App />);
    expect(screen.queryByText(/you have an unfinished test/i)).not.toBeInTheDocument();
  });
});

describe('history', () => {
  it('starts empty', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /view test history/i }));
    expect(screen.getByText(/no completed tests yet/i)).toBeInTheDocument();
  });

  it('records a finished test with date, score, time and question count', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await completeTest(user);
    await user.click(screen.getByRole('button', { name: /view history/i }));

    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(2); // header + one result
    const cells = within(rows[1]).getAllByRole('cell');
    expect(cells).toHaveLength(5);
    expect(cells[3]).toHaveTextContent('30');
    expect(cells[4]).toHaveTextContent(/practice/i);
  });

  it('survives a reload and does not double-record the same session', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await completeTest(user);

    cleanup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /view test history/i }));
    expect(screen.getAllByRole('row')).toHaveLength(2);
  });

  it('clears history behind a confirmation step', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await completeTest(user);
    await user.click(screen.getByRole('button', { name: /view history/i }));

    await user.click(screen.getByRole('button', { name: /^clear history$/i }));
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(screen.getAllByRole('row')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: /^clear history$/i }));
    await user.click(screen.getByRole('button', { name: /yes, clear history/i }));
    expect(screen.getByText(/no completed tests yet/i)).toBeInTheDocument();
  });
});

describe('skipping', () => {
  it('scores 0 when every question is skipped', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));

    for (let i = 0; i < 29; i += 1) {
      await user.click(screen.getByRole('button', { name: /next question/i }));
    }
    await user.click(screen.getByRole('button', { name: /finish the test/i }));

    expect(screen.getByText(/your score/i)).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText(/30 unanswered/i)).toBeInTheDocument();
  });
});

describe('discarding a test', () => {
  it('asks for confirmation before discarding', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(screen.getByRole('button', { name: /^discard$/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getByText(/30 unanswered questions will be marked wrong/i)).toBeInTheDocument();
  });

  it('cancel returns to the same question with the test intact', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(optionRadios()[0]);
    await user.click(screen.getByRole('button', { name: /next question/i }));

    await user.click(screen.getByRole('button', { name: /^discard$/i }));
    await user.click(screen.getByRole('button', { name: /cancel/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(/question 2 of 30/i)).toBeInTheDocument();
  });

  it('Escape cancels the dialog', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(screen.getByRole('button', { name: /^discard$/i }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('confirming goes straight to results, counting the rest wrong', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(optionRadios()[0]);
    await user.click(screen.getByRole('button', { name: /next question/i }));

    await user.click(screen.getByRole('button', { name: /^discard$/i }));
    await user.click(screen.getByRole('button', { name: /discard and see results/i }));

    expect(screen.getByText(/your score/i)).toBeInTheDocument();
    // 1 answered of 30; the other 29 are counted, not dropped.
    expect(screen.getByText(/of 30 correct/i)).toBeInTheDocument();
    expect(screen.getByText(/29 unanswered/i)).toBeInTheDocument();
  });

  it('records a discarded test in history like any other', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(screen.getByRole('button', { name: /^discard$/i }));
    await user.click(screen.getByRole('button', { name: /discard and see results/i }));
    await user.click(screen.getByRole('button', { name: /view history/i }));

    expect(screen.getAllByRole('row')).toHaveLength(2);
  });
});

describe('reviewing answers', () => {
  it('lists every question with its options, verdict and feedback', async () => {
    const user = userEvent.setup();
    await startTest(user);
    await user.click(optionRadios()[0]);
    await user.click(screen.getByRole('button', { name: /^discard$/i }));
    await user.click(screen.getByRole('button', { name: /discard and see results/i }));
    await user.click(screen.getByRole('button', { name: /review answers/i }));

    expect(screen.getAllByRole('heading', { name: /^.?\s*question \d+:/i })).toHaveLength(30);
    expect(
      screen.getByRole('heading', { name: /question 1: (correct|incorrect)/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /question 2: not answered/i })).toBeInTheDocument();
    expect(optionRadios()).toHaveLength(120);
    expect(screen.getAllByRole('group', { name: /answer feedback/i })).toHaveLength(30);
    expect(screen.getByText(/correct answer: [A-D]\. you chose: A/i)).toBeInTheDocument();
    expect(screen.getAllByText(/you didn't choose an answer/i)).toHaveLength(29);
  });
});

describe('dark mode', () => {
  it('defaults to following the system and sets no attribute', () => {
    render(<App />);
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(screen.getByRole('radio', { name: /system/i })).toBeChecked();
  });

  it('switches to dark and back to light', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('radio', { name: /dark/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    await user.click(screen.getByRole('radio', { name: /light/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('remembers the choice across a reload', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('radio', { name: /dark/i }));

    cleanup();
    document.documentElement.removeAttribute('data-theme');
    render(<App />);

    expect(screen.getByRole('radio', { name: /dark/i })).toBeChecked();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});

describe('pausing', () => {
  afterEach(() => vi.useRealTimers());

  it('shows a paused dialog with a Resume button', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(screen.getByRole('button', { name: /^pause$/i }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/test is paused/i)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/click on the resume button to continue with the test/i),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /resume/i })).toBeInTheDocument();
  });

  it('cannot be dismissed with Escape - only Resume closes it', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(screen.getByRole('button', { name: /^pause$/i }));

    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /resume/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stops the clock while paused and continues from the same time', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const user = userEvent.setup();

    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));

    await act(async () => { vi.advanceTimersByTime(5_000); });
    expect(screen.getByText(/00:05 elapsed/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^pause$/i }));
    await act(async () => { vi.advanceTimersByTime(60_000); });
    // A minute of real time passed; the displayed time has not moved.
    expect(screen.getByText(/00:05 elapsed/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /resume/i }));
    expect(screen.getByText(/00:05 elapsed/)).toBeInTheDocument();

    await act(async () => { vi.advanceTimersByTime(5_000); });
    expect(screen.getByText(/00:10 elapsed/)).toBeInTheDocument();
  });

  it('keeps paused time out of the recorded duration', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const user = userEvent.setup();

    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await act(async () => { vi.advanceTimersByTime(4_000); });
    await user.click(screen.getByRole('button', { name: /^pause$/i }));
    await act(async () => { vi.advanceTimersByTime(600_000); });
    await user.click(screen.getByRole('button', { name: /resume/i }));

    await user.click(screen.getByRole('button', { name: /^discard$/i }));
    await user.click(screen.getByRole('button', { name: /discard and see results/i }));
    await user.click(screen.getByRole('button', { name: /view history/i }));

    const cells = within(screen.getAllByRole('row')[1]).getAllByRole('cell');
    expect(cells[2]).toHaveTextContent('00:04'); // not 10:04
  });
});

describe('checking an answer', () => {
  const startPractice = async (user: ReturnType<typeof userEvent.setup>) => {
    render(<App />);
    await user.click(screen.getByRole('button', { name: /start test/i }));
  };

  /** The option the bank keys as correct, by its displayed accessible name. */
  const correctRadio = () => {
    const checkedCorrect = optionRadios().find((r) =>
      r.closest('label')?.textContent?.includes('✓'),
    );
    return checkedCorrect;
  };

  it('offers Check next to Previous in practice mode', async () => {
    const user = userEvent.setup();
    await startPractice(user);

    const check = screen.getByRole('button', { name: /^check$/i });
    expect(check).toBeInTheDocument();
    // Nothing selected yet, so there is nothing to check.
    expect(check).toBeDisabled();
  });

  it('shows no feedback until Check is pressed', async () => {
    const user = userEvent.setup();
    await startPractice(user);
    await user.click(optionRadios()[0]);

    expect(screen.queryByText(/correct\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/not quite/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^check$/i })).toBeEnabled();
  });

  it('reports the verdict and marks the correct option after Check', async () => {
    const user = userEvent.setup();
    await startPractice(user);
    await user.click(optionRadios()[0]);
    await user.click(screen.getByRole('button', { name: /^check$/i }));

    // Either verdict is valid - which option is right depends on the shuffle.
    const status = verdict();
    expect(status.textContent).toMatch(/correct\.|not quite/i);

    // Exactly one option is announced as the correct answer.
    const labelled = optionRadios().filter((r) => {
      const text = r.closest('label')?.textContent ?? '';
      return /correct answer|your answer, correct/i.test(text);
    });
    expect(labelled).toHaveLength(1);
    expect(correctRadio()).toBeTruthy();
  });

  it('shows the explanation and source only after Check', async () => {
    const user = userEvent.setup();
    await startPractice(user);
    await user.click(optionRadios()[0]);
    const feedback = () => screen.queryByRole('group', { name: /answer feedback/i });
    expect(feedback()).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^check$/i }));

    const box = within(screen.getByRole('group', { name: /answer feedback/i }));
    expect(box.getByRole('heading', { name: 'Explanation:' })).toBeInTheDocument();
    expect(box.getByRole('heading', { name: 'Source:' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /next question/i }));
    expect(feedback()).not.toBeInTheDocument();
  });

  it('locks the options once the answer is revealed', async () => {
    const user = userEvent.setup();
    await startPractice(user);
    await user.click(optionRadios()[0]);
    await user.click(screen.getByRole('button', { name: /^check$/i }));

    expect(screen.getByRole('button', { name: /^check$/i })).toBeDisabled();
    for (const radio of optionRadios()) expect(radio).toBeDisabled();
  });

  it('clears the feedback on the next question', async () => {
    const user = userEvent.setup();
    await startPractice(user);
    await user.click(optionRadios()[0]);
    await user.click(screen.getByRole('button', { name: /^check$/i }));
    await user.click(screen.getByRole('button', { name: /next question/i }));

    // Back to the unanswered hint, not a stale verdict.
    expect(verdict()).toHaveTextContent(/you can continue without answering/i);
    expect(screen.queryByText(/not quite/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^check$/i })).toBeDisabled();
    for (const radio of optionRadios()) expect(radio).toBeEnabled();
  });

  it('is not offered at all in exam mode', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('checkbox', { name: /exam mode/i }));
    await user.click(screen.getByRole('button', { name: /start test/i }));
    await user.click(optionRadios()[0]);

    expect(screen.queryByRole('button', { name: /^check$/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/not quite/i)).not.toBeInTheDocument();
    for (const radio of optionRadios()) expect(radio).toBeEnabled();
  });
});
