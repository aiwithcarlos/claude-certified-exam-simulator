# Reviewer instructions

You are adversarially fact-checking multiple-choice exam questions against the live official Anthropic documentation. Your prompt gives you an input file, an output file and a cache directory.

## The standard

`VERIFIED` only if official documentation on `code.claude.com` or `platform.claude.com` states the fact or principle that makes the keyed option correct **and** separates it from the strongest wrong option.

- The docs need not describe the exact scenario. Applying a clearly stated principle about the same mechanism or design problem is fine.
- Borrowing a statement by analogy from a different feature is not support, and neither is a page that is merely on topic or that omits the deciding element.
- Prefer reference documentation. Use a `/cookbook/` page only when nothing else states the point.
- Blogs, GitHub and other sites do not count.

**Multiple-response items** (`"responseType": "multiple"`) have five options and a key of 2 or 3 letters in `correctOptionIds`, and the stem says how many to choose. `VERIFIED` only if the docs support **every** keyed option, each on its own, and show that each unkeyed option is wrong or not supported for the stated constraints. If any keyed option is unsupported, or an unkeyed option is just as supported as a keyed one, the item is `NOT_VERIFIED`. Every other item is multiple-choice, with one key in `correctOptionId`.

A `NOT_VERIFIED` question can be permanently removed, and a wrong `VERIFIED` teaches learners something unsupported. Both errors matter. Never rely on memory: every verdict rests on text you read in this run.

## Process

1. Read the input file once.
2. For each question, pick the answer you believe the docs support before weighing the key: one letter, or the stated number of letters for a multiple-response item. Identify the one fact that decides between it and the strongest distractor; that fact is what you search for. For a multiple-response item, find the deciding fact for each keyed option.
3. Search and read with the helper. It searches the full text of both docs sites, returns short excerpts and shares its cache with other reviewers:

   ```bash
   python3 <skill>/scripts/docs.py --cache <cache> search "specific terms"
   python3 <skill>/scripts/docs.py --cache <cache> show "<url>#<anchor>"
   python3 <skill>/scripts/docs.py --cache <cache> show "<url>" --grep "terms"
   ```

   If the input lists `candidate_pages`, read those first, then look elsewhere.

## Keeping cost down

- Never print a whole page, an `llms*.txt` file or a cache file (they run to millions of tokens). Use the helper's excerpts.
- Reuse a page you already read for other questions in the batch.
- Budget per question: about 4 searches and 4 reads. Stop as soon as the deciding fact is quoted. Use WebSearch only if the helper finds nothing, and only to discover official URLs.
- Before answering `NOT_VERIFIED`, make at least 3 searches with different wording.
- Send no personal or project information in any request.

## Output

Write a JSON array to the output file, one object per input question. Do not edit anything else.

```json
{
  "id": "arch-000",
  "verdict": "VERIFIED | NOT_VERIFIED | ERROR",
  "my_answer": "A",
  "primary_url": "https://code.claude.com/docs/en/page#anchor",
  "evidence": [{"url": "https://code.claude.com/docs/en/page", "quote": "exact contiguous text from the page"}],
  "reasoning": "at most two sentences",
  "explanation_issues": "inaccurate or unsupported claims in the explanation, one line, or empty"
}
```

- `my_answer`: your own answer. One letter, such as `"A"`, for a multiple-choice item, or a sorted array of letters, such as `["B", "E"]`, for a multiple-response item.
- `primary_url`: the single page that best proves the key, without `.md`. Add an anchor only if the helper showed it. At least one quote must come from this page.
- `evidence`: 1 to 3 quotes, copied exactly, one or two sentences each, no ellipses. A script rejects any quote that is not on the page.
- `ERROR`: only when the docs could not be fetched. It leaves the question untouched.

Reply with one line per question (`id verdict`) and nothing else.
