---
name: ccar-questions-bank
description: Generate scenario-based multiple-choice and multiple-response practice questions (as valid JSON) for one domain of the "Claude Certified Architect - Foundations (CCAR-F)" exam. Use this skill whenever the user wants CCAR-F practice questions, exam prep items, mock questions, a question bank, or quiz content for any CCAR-F domain (Agentic Architecture & Orchestration, Tool Design & MCP Integration, Claude Code Configuration & Workflows, Prompt Engineering & Structured Output, Context Management & Reliability), even if they only say "write exam questions for domain 3" or "help me study for the Claude architect cert". Requires a domain; ask for it if missing.
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, WebFetch, WebSearch
argument-hint: <domain name or number> [id range, e.g. arch-011 to arch-020]
---

# CCAR-F Question Generator

Writes 10 original, scenario-based questions for a single CCAR-F exam domain, returned as a JSON array that a web app can consume directly. A batch mixes the exam's two item types: multiple-choice (one correct answer) and multiple-response (several correct answers, with the item stating how many to select).

## The two item types

The official exam guide (section 3, "Exam Details at a Glance") states the item format: *"Multiple-choice and multiple-response items; each item states how many responses to select."* This skill writes both.

| | Multiple-choice | Multiple-response |
|---|---|---|
| `responseType` | omitted (or `"single"`) | `"multiple"` |
| Options | 4, ids `A`-`D` | 5, ids `A`-`E` |
| Key field | `correctOptionId`: one letter | `correctOptionIds`: 2 or 3 letters, sorted |
| Stem | asks for the best decision | ends with `(Choose TWO.)` or `(Choose THREE.)`, matching the key's length |

The guide says nothing about how multiple-response items are scored. The practice app is meant to score them **all-or-nothing** (every keyed option and nothing else), which is our assumption, not an official rule. Write each item so it can only be answered by picking exactly the keyed set.

**Default mix:** 3 multiple-response items in a batch of 10, unless the user asks for a different mix (for example "only multiple-choice" or "5 multiple-response").

## The two sources, and which one wins

This skill has **two** sources, and they are authoritative over different things. Confusing them is how wrong questions get written.

| | Authoritative for | Not authoritative for |
|---|---|---|
| `references/exam-guide.md` | **Scope.** The five domains, their task statements, and what a candidate is expected to be able to do. | Product detail. Its API parameters, CLI flags, frontmatter fields, protocol fields, limits and prices are *pointers*, and some have gone stale between revisions. |
| **Live Anthropic documentation** | **Product detail.** Every specific the question turns on. | Scope. Never add a topic just because the docs cover it; it must trace to a task statement. |

**Where they conflict, the live official Anthropic documentation always wins. This is a final decision, not a judgment call.** Write the question, its keyed answer and its explanation to match the live docs, even when that contradicts the guide. Do not write a question whose keyed answer is only correct according to the guide, and do not hedge between the two (Step 5).

A real example of why: the guide once said `allowed-tools` "restricts tool access". It does not - it pre-approves permission, and every tool stays callable. Every question keyed to that claim taught the opposite of how the product behaves.

## Every question carries a proof link

This bank is a learning tool, and learners must be able to check every answer themselves. So **every question's `sourceHint` ends with a link to the official Anthropic documentation page that proves its keyed answer.** A question with no such link is not delivered, however reasonable its answer looks.

The link must:
- be on `https://code.claude.com/docs/...` or `https://platform.claude.com/docs/...`, the official reference docs. Cookbook pages, blog posts, GitHub, `modelcontextprotocol.io` and third-party sites can inform a question but are not its proof link;
- point to a page you actually read during this run, with a `#anchor` to the deciding section when the page has one, and no `.md` suffix;
- state the fact or principle that makes the keyed option correct **and** that rules out the strongest distractor. A page that is only on the same topic is not proof.

This is the same bar `ccar-verify-sources` applies when it audits the bank. A question that cannot meet it will be removed later, so do not write it now.

## Step 1: Get the domain

The domain is required. If the user has not named one, ask which of the five they want and stop until they answer. Do not guess and do not generate a mixed batch.

| # | Domain name (use verbatim in the `domain` field) | `id` prefix |
|---|---|---|
| 1 | Agentic Architecture & Orchestration | `arch` |
| 2 | Tool Design & MCP Integration | `tool` |
| 3 | Claude Code Configuration & Workflows | `cc` |
| 4 | Prompt Engineering & Structured Output | `prompt` |
| 5 | Context Management & Reliability | `ctx` |

Accept a number, a partial name, or a close paraphrase ("MCP stuff" -> Domain 2) and map it to the exact name above. If the user asks for a domain that is not on this list, say the exam has only these five and ask them to pick.

## Step 2: Load the objectives (scope)

Read `references/exam-guide.md` and focus on the chosen domain's task statements. Every question must trace to a specific task statement, and you must not invent topics outside them. Spread the 10 questions across the domain's task statements so no single one dominates (domains have 5-7 task statements, so some may get 2 questions and others 1).

Note which specifics the chosen task statements name - parameter names, flags, frontmatter fields, limits. Those are your verification list for Step 3.

## Step 3: Verify the specifics against live documentation

**Do this before writing, not after.** Check every specific from Step 2's list that a question will turn on.

### Where to look

Resolve the current URL with `WebSearch` rather than assuming a path, then `WebFetch` the page. Documentation gets reorganised, and `docs.claude.com` now redirects to the two sites below.

| Topic | Site |
|---|---|
| Claude Code: CLI flags, settings, skills, slash commands, hooks, CLAUDE.md, `.claude/rules/`, MCP in Claude Code, sessions | `code.claude.com/docs` |
| Claude API and Agent SDK: Messages API, tool use, `tool_choice`, `stop_reason`, structured output, batches, prompt caching, models, pricing | `platform.claude.com/docs` |
| MCP protocol itself: result shapes, `isError`, `structuredContent`, `outputSchema`, resources, transports | `modelcontextprotocol.io` |

Fetch only the pages the chosen domain needs - typically three to six. Do not sweep the whole documentation set.

A cheaper way to find the proof page is the verifier's offline search over both doc sites. It returns page URLs with anchors, ready to use as the proof link:

```bash
python3 ../ccar-verify-sources/scripts/docs.py --cache <scratchpad>/cache search "<terms>"
python3 ../ccar-verify-sources/scripts/docs.py --cache <scratchpad>/cache show "<url>#<anchor>"
```

If a session already offers a documentation-lookup skill or agent for Claude/Anthropic facts (for example a `claude-api` skill or a `claude-code-guide` agent), use it in place of a raw fetch for that topic; it is faster and gives the same authority.

### What to check for

- **The field exists and is spelled that way.** `isRetryable` vs `retriable`, `--fork-session` vs `fork_session`.
- **It does what the guide says it does.** This is where the stale claims hide. Read the sentence that defines the behaviour, not just the field name in a table.
- **It is still supported on current models.** Some `tool_choice` values, for instance, are rejected by newer models. A technique the guide teaches can be the right answer in principle and a 400 error in practice - if so, say which models in `sourceHint` and set `needsHumanVerification: true`.
- **The number is still the number.** Limits, windows, discounts and prices move.

Record, for each check: the claim, the live documentation's wording, whether they agree, and the URL (with anchor) of the passage. That URL becomes the question's proof link.

### If you cannot reach the docs

If the docs cannot be fetched or searched by any route, stop. Do not guess, do not fall back to the guide, and do not deliver questions without proof links. Tell the user that live verification could not run and why.

## Step 4: Write the questions

Act as a senior solutions architect and certification author who has shipped production systems with the Claude API, Claude Agent SDK, Claude Code, and MCP. You write questions that test judgment, not recall.

### What each question looks like
- **Scenario** (2-5 sentences): a short, realistic production situation with concrete constraints (latency, compliance, cost, team size, failure rate). The constraints are what make one answer best, so state the ones that matter. If the keyed answer depends on a fact, that fact belongs in the scenario - a candidate should never have to assume it.
- **Question**: asks for the best decision, e.g. "What is the most appropriate change?"
- **Four options**: plausible approaches with genuinely different tradeoffs. Exactly one is best for the stated constraints. Distractors should be things a competent engineer might actually do (a common anti-pattern, a right idea applied in the wrong place, a half-measure), never absurd.
- **Explanation**: explains why the correct option wins *given the constraints*, then addresses each of the other three options by letter and says why it is weaker. Candidates learn more from the near-misses than from the answer. Reference options as "A", "B", "C", "D".

### What a multiple-response item looks like
The same scenario, stem and explanation rules apply, with these differences:
- **Stem**: asks for the actions or statements that apply, and ends with `(Choose TWO.)` or `(Choose THREE.)`. The number must equal the length of `correctOptionIds`.
- **Five options**, A-E. Each keyed option must be correct **on its own**, so an option is never right only in combination with another one. Each unkeyed option must be clearly wrong for the stated constraints, not merely less good. A "best of several good options" judgment belongs in a multiple-choice item instead.
- **Keyed options must not overlap**: two keyed options that say the same thing in different words make the item guessable.
- **Explanation**: says why each keyed option is correct, then addresses each unkeyed option by letter. Reference options as "A" to "E".
- **Proof**: the one proof page must support **every** keyed option and rule out the strongest unkeyed one. If proving the set needs two different pages, write a multiple-choice item instead.

### Quality bar
- A candidate who only memorized definitions should struggle. Make the tradeoff do the work: e.g., both options are valid techniques, but only one fits "must be guaranteed" or "blocking pre-merge check".
- Avoid giveaways. These are measurable, and a bank that fails them can be solved without knowing the material:
  - keep option lengths similar; the correct answer must not be the longest or the most hedged;
  - do not use "all of the above" / "none of the above";
  - **do not load absolute words ("always", "never", "all", "every", "only") into the distractors alone.** Across a batch, roughly as many correct options should carry an absolute as distractors do;
  - **do not make the correct answer the one that preserves the status quo.** Openers like "Keep", "Leave", "Continue" should appear on correct options and distractors alike.
- A good self-check: could a reader who has covered up the scenario pick the answer at better than chance? If yes, the cues are doing the work, not the content.
- Prefer the exam's recurring themes where they fit the domain: programmatic enforcement over prompt-only guidance when compliance is required; structured error context over generic failures; scoped tool access; independent review instances over self-review; explicit criteria over "be conservative"; few-shot examples for ambiguous cases; preserving provenance and case facts through summarization.
- **Key only what the docs prove.** Before writing a question, find the passage that makes the keyed option correct and rules out the strongest distractor. Design-judgment questions (escalation rules, multi-agent state handling, review strategy) are fine only when the docs state that principle. Patterns that are merely sensible are not enough, so drop such a question and write one on a task statement you can prove. If a distractor is wrong only by your own inference, rework it until the docs rule it out.
- Questions must be original. Do not copy scenarios verbatim from the guide's examples.
- If the bank already exists (e.g. `data/bank-of-questions.json`), read it first and make sure the new batch does not duplicate an existing scenario or re-test the same decision in different words.

### A corrected claim is a good question
When Step 3 finds that the guide was wrong, that distinction is usually exam-grade. Key the question to the live behaviour and make the guide's old claim one of the distractors - it is exactly the mistake a candidate is likely to make.

### Batch-level requirements
- **Difficulty mix** for 10 questions: 2 easy, 5 medium, 3 hard. Easy = one concept, clear constraint. Medium = two competing considerations. Hard = subtle tradeoff where two options look right and a constraint breaks the tie.
- **Item types**: 7 multiple-choice and 3 multiple-response by default (see "The two item types"). Spread both types across the difficulty levels.
- **Answer letters**: across the multiple-choice items, spread keys over A-D with no letter keyed for more than 40% of them. For multiple-response items, vary the keyed sets: they must not all share the same set, and E should be keyed at least once. Decide the target letters first, then write the options around them. Do not default to C or B.
- **IDs**: `<prefix>-001` through `<prefix>-010`, using the table above, unless the user gives a range to continue from.

### `sourceHint` and `needsHumanVerification`
`sourceHint` is `<label>: <what the page proves> — <url>`. The proof link is always the **last** thing in the string, preceded by ` — ` (space, em dash, space), with nothing after it. `ccar-verify-sources` reads the link from that position. Use the label that matches the URL:

| URL | Label |
|---|---|
| `https://code.claude.com/docs/en/agent-sdk/...` | `Agent SDK docs` |
| other `https://code.claude.com/docs/...` | `Claude Code docs` |
| `https://platform.claude.com/docs/...` | `Claude Platform docs` |

Put the date in the middle part when the fact is the kind that moves (limits, prices, model support):

> `"Claude Code docs: allowed-tools pre-approves tools for the invoking turn and does not restrict which tools are callable (checked 2026-11-12) — https://code.claude.com/docs/en/skills#pre-approve-tools-for-a-skill"`

Set `needsHumanVerification` to `true` when the proof link supports the key but a real doubt remains, for example when the behaviour is model-dependent. Name the exact claim to check in the middle part of `sourceHint`. Otherwise set it to `false`. A missing or unreachable proof page is never a reason to flag a question: such a question does not ship.

## Step 5: Resolve guide/doc conflicts in favour of the live docs

If Step 3 found that `references/exam-guide.md` contradicts the live official Anthropic documentation, the live documentation is the final word. Key the question to the live behaviour, and make the explanation state the live behaviour (never the guide's claim). Do not soften the question to avoid the disagreement, and do not keep a guide-based question "just in case".

Only the live documentation settles a conflict. Do not resolve one from memory, from another question in the bank, or from the guide's wording. If the live docs are ambiguous, that is not a conflict: there is no proof link, so drop the question and write a different one.

Do not edit `references/exam-guide.md` yourself as part of generating questions. Leave it for the exam owner to correct. Count the conflicts you resolved this way so you can report them in the final response.

## Step 6: Output format

Follow this shape exactly. Keys, order, and types must match:

```json
{
  "id": "arch-001",
  "domain": "Agentic Architecture & Orchestration",
  "difficulty": "easy | medium | hard",
  "scenario": "…",
  "question": "…",
  "options": [
    {"id": "A", "text": "…"},
    {"id": "B", "text": "…"},
    {"id": "C", "text": "…"},
    {"id": "D", "text": "…"}
  ],
  "correctOptionId": "C",
  "explanation": "Why C is best given the constraints, and why A, B, D are weaker.",
  "sourceHint": "…",
  "needsHumanVerification": false
}
```

A multiple-response item adds `responseType`, uses five options, and replaces `correctOptionId` with `correctOptionIds`:

```json
{
  "id": "arch-002",
  "domain": "Agentic Architecture & Orchestration",
  "difficulty": "easy | medium | hard",
  "responseType": "multiple",
  "scenario": "…",
  "question": "Which two changes … ? (Choose TWO.)",
  "options": [
    {"id": "A", "text": "…"},
    {"id": "B", "text": "…"},
    {"id": "C", "text": "…"},
    {"id": "D", "text": "…"},
    {"id": "E", "text": "…"}
  ],
  "correctOptionIds": ["B", "E"],
  "explanation": "Why B and E are correct, and why A, C, D are not.",
  "sourceHint": "…",
  "needsHumanVerification": false
}
```

`difficulty` holds exactly one of `easy`, `medium`, `hard` (not the pipe-separated placeholder). `needsHumanVerification` is a JSON boolean. A multiple-choice item has no `responseType` (or `"single"`) and never carries `correctOptionIds`; a multiple-response item never carries `correctOptionId`.

## Step 7: Validate, then respond

Because a web app consumes this, invalid JSON breaks it, so check before returning:

1. Write the array to a scratch file (e.g. in the session scratchpad) and run `python scripts/validate_questions.py <file>` (path relative to this skill).
2. Fix every reported problem and re-run until it prints `OK`. The script checks JSON validity, required fields for each item type, option ids (A-D, or A-E for multiple-response), that a multiple-response stem's "Choose N" matches its key, difficulty mix, letter distribution, banned "all/none of the above" options, option-length giveaways, that each explanation mentions every option, and that each `sourceHint` ends with a proof link on an official docs host.
3. Check that every proof link resolves and its anchor exists. This needs no subagent:
   ```bash
   python3 ../ccar-verify-sources/scripts/verify.py links --bank <batch file> --run <new empty scratch dir>
   ```
   It must print `broken=0`. Fix or replace any question it lists.
4. The script is a **per-batch** validator: it expects exactly 10 questions from one domain. Running it against a whole accumulated bank will report the count, mixed-domain and difficulty-mix complaints as errors; those three are artifacts of running it on the wrong input, not defects. Validate the new batch on its own.
5. If scripts cannot be run in the current environment, perform the same checks by hand, including opening every proof link.
6. `ccar-verify-sources` can audit both item types, so a merged batch can include both.

**Final response: the JSON array in a single fenced `json` code block**, with no preamble and no surrounding prose, so it renders and copies cleanly - unless the user says they want it raw. If the user asked for a file, also save it as `ccar-f-<prefix>-questions.json` and present it.

One exception is allowed, a single line *after* the block:
- `Verified against live docs on <date>: <n> pages checked, <n> guide conflicts resolved in favour of the live docs, every question linked to its proof page.`

If you could not prove enough questions to fill the batch, deliver the ones you could, and say how many and which task statements are missing.

If the user asks for more questions afterward ("another 10"), generate a fresh batch that does not repeat earlier scenarios or task-statement emphasis, and continue ids from where the last batch ended (`arch-011`, ...). Relax the exact 2/5/3 difficulty mix only if the batch size is not 10, scaling it proportionally (~20/50/30%).
