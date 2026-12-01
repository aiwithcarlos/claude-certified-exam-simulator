import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Question } from '../types';
import { AnswerFeedback } from './AnswerFeedback';

const question: Question = {
  id: 'q-1',
  domain: 'Domain',
  difficulty: 'easy',
  scenario: '',
  question: 'Which one?',
  options: [
    { id: 'A', text: 'one' },
    { id: 'B', text: 'two' },
    { id: 'C', text: 'three' },
    { id: 'D', text: 'four' },
  ],
  correctOptionIds: ['B'],
  explanation: 'B is right.',
  sourceHint: 'Docs: hooks \u2014 https://code.claude.com/docs/en/hooks#top',
  needsHumanVerification: false,
};

describe('AnswerFeedback', () => {
  it('uses the displayed letters in the explanation', () => {
    render(<AnswerFeedback question={question} optionOrder={['B', 'A', 'C', 'D']} />);
    expect(screen.getByText('A is right.')).toBeInTheDocument();
  });

  it('links the source address, opening in a new tab', () => {
    render(<AnswerFeedback question={question} optionOrder={['A', 'B', 'C', 'D']} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://code.claude.com/docs/en/hooks#top');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders a source without an address as plain text', () => {
    render(
      <AnswerFeedback
        question={{ ...question, sourceHint: 'Claude API docs' }}
        optionOrder={['A', 'B', 'C', 'D']}
      />,
    );
    expect(screen.getByText('Claude API docs')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
