import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

// One question, so what is on screen is known despite the random sampling.
vi.mock('../data/loadBank', () => ({
  BANK_SIZE: 1,
  QUESTION_BANK: [
    {
      id: 'multi-1',
      domain: 'Domain',
      difficulty: 'medium',
      scenario: 'A scenario.',
      question: 'Which two? (Choose TWO.)',
      options: ['A', 'B', 'C', 'D', 'E'].map((id) => ({ id, text: `text-${id}` })),
      correctOptionIds: ['B', 'D'],
      explanation: 'B and D are correct.',
      sourceHint: 'Docs',
      needsHumanVerification: false,
    },
  ],
}));

beforeEach(() => localStorage.clear());

/** By text, because the displayed letter depends on the shuffle. */
const box = (bankId: string) =>
  screen.getByRole('checkbox', { name: new RegExp(`text-${bankId}$`) });
/** The line under the form. A one-question bank also shows a notice with that role. */
const verdict = () => screen.getAllByRole('status').at(-1);
const check = () => screen.getByRole('button', { name: /^check$/i });

const start = async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: /start test/i }));
  return user;
};

const finish = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: /finish the test/i }));

describe('multiple-response questions', () => {
  it('offers five checkboxes and says how many to select', async () => {
    await start();

    expect(screen.getAllByRole('checkbox', { name: /^Option [A-E]:/ })).toHaveLength(5);
    expect(screen.queryByRole('radio', { name: /^Option/ })).not.toBeInTheDocument();
    expect(verdict()).toHaveTextContent(/select 2 answers/i);
  });

  it('caps the selection and enables Check only when it is complete', async () => {
    const user = await start();

    await user.click(box('A'));
    expect(check()).toBeDisabled();
    expect(verdict()).toHaveTextContent(/1 of 2 selected/i);
    expect(screen.getByText(/0 answered/i)).toBeInTheDocument();

    await user.click(box('B'));
    expect(check()).toBeEnabled();
    expect(screen.getByText(/1 answered/i)).toBeInTheDocument();
    expect(box('C')).toBeDisabled();

    await user.click(box('A'));
    expect(box('A')).not.toBeChecked();
    expect(box('C')).toBeEnabled();
    expect(check()).toBeDisabled();
  });

  it('marks both correct options and the wrong pick after Check', async () => {
    const user = await start();
    await user.click(box('B'));
    await user.click(box('A'));
    await user.click(check());

    expect(verdict()).toHaveTextContent(/correct answers are marked in green/i);
    expect(box('B').closest('label')).toHaveTextContent(/your answer, correct/i);
    expect(box('D').closest('label')).toHaveTextContent(/correct answer/i);
    expect(box('A').closest('label')).toHaveTextContent(/your answer, incorrect/i);
    expect(screen.getByRole('group', { name: /answer feedback/i })).toBeInTheDocument();
  });

  it('gives no credit for a partly right answer', async () => {
    const user = await start();
    await user.click(box('B'));
    await finish(user);

    expect(screen.getByText(/0 of 1 correct/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /review answers/i }));
    expect(screen.getByRole('heading', { name: /question 1: incorrect/i })).toBeInTheDocument();
    expect(screen.getByText(/correct answers: [A-E], [A-E]\. you chose: [A-E]$/i)).toBeInTheDocument();
  });

  it('scores the exact set as correct, in any order of selection', async () => {
    const user = await start();
    await user.click(box('D'));
    await user.click(box('B'));
    await finish(user);

    expect(screen.getByText(/1 of 1 correct/i)).toBeInTheDocument();
  });

  it('restores a selection after a reload', async () => {
    const user = await start();
    await user.click(box('C'));
    await user.click(box('E'));

    cleanup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /resume test/i }));

    expect(box('C')).toBeChecked();
    expect(box('E')).toBeChecked();
  });
});
