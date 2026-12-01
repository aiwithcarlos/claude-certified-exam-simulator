# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

Two things sharing one bank of content:

1. **The exam simulator app** (`src/`) — a React + Vite + TypeScript + Tailwind SPA, no backend, no login, that runs timed/practice tests from a local question bank.
2. **The content pipeline** that produces that bank — a custom skill (`.claude/skills/ccar-questions-bank`) that writes new CCAR-F exam questions into `data/bank-of-questions.json`, plus the docs that pipeline reads from and reports into.

`docs/specs.md` holds additional specifications for this repo. Do not load its contents unless the task at hand specifically requires it or the user asks about it.

## Commands

```bash
pnpm dev          # Vite dev server
pnpm build         # tsc -b && vite build (typecheck gates the build)
pnpm typecheck     # tsc --noEmit only
pnpm lint          # eslint . (flat config in eslint.config.js); pnpm lint:fix to autofix
pnpm test          # vitest run (single pass, CI-style)
pnpm test:watch    # vitest watch mode
pnpm preview       # preview the production build
```

Run a single test file: `pnpm exec vitest run src/lib/storage.test.ts`. Run by name: `pnpm exec vitest run -t "resume"`.

Validate a generated question batch (see Content pipeline below):
```bash
python3 .claude/skills/ccar-questions-bank/scripts/validate_questions.py <file.json> [--count 10]
```
It's built for a single 10-question single-domain batch; running it against the full `data/bank-of-questions.json` will report spurious count/domain-mix complaints — that's expected, not a defect.

## App architecture

### Question types

The bank holds multiple-choice items (`correctOptionId`, options A–D) and multiple-response items (`responseType: "multiple"`, `correctOptionIds`, options A–E). `loadBank.ts` normalizes both to `correctOptionIds: OptionId[]`, and answers are always lists. Selection and scoring rules live in `src/lib/answers.ts`; multiple-response scoring is all or nothing.

### Security headers

`vercel.json` sets a strict Content-Security-Policy that allows only same-origin resources. Adding any external script, style, font, image or API call requires a matching CSP change; prefer self-hosting (as with Inter via `@fontsource/inter`). `'wasm-unsafe-eval'` and `connect-src data:` exist for PDF export. `pnpm dev` and `pnpm preview` do not send these headers, so verify such changes on a Vercel preview deployment.

`pnpm-workspace.yaml` refuses package versions younger than 3 days; don't bypass it to get a newer release.

### State machine, not routing

There's no router. `App.tsx` switches on `machine.phase` (`idle → in-progress → finished → idle`), driven by the reducer in `src/features/test/useTestMachine.ts`. All transitions are actions on that reducer (`START`, `ANSWER`, `NEXT`/`PREV`, `CHECK`, `PAUSE`/`UNPAUSE`, `FINISH`, `RESUME`, `RESTART`) — add new session behavior there, not as ad hoc state in components.

Elapsed/remaining time is always **derived** from `startedAt` + wall clock + `pausedMs`, never accumulated tick-by-tick. This is deliberate so a throttled/backgrounded tab can't drift; don't reintroduce a `setInterval`-accumulated counter.

### The bank-letter / display-order split (critical invariant)

Every question's `correctOptionIds`, `answers` map, and explanation prose are keyed by the **bank's own A–E letters**. `SessionItem.optionOrder` is a *separate*, per-session shuffled array that only controls what's rendered in which slot. Scoring (`scoring.ts`), persistence, and history all operate purely in bank letters and know nothing about shuffling or React. Only the render layer (`QuestionCard`/`OptionList`) remaps bank letter → display position.

Do not thread `optionOrder` into scoring, storage, or the answer map — that's exactly the bug this split exists to prevent, since every question's explanation text hardcodes letters like "A is weaker because…".

### Persistence (`src/lib/storage.ts`)

Two localStorage keys: `ccarf:session` (in-progress only; cleared on finish) and `ccarf:history` (append-only). Both are schema-versioned (`SESSION_SCHEMA_VERSION`, `HISTORY_SCHEMA_VERSION`) and every read/write is try/catch-wrapped — localStorage throws in private mode, blocked site data, and some webviews, and that must degrade to "no history, no resume," never a crash.

`loadResumableSession` additionally refuses to resume into a session whose question ids no longer exist in the current bank (bank edits are frequent — see the content pipeline below), and wipes the dead key rather than re-offering it. Stored data is treated as untrusted: both loaders validate every field the app reads, and `ErrorBoundary` offers a reset if rendering still fails.

### Sampling (`src/features/test/sampling.ts`)

`sampleQuestions` makes every test 70% multiple-choice and 30% multiple-response (9 of 30, 18 of 60) and is domain-stratified (largest-remainder allocation) so a 30-question test still covers all five domains proportionally. If one type runs short, the other fills in and a notice says so. If the bank is smaller than requested, it returns everything and `useTestMachine` surfaces an inline notice — it never silently serves fewer questions without saying so.

### PDF export (`src/features/export/`)

`@react-pdf/renderer` is dynamically `import()`ed only when the user asks for a PDF (`exportExamPdf.tsx`) — it's the largest dependency in the app and must not be in the initial bundle. `examPdfModel.ts` builds a plain data model from the bank; `ExamPdfDocument.tsx` is the only place that touches `@react-pdf/renderer` JSX.

### Folder structure

```
src/
  app/            App.tsx (phase switch, wiring)
  features/
    test/         useTestMachine.ts, scoring.ts, sampling.ts
    history/      useHistory.ts
    export/       PDF generation (model + renderer, lazily imported)
  components/     ui/ (Button, Modal), QuestionCard, OptionList, ScenarioBlock, Timer, ProgressIndicator, DomainBreakdown, ThemeToggle, TopBar
  data/           bank-of-questions.json, loadBank.ts
  lib/            storage.ts, shuffle.ts, letters.ts, time.ts, theme.ts
  screens/        HomeScreen, TestScreen, ResultsScreen, HistoryScreen
```

`loadBank.ts` is the *only* source of question content for the app — components must never hardcode a question, option, or domain name.

### Design tokens

`docs/design-tokens.md` is the source of truth for colors, spacing, and component states (CSS custom properties, light/dark pairs, contrast-verified). In particular: the "selected"/"correct"/"incorrect" answer states must never rely on color alone (position of the left bar, filled letter chip, check/cross glyph, and font weight all carry the signal independently), and **Check/reveal UI is never rendered in exam mode**.

## Content pipeline (question bank generation)

`data/bank-of-questions.json` (`arch-001`-style ids across 5 domains) is produced by the `ccar-questions-bank` skill (`.claude/skills/ccar-questions-bank/SKILL.md`), not written by hand. When asked to add/regenerate exam questions, invoke that skill rather than hand-authoring JSON.

Two sources of truth with **different jurisdictions** — this split is the whole point of the pipeline:
- `docs/exam-guide.md` (and `guidelines.txt`, the raw domain objectives it's derived from) is authoritative for **scope**: which 5 domains exist, their task statements, what's in bounds. It is *not* trusted for product specifics (API fields, CLI flags, limits) — those drift and go stale between revisions.
- **Live Anthropic documentation** (fetched via WebSearch/WebFetch at generation time) is authoritative for **product detail**. Where the guide and live docs disagree, live docs win, and the question is keyed to live behavior.

When the skill finds the guide wrong, it does not silently fix it and leaves `docs/exam-guide.md` for the exam owner to correct. `data/questions-answers-review.md` is the standing adversarial review log of the bank (re-keyed answers, corrected wording, verification notes) — check it before trusting an existing question's key is still right.

Every generated batch should pass `scripts/validate_questions.py` (required fields, valid domain/option-letter sets, no "all/none of the above," letter-distribution checks) before being merged into the bank.
