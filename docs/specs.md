# CCAR-F Exam Simulator — Technical Specification

Single-page app. Stack: **React + Vite + Tailwind**. No backend, no login. Bank today: 109 questions across 5 domains (30/22/21/21/15).

## Screens

| Screen | Purpose |
|---|---|
| **Home** | Title, length toggle (30 / 60), exam-mode switch, "Start test", link to History. |
| **Test** | One question per slide: domain chip, progress, timer, scenario, question, 4 options, Next / Finish. |
| **Results** | Score 0–100, time taken, per-domain breakdown, Restart, Review answers. |
| **History** | Table of past attempts; clear-all. |

## State machine

`idle → in-progress → finished → idle`

- **idle → in-progress** `START(length, examMode)` — sample and shuffle, stamp `startedAt`.
- **in-progress → in-progress** `ANSWER(qid, optionId)`, `NEXT`, `PREV`.
- **in-progress → finished** `FINISH` (last slide) or `TIMEOUT` (exam mode, 00:00). Both score identically; unanswered counts wrong.
- **finished → idle** `RESTART`.

Timer is derived from `startedAt` and a wall-clock tick, never an accumulated counter — a backgrounded tab must not drift. Exam mode displays `120:00 − elapsed`.

## Data models

```ts
type Domain = string;

type Question = {
  id: string; domain: Domain;
  difficulty: 'easy' | 'medium' | 'hard';
  scenario: string;                      // rendered above question; may be ''
  question: string;
  options: { id: OptionId; text: string }[];   // A–D, or A–E for multiple-response
  correctOptionIds: OptionId[];          // 1, or 2–3 for multiple-response (bank JSON: see loadBank.ts)
  explanation: string; sourceHint: string;
  needsHumanVerification: boolean;
};

type OptionId = 'A'|'B'|'C'|'D'|'E';

type TestSession = {
  id: string; startedAt: number; endedAt: number | null;
  mode: 'practice' | 'exam'; requestedLength: 30 | 60;
  status: 'in-progress' | 'finished';
  items: {
    questionId: string;
    optionOrder: OptionId[];             // display slot i shows bank option optionOrder[i]
  }[];
  answers: Record<string, OptionId[]>;   // by question id; ALWAYS bank letters, never displayed ones
  currentIndex: number;
};

type HistoryEntry = {
  id: string; finishedAt: number; score: number;      // 0–100
  correct: number; total: number; elapsedMs: number;
  mode: 'practice' | 'exam';
  byDomain: Record<Domain, { correct: number; total: number }>;
};
```

**Question mix:** every test is 70% multiple-choice and 30% multiple-response.

**Multiple-response scoring is all or nothing:** a question counts as correct only when the selected set equals `correctOptionIds`. The exam guide does not state a scoring rule, so this is our assumption.

`optionOrder` is persisted per item, so refresh and review re-render the identical ordering.

## Folder structure

```
src/
  app/            App.tsx, routes
  features/
    test/         useTestMachine.ts, scoring.ts, sampling.ts
    history/      useHistory.ts
  components/     ui/ (Button, Card, Chip, ProgressBar), QuestionCard, Timer, DomainBreakdown
  data/           bank-of-questions.json, loadBank.ts
  lib/            storage.ts, shuffle.ts, time.ts
```

## Component tree

```
App
├─ HomeScreen        → LengthToggle, ExamModeSwitch, StartButton
├─ TestScreen        → TestHeader(ProgressBar, Timer) , QuestionCard(ScenarioBlock, OptionList), NavBar
├─ ResultsScreen     → ScoreCard, DomainBreakdown, ReviewList, RestartButton
└─ HistoryScreen     → HistoryTable
```

**Storage:** `localStorage`, two keys — `ccarf:session` (written on every answer/navigation) and `ccarf:history` (append-only). Versioned under a `schemaVersion` field so a bank or model change can migrate rather than crash.

**Short bank:** if the bank has fewer than the requested count, use all of them and show an inline note on Home and Results ("60 requested, 109 available" / "30 of 30"). Sampling is domain-stratified so a 30-question test still covers all five domains proportionally.

## Open decisions — raise, don't assume

| Question | Recommended default |
|---|---|
| **Go back to a previous question?** | **Yes in practice mode, yes in exam mode.** The real exam allows review; blocking it adds frustration without realism. Answers stay editable until Finish. |
| **Skip a question?** | **Yes** — Next is always enabled. Unanswered scores as wrong and is flagged amber in the progress bar so it is visible before Finish. Forcing an answer teaches guessing, not knowledge. |
| **Refresh mid-test?** | **Resume.** Session is persisted on each action; on load, offer "Resume test / Discard". In exam mode the countdown keeps running off `startedAt`, so a refresh is not an escape hatch. |

## Decided: shuffled options vs. letter-based explanations

Every explanation addresses options by letter ("A is weaker because…"), so naive shuffling makes the review screen contradict what the learner saw.

**Resolution: shuffle for display, remap the letters at render.** The explanation's `A`–`D` are rewritten through `optionOrder` so the prose matches the layout on screen.

The rule that makes this safe: **persist in bank letters, convert only at the render boundary.** `selectedOptionId`, `correctOptionId`, scoring and history all stay in the bank's own lettering, so changing or removing shuffling later invalidates no stored data.

Verified on the current bank: each explanation references exactly four distinct letters, each as a bare standalone capital, with no article or label collisions — and a shuffle/remap round-trip reproduces all 109 explanations byte-for-byte. `validate_questions.py` now rejects a bare `A`–`D` used for anything other than an option reference — the one thing that would silently corrupt a remap.
