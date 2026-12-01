import { describe, expect, it } from 'vitest';
import { linkify } from './linkify';

describe('linkify', () => {
  it('leaves text without an address as a single segment', () => {
    expect(linkify('Claude API docs: tool descriptions')).toEqual([
      { text: 'Claude API docs: tool descriptions' },
    ]);
  });

  it('splits out a link, keeping its anchor', () => {
    const url = 'https://code.claude.com/docs/en/hooks#posttooluse-decision-control';
    expect(linkify(`Hooks \u2014 ${url}`)).toEqual([{ text: 'Hooks \u2014 ' }, { text: url, href: url }]);
  });

  it('keeps sentence punctuation out of the link', () => {
    expect(linkify('See (https://example.com/a). Then stop.')).toEqual([
      { text: 'See (' },
      { text: 'https://example.com/a', href: 'https://example.com/a' },
      { text: '). Then stop.' },
    ]);
  });

  it('returns nothing for an empty string', () => {
    expect(linkify('')).toEqual([]);
  });
});
