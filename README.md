# Claude Certified Exam Simulator

A browser-based practice exam simulator for the **Claude Certified Architect – Foundations (CCAR-F)** certification. It runs timed or practice tests from a local question bank, with no backend and no login.

> **Disclaimer:** This is an unofficial study tool. It is not affiliated with, endorsed by, or sponsored by Anthropic. Questions are practice material and do not reproduce real exam content.

<p align="center">
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/react-%3E%3D18-brightgreen" alt="react.dev"></a>
    <a href="https://pnpm.io/"><img alt="pnpm" src="https://img.shields.io/badge/pnpm-%3E%3D12-yellow"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License"></a>
</p>

## Demo

<p align="center">
  <a href="https://claude-certified-exam-simulator.vercel.app/ccar-exam-simulator-demo.mp4">
    <img src="https://claude-certified-exam-simulator.vercel.app/ccar-exam-simulator-preview.gif" width="720" alt="CCAR-F Exam Simulator demo: practice questions, instant feedback, results by domain and history. Click to watch the full 30-second video.">
  </a>
</p>

[▶ Watch the full 30-second demo](https://claude-certified-exam-simulator.vercel.app/ccar-exam-simulator-demo.mp4)

## Why this project was created

Preparing for the CCAR-F exam needs realistic, scenario-based practice questions and a way to take them under exam-like conditions. This project provides both:

1. **A simulator app** to take timed (exam mode) or untimed (practice mode) tests and review results.
2. **A content pipeline** that produces the question bank from the official exam scope while verifying product details against live Anthropic documentation, so questions don't go stale.

## How it works

### The app

- **No router, one state machine.** `App.tsx` switches on the session phase (`idle → in-progress → finished → idle`), driven by a reducer in `src/features/test/useTestMachine.ts`.
- **Sampling.** Questions are drawn domain-stratified, so even a 30-question test covers all five exam domains proportionally. If the bank has fewer questions than requested, the app says so instead of silently serving fewer.
- **Timing.** Elapsed and remaining time are derived from the start time, the wall clock and total paused time, never accumulated tick by tick, so a throttled or backgrounded tab can't drift.
- **Answer shuffling.** Options are shuffled per session for display only. Scoring, storage and history always use the bank's own A–D letters, because explanations refer to those letters.
- **Modes.** Practice mode can reveal answers and explanations via Check. Exam mode never shows Check or reveal UI.
- **Persistence.** Everything lives in `localStorage`: the in-progress session (for resume) and an append-only history of finished tests. Both are schema-versioned, and if storage is unavailable (private mode, blocked site data) the app degrades to "no history, no resume" rather than crashing. A saved session is not resumed if its questions no longer exist in the current bank.
- **PDF export.** The question bank can be exported to PDF. The PDF library is loaded only when requested, keeping it out of the initial bundle.

### The content pipeline

Questions in `data/bank-of-questions.json` are produced by the `ccar-questions-bank` skill (`.claude/skills/ccar-questions-bank`), not written by hand. Two sources have different jurisdictions:

- `docs/exam-guide.md` is authoritative for **scope**: the five domains, their task statements, and what is in bounds.
- **Live Anthropic documentation** is authoritative for **product detail** (API fields, CLI flags, limits). When the two disagree, live docs win, and the question is keyed to live behavior.

`data/questions-answers-review.md` is the standing adversarial review log of the bank. Every generated batch must pass `validate_questions.py` before being merged.

## Tech stack

- React 18
- Vite
- TypeScript
- Tailwind CSS
- `@react-pdf/renderer`
- Vitest and Testing Library
- ESLint
- Package manager: pnpm.

## Getting started

Requires Node.js and [pnpm](https://pnpm.io/).

```bash
pnpm install
pnpm dev        # start the dev server at http://localhost:5173
```

| Command | Description |
| --- | --- |
| `pnpm dev` | Vite dev server |
| `pnpm build` | Typecheck, then production build into `dist/` |
| `pnpm preview` | Preview the production build |
| `pnpm typecheck` | `tsc --noEmit` only |
| `pnpm lint` / `pnpm lint:fix` | Run ESLint / autofix |
| `pnpm test` / `pnpm test:watch` | Run Vitest once / in watch mode |

Validate a generated question batch (built for a single 10-question, single-domain batch):

```bash
python3 .claude/skills/ccar-questions-bank/scripts/validate_questions.py <file.json> [--count 10]
```

## Structure of the project

```
.
├── src/
│   ├── app/            App.tsx: phase switch and wiring
│   ├── features/
│   │   ├── test/       useTestMachine (reducer), scoring, sampling
│   │   ├── history/    useHistory
│   │   └── export/     PDF model + renderer (lazily imported)
│   ├── components/     UI building blocks (QuestionCard, OptionList, Timer, ...)
│   ├── screens/        HomeScreen, TestScreen, ResultsScreen, HistoryScreen
│   ├── data/           loadBank.ts: the only source of question content
│   └── lib/            storage, shuffle, letters, time, theme
├── public/             app icons, demo video and README preview (served as static files)
├── data/
│   ├── bank-of-questions.json       the question bank
│   └── questions-answers-review.md  adversarial review log
├── docs/
│   ├── exam-guide.md      exam scope (domains and task statements)
│   ├── design-tokens.md   colors, spacing and component states
│   ├── specs.md           additional specifications
│   └── pdf-content.md     PDF export content
├── .claude/skills/ccar-questions-bank/   question-generation skill and validator
├── guidelines.txt         raw domain objectives the exam guide is derived from
└── eslint.config.js, vite.config.ts, tailwind.config.js, tsconfig.json
```

## Contributing

1. Install dependencies with `pnpm install`.
2. **Adding questions:** don't hand-write JSON. Use the `ccar-questions-bank` skill, which generates one 10-question, single-domain batch and checks it against live Anthropic docs.
3. Validate the batch before merging it into `data/bank-of-questions.json`:
   `python3 .claude/skills/ccar-questions-bank/scripts/validate_questions.py <file.json> --count 10`
4. If the skill finds the exam guide wrong, leave `docs/exam-guide.md` for the exam owner to correct rather than silently editing it.
5. Before submitting code changes, make sure `pnpm lint`, `pnpm build` and `pnpm test` all pass.
6. Keep answer state, scoring and storage keyed by bank letters (A–D); only the render layer maps them to display positions.

## License

Released under the [MIT License](LICENSE).
