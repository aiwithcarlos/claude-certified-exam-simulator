export interface TextSegment {
  text: string;
  /** Set when this segment is a web address. */
  href?: string;
}

/** Punctuation that usually ends the surrounding sentence, not the address. */
const TRAILING_PUNCTUATION = /[.,;:!?)\]}'"]+$/;

/** Splits plain text into prose and http(s) links, preserving every character. */
export function linkify(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let end = 0;

  for (const match of text.matchAll(/https?:\/\/\S+/g)) {
    const url = match[0].replace(TRAILING_PUNCTUATION, '');
    if (match.index > end) segments.push({ text: text.slice(end, match.index) });
    segments.push({ text: url, href: url });
    end = match.index + url.length;
  }

  if (end < text.length) segments.push({ text: text.slice(end) });
  return segments;
}
