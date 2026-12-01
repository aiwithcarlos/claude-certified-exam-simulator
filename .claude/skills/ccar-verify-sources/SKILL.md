---
name: ccar-verify-sources
description: Verify questions in the CCAR-F bank (data/bank-of-questions.json) against live official Anthropic documentation, append the supporting doc link to each sourceHint, and remove questions whose answer cannot be verified. Use whenever the user asks to verify, fact-check or audit the bank's questions or answers, add or refresh official documentation links, find broken sourceHint links, or check newly generated questions. Built to keep subagent token cost low.
argument-hint: "[count | all | ids | domain | links]"
---

# Verify question sources

For each question, prove the keyed answer from the live official docs, put the link at the end of `sourceHint`, and remove questions that cannot be proved. To write new questions, use `ccar-questions-bank` instead.

## Why it is shaped this way

Subagent tokens are the cost. So scripts do everything that needs no judgment (selecting, batching, checking links and quotes, editing the bank), one reviewer judges each question once, and a second opinion is bought only where it can change an outcome.

| Step | Who | Token cost |
|---|---|---|
| Select pending questions, batch by domain | script | none |
| First review, 8 questions per subagent | Sonnet subagents | main cost |
| Check URLs, anchors, verbatim quotes | script | none |
| Second review: failures plus 1 in 10 passes | Sonnet subagents | small |
| Edit bank, write report | script | none |

## Arguments

`$ARGUMENTS` selects the scope. Empty means the next 20 unlinked questions.

| Argument | `plan` flags |
|---|---|
| a number, e.g. `40` | `--limit 40` |
| `all` | `--limit 0` |
| ids, e.g. `arch-011,arch-012` | `--ids arch-011,arch-012 --limit 0` |
| part of a domain name | `--domain "Tool Design"` |
| `links` | run only the free link check below, then stop |

If the selection is more than 40 questions, tell the user how many subagents it needs and get their go-ahead before spawning any.

## Workflow

Run from the repository root. `SKILL=.claude/skills/ccar-verify-sources`, `BANK=data/bank-of-questions.json`, and `RUN` is a **new, empty** directory outside the repository (the session scratchpad). Use absolute paths in subagent prompts.

Keep your own context small: act on the scripts' printed output. Do not read batch files, result files, cached pages or the bank.

1. **Plan** (an already linked question is skipped, so repeated runs resume where the last one ended):
   ```bash
   python3 $SKILL/scripts/verify.py plan --bank $BANK --run $RUN
   ```
   If it selects 0 questions, say so and stop.

2. **Warm the cache** once, so parallel reviewers do not each download the 70 MB of docs text:
   ```bash
   python3 $SKILL/scripts/docs.py --cache $RUN/cache search "agentic loop" > /dev/null
   ```
   A warning here means search is degraded: stop and tell the user, since reviewers would spend far more tokens.

3. **First review.** For each `batch-N.json`, spawn one `general-purpose` subagent with `model: "sonnet"` and `effort: "medium"`, at most 3 at a time. The prompt is only this, since the instructions live in the file:
   > Read `<abs SKILL>/references/reviewer.md` and follow it. Skill directory: `<abs SKILL>`. Input: `<RUN>/batch-N.json`. Output: `<RUN>/first-N.json`. Cache: `<RUN>/cache`.

4. **Check** (writes `review-N.json` for whatever needs a second opinion):
   ```bash
   python3 $SKILL/scripts/verify.py check --run $RUN --stage first
   ```
   If questions are `missing` or a result file is unreadable, send that subagent one follow-up to fix its file, then check again.

5. **Second review.** Only if review files were written. Spawn one fresh subagent per file, same settings and prompt, with input `review-N.json` and output `second-N.json`. Use new agents, never a first-pass one: the point is an unanchored opinion. Then:
   ```bash
   python3 $SKILL/scripts/verify.py check --run $RUN --stage second
   ```

6. **Apply**:
   ```bash
   python3 $SKILL/scripts/verify.py apply --bank $BANK --run $RUN
   ```
   If it prints `STOP` (over 30% would be removed), show the user the ids and ask. A high rate often means a fetch problem or a reviewer being too strict.

7. **Confirm** with `pnpm test` and `git diff --stat`. Do not commit or push unless asked: a push to `main` deploys the app.

## How outcomes are decided

| Reviews | Result |
|---|---|
| First passes (and audit, if drawn, agrees) | link added, `needsHumanVerification: false` |
| Reviewers disagree, or the only proof is a Cookbook page | link added, `needsHumanVerification: true` |
| Both reject | **removed** |
| Fetch error, missing result, or second review fails the script check | unchanged, picked up next run |

If the user wants disputed questions removed too, add `--remove-disputed` to `apply`.

Never override a verdict yourself or hand-edit links: an unchecked link defeats the purpose. Explanations are reported, not edited. `docs/exam-guide.md` is not a source here; live docs win.

## Free link check

Finds links that have gone stale, without any subagent:

```bash
python3 $SKILL/scripts/verify.py links --bank $BANK --run $RUN
```

Report the broken ids and offer to re-verify them with `--ids`.

## Final report

Tell the user, briefly: counts of verified, disputed, removed and skipped; each removed and disputed id with its one-line reason (from `$RUN/report.md`, the one file worth reading); explanation issues that are plainly factual errors; how many questions remain unlinked; and the subagent tokens used, per question. Copy removed questions' ids into the report, since `$RUN/removed.json` is temporary (git keeps the originals).
