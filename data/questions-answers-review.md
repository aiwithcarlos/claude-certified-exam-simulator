# CCAR-F Question Bank — Technical Review (verified against live documentation)

**Reviewed:** `data/bank-of-questions.json`
**Against:** `docs/exam-guide.md` **and** live Anthropic / MCP documentation, fetched 2026-11-12
**Bank state:** 109 questions (`arch-001`–`arch-109`) — was 100; 16 corrected, 4 re-keyed, 9 added
**Stance:** adversarial. Strengths are noted only where they bear on a finding.

---

## What changed in this pass

The first pass flagged a set of product claims as *unverified*. They have now been checked against the live docs. Results:

- **4 keyed answers were wrong** and have been re-keyed or rewritten in `bank-of-questions.json`.
- **12 further questions** had inaccurate option text, explanations, or `sourceHint`s corrected.
- **9 new questions** (`arch-101`–`arch-109`) were written to cover the nine guide objectives that had no question.
- **`docs/exam-guide.md` itself is wrong in seven places.** Because the generator skill treats it as source of truth, it will keep producing defective questions until it is corrected. This is now the most important item in the review.

All 109 questions pass every per-question check in `scripts/validate_questions.py` (required fields, A–D option ids, banned options, length giveaways, explanation coverage of all four letters, scenario length, letter share). The script itself is a *per-batch* validator — it expects exactly 10 single-domain questions — so running it against the whole bank reports three structural complaints that are artifacts of that design, not defects.

---

## Corrections applied to `bank-of-questions.json`

### Re-keyed — the live docs give a different correct answer

| Question | Was | Now | Why |
|---|---|---|---|
| `arch-024` | B | **C** | Keyed answer B claimed `allowed-tools` frontmatter could guarantee a workflow "cannot touch anything outside the notes directory". The skills doc says the opposite: *"It does not restrict which tools are available: every tool remains callable."* It is a **permission pre-approval** for the invoking turn — *"Tools Claude can use without asking permission during the turn that invokes this skill"* — and it scopes tools, never paths. No original option delivered the stated guarantee, so option C was rewritten to register a **PreToolUse hook** (skills do support a `hooks` frontmatter field) and the key moved to it. B now stands as the near-miss that embodies the real misconception, and the explanation rebuts it explicitly. |
| `arch-073` | A | **B** | Keyed answer A claimed `argument-hint` "prompts developers for required parameters". The doc says it is *"Hint shown during autocomplete to indicate expected arguments"* — display only. It does not prompt and does not block a skill invoked bare. Option B (instruct the skill body to stop and ask) was already the only workable answer; the key moved to it and the explanation now names A as the common misreading. |
| `arch-074` | D | **A** | The whole item rested on universal rules being unable to load from `.claude/rules/`. The memory doc says a rule file **without** `paths` frontmatter *"[is] loaded at launch with the same priority as .claude/CLAUDE.md"* — so the real fix is to drop the globs, not to move the rules back to CLAUDE.md. Option A was rewritten to that, and D survives as a workable-but-unnecessary alternative. The original rebuttal of A is still correct for *path-scoped* rules: *"A path-scoped rule loads when Claude uses the Read, Write, or Edit tool on a matching file."* |
| `arch-071` | B (text) | B (text fixed) | Key unchanged, option rewritten. `/memory` *"lists your CLAUDE.md, CLAUDE.local.md, and other memory file locations"* — locations, not loaded state. The doc names a different command for the diagnosis: *"To confirm the file loaded, run `/context all` in a session and check the list under **Memory files**."* Option B now says `/context all`. |

### Corrected in place — inaccurate wording, right answer

| Question(s) | Correction |
|---|---|
| `arch-021` | Explanation said `/memory` "reports which memory files are loaded". Changed to "lists where memory files live across user and project scopes". |
| `arch-022` | Keyed answer conflated two mechanisms: files in `.claude/rules/` auto-load (at launch, or on path match), so `@import`-ing them *selectively* from each package contradicts itself. Option D now says "topic standards files" without the `.claude/rules/` path. `@import` itself is confirmed: *"CLAUDE.md files can import additional files using `@path/to/import` syntax"*, max depth four hops. |
| `arch-023` | `context: fork` **confirmed** — *"Set to `fork` to run in a forked subagent context."* `needsHumanVerification` cleared. Its option-B rebuttal, which repeated the `allowed-tools` error, was corrected. |
| `arch-013`, `arch-093`, `arch-094` | The MCP spec defines `isError` and `structuredContent`; it defines **no** `errorCategory`, `isRetryable` or `retriable`. `sourceHint`s now say these are application-defined fields carried in the result, not protocol fields. `arch-093` changed `retriable` → `isRetryable` so the bank stops teaching two spellings. |
| `arch-096` | Option A claimed the agent sees MCP resources "without calling a tool". The Claude Code doc instead says *"Claude Code automatically provides tools to list and read MCP resources when servers support them"*, and resources are user-referenced as `@server:protocol://resource/path`. The unsupported claim was removed; the answer still stands on the catalog-publishing rationale. |
| `arch-097` | Explanation justified the answer with "tools from all configured servers are available together", which the doc does not state — tool search *"keeps MCP context usage low by deferring tool definitions until Claude needs them"*. Reworded to "Claude Code supports several configured servers in the same session". |
| `arch-029`, `arch-081` | **Confirmed, not changed.** `--json-schema` exists: *"Get validated JSON output matching a JSON Schema after the agent completes its workflow (print mode only)."* And parallel tool use: *"return one `tool_result` for each `tool_use` block, all together in the next user message."* `sourceHint`s updated to record the verification; `arch-081`'s hint no longer reads like an open question. |

### New risk found during verification

| Question(s) | Finding |
|---|---|
| `arch-016`, `arch-063` | Both key on `tool_choice` — forced selection and `"any"` respectively. The technique is documented and the keys are right, **but the tool-use doc now states that on Claude Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1 and Mythos 5.1, `any` and `tool` return a 400 error**, and that both are unsupported with manual extended thinking. A candidate implementing these answers on a current frontier model would hit an error. Both flagged `needsHumanVerification: true` with the restriction spelled out in the `sourceHint`. Keys left alone, since the objective is the guide's and the restriction is model-specific — but this needs a decision from whoever owns the exam. |

---

## `docs/exam-guide.md` was wrong in seven places

> **Status, 2026-11-12: all seven are now corrected in `docs/exam-guide.md`.** The table below is kept as the record of what each one said and what overrode it; the same list is in `data/exam-guide-conflicts.md`. The guide's header now states that it is source of truth for *scope* only, and that live documentation wins on product detail. The generator skill was rewritten to verify specifics against live docs before writing, so this class of defect should surface as a logged conflict rather than as a keyed wrong answer.

This matters more than any single question. The guide declares itself source of truth and the generator skill is instructed never to go outside it, so every one of these will regenerate as a defective question.

| Guide line | Claim | Live documentation |
|---|---|---|
| 198 | "Configuring `allowed-tools` in skill frontmatter **to restrict tool access** during skill execution" | *"It does not restrict which tools are available: every tool remains callable."* `allowed-tools` pre-approves permission for the invoking turn. The field that removes tools is **`disallowed-tools`**, which the guide never mentions. |
| 199 | "Using `argument-hint` frontmatter **to prompt developers for required parameters** when they invoke the skill without arguments" | *"Hint shown during autocomplete to indicate expected arguments."* No prompting, no blocking. |
| 186 | "Using the `/memory` command **to verify which memory files are loaded**" | `/memory` lists memory file *locations*. Loaded state is `/context all` → **Memory files**. |
| 316 | "The batch API **does not support multi-turn tool calling** within a single request" | The batch doc lists as batchable: *"Tool use, including all server tools (web search, web fetch, code execution, MCP connectors, advisor, and tool search)"* and *"Multi-turn conversations"*. The real constraint is narrower: a **caller-executed** (client) tool cannot run mid-request. |
| 147 | "tools from all configured MCP servers are discovered at connection time and **available simultaneously**" | Tool search is on by default: *"Only tool names and server instructions load at session start"*; MCP tools are deferred and discovered on demand. |
| 148, 155 | MCP resources "**to reduce exploratory tool calls**" | Not documented. Resources are referenced via `@server:protocol://resource/path`, and Claude Code *provides tools* to list and read them. |
| 124–125 | `errorCategory`, `isRetryable`, `retriable: false` presented as MCP mechanisms | The MCP spec defines only `isError` (execution errors), JSON-RPC `error` objects (protocol errors), `structuredContent` and `outputSchema`. None of those three names appear in the spec. |

**Also missing from the guide**, and worth adding since each is a legitimate exam-grade distinction: a rule file *without* `paths` loads at launch (this omission is what made `arch-074` wrong); the `--fork-session` CLI flag alongside the SDK's `fork_session`/`forkSession`; `disallowed-tools`, `paths`, `hooks`, `agent` and `background` skill frontmatter; `tool_choice: "none"`; the local/project/user MCP scope triple (the guide names only two); and the batch API's *"most batches finishing in less than 1 hour"* alongside the 24-hour expiry.

---

## Nine new questions for the uncovered objectives

Each fills an objective that previously had no question. All nine were written against the **live docs**, not the guide, wherever the two disagree.

| New | Domain | TS | Difficulty | Key | Tests |
|---|---|---|---|---|---|
| `arch-101` | 5 | 5.2 | easy | C | Asking for an additional identifier when a lookup returns multiple matches, instead of choosing heuristically. |
| `arch-102` | 5 | 5.3 | medium | B | Per-section coverage annotations marking which sources were searched and which were unavailable. |
| `arch-103` | 5 | 5.5 | hard | C | Calibrating a per-field confidence threshold against a labelled validation set rather than by intuition. |
| `arch-104` | 5 | 5.6 | medium | D | Rendering each content type in its natural form instead of flattening everything to prose. |
| `arch-105` | 5 | 5.1 | medium | B | Passing the complete conversation history when the session fits the window; the API is stateless. |
| `arch-106` | 4 | 4.5 | medium | A | The batch boundary — written around the **verified** constraint (a caller-executed tool cannot run mid-request), not the guide's overstated "no multi-turn tool calling". Option D is the overstatement, rebutted. |
| `arch-107` | 4 | 4.3 | easy | C | The `"other"` enum value plus a detail field for extensible categorization. |
| `arch-108` | 2 | 2.4 | medium | B | Several MCP servers coexisting in one session — phrased around reachability, avoiding the guide's unsupported "all definitions load at connection time". |
| `arch-109` | 3 | 3.1 | hard | D | Directory-level CLAUDE.md as the keyed answer; previously it appeared only as a rejected distractor. |

These were also written to **counter-cue** the giveaway documented below: three of the nine correct options contain an absolute ("every", "any", "whole"), one begins with "Keep", and the content-blind heuristic scores exactly chance (25.9%) across the nine.

---

## Findings still open

Severity: **High** = teaches something false or is unanswerable; **Medium** = defensible second answer, measurable cue, or coverage gap; **Low** = polish.

| Question | Issue type | Severity | Fix |
|---|---|---|---|
| *(bank-wide)* | giveaway | **High** | Absolute words appear in **17%** of correct options and **38%** of distractors; status-quo openers ("Keep", "Leave", "Continue") in 3% vs 12%. Combined content-blind elimination scores **37.8% against a 25% baseline**. Improved from 40.1% by the nine new items, but the 100 original questions are unchanged. The fix is a sweep: redistribute absolutes and status-quo framing so they appear in correct options at the same rate. |
| `arch-006` + `arch-040` | duplicate | **High** | Unchanged from the first pass. Same scenario shape (large multi-file diff → shallow findings late in the diff *and* a missed cross-file issue), same keyed answer, near-identical option wording, separated only by domain label. Rewrite `arch-040` around a distinct 4.6 objective — independent instance vs self-review — and leave the per-file + integration split to `arch-006`. |
| `arch-016`, `arch-063` | outdated | Medium | `tool_choice: "any"` and forced selection return **400 on current frontier models**. Flagged in-bank; needs an owner decision on whether the exam should still teach them unqualified. |
| `arch-100` | accuracy + multiple valid answers + giveaway | Medium | Premise is implausible: expanding an anchor outward from the 9th of 14 identical blocks eventually reaches file-position-unique text, so option A is excluded by stipulation rather than by mechanism. `Edit` also has a `replace_all` affordance the question never acknowledges, which makes option B less absurd than its rebuttal allows. Correct option is 34% shorter than the longest — the widest gap in the bank. |
| `arch-098` | precision | Medium | Keyed D ("user-scoped `~/.claude.json`") is correct, but the MCP doc documents **three** scopes, and **local** is the better fit for the scenario: local is *"the default"*, *"loads only in the project where you added it and stays private to you"*. For a server one developer is trying out in one project, local is the exact answer and user scope is merely adequate. Either tighten the scenario or add local scope as an option. |
| `arch-021` + `arch-071` | near-duplicate | Medium | Still adjacent topics in the same domain. Less of a giveaway now that `arch-021`'s explanation no longer teaches `arch-071`'s answer, but they should not be pooled together. |
| `arch-005` + `arch-085` | near-duplicate | Medium | Identical skeleton: third-party MCP server, quarterly release cycle, PostToolUse hook is the answer, near-identical "ask the owners" distractor. Only the payload differs. Re-site one. |
| `arch-078` | unstated assumption | Medium | Keyed A ("include the existing test files in the prompt") never addresses whether a *substantial* suite fits in context. |
| `arch-026` + `arch-075` | near-duplicate | Medium | Both plan-mode-vs-direct-execution in Domain 3 with the same keyed conclusion. The domain tests the boundary from one side only. |
| `arch-031` + `arch-067` | near-duplicate | Medium | Both 4.1, both keyed to "explicit categorical criteria", both rebutting confidence-based filtering. |
| `arch-003` + `arch-089` | near-duplicate | Medium | Both 1.3, both keyed D, both correct options phrased "as structured input". |
| *(15 questions)* | giveaway | Medium | `arch-004`, `-009`, `-011`, `-012`, `-015`, `-016`, `-020`, `-025`, `-031`, `-038`, `-042`, `-049`, `-064`, `-065`, `-095` are built on the guide's own worked examples, often verbatim (`extract_web_results`, `verify_fact`, `load_document`, `**/*.test.tsx`, the 4-hour/30-hour batch sum, the 97% figure). Rewards recall of the guide over judgment, and breaks the generator's own originality rule. |
| `arch-065` | giveaway | Medium | Reproduces the guide's worked calculation including all three numbers. Change the SLA and window so the arithmetic must actually be done. *(The underlying facts are confirmed: 50% discount, and batches "expire if processing does not complete within 24 hours".)* |
| `arch-063` | difficulty mislabel | Medium | Labelled `easy` but turns on a stated latency budget against an attractive classify-then-force alternative. Correct option is also 23% shorter than the longest. |
| `arch-094` | out-of-scope | Low | Per-item partial-failure outcomes are sound design but are not in task statement 2.2 — an extrapolation beyond the declared source of truth. |
| `arch-019` | ambiguity | Low | Keyed A presupposes the barrel module has been located and read, which is where option D begins. |
| `arch-097` | unstated assumption | Low | Assumes two servers coexist without tool-name collisions. Partly addressed by the reworded explanation; scope precedence (*"The entire server entry from that source is used; fields are not merged across scopes"*) applies per server entry, not across different servers. |
| `arch-004` | accuracy (overclaim) | Low | "the only way to reach a zero failure rate" — code gates have defects too. Soften to "the only mechanism without an inherent non-zero failure rate". |
| `arch-003` | implausible distractor | Low | Option B ("tell the synthesis subagent its memory persists between invocations") fails the "never absurd" bar. |
| `arch-035`, `arch-095` | explanation quality | Low | Both collapse two options into one clause ("A and D both…", "A and B both…") instead of addressing each by letter. |
| *(22 explanations)* | giveaway (conditional) | Low | 22 explanations label a specific option "the strongest distractor" / "the tempting near-miss". Harmless post-answer; a direct tell if the app ever renders explanations alongside options. |
| `arch-048`, `-061`, `-071`, `-081`, `-084`, `-088`, `-091`, `-094`, `-100` | giveaway | Low | Correct option ≥12% shorter than the longest, against a bank where spread is otherwise under 10%. |
| `arch-007` + `arch-087`, `arch-014` + `arch-046`, `arch-051` + `arch-081`, `arch-011` + `arch-091`, `arch-019` + `arch-099` | near-duplicate | Low | All defensible pairs testing genuinely different distinctions. `arch-007`/`arch-087` is a deliberate contrast pair. Keep, but do not pool adjacently. |

### Resolved since the first pass

`arch-022`, `arch-023`, `arch-024`, `arch-025`, `arch-029`, `arch-071`, `arch-073`, `arch-074`, `arch-081`, `arch-096`, and the `isRetryable`/`retriable` inconsistency. The whole "verify against current Anthropic docs" table from the first pass has been discharged — results are in the two correction tables above.

---

## Answers that still depend on an unstated assumption

| Question | The assumption |
|---|---|
| `arch-078` | That a "substantial" test suite fits inside the CI prompt's context budget. |
| `arch-100` | That `Edit` offers no replace-all affordance, and that no amount of outward anchor expansion disambiguates occurrence 9 of 14. |
| `arch-097` | That tools from two MCP servers coexist without name collisions or precedence problems. |
| `arch-019` | That the barrel module has already been located, making "list the names it re-exports" a cheap first step. |
| `arch-065` | That queueing delay and the processing window are the only contributors to end-to-end time. |
| `arch-063` | That the classification call in option B must be a *separate model* call rather than a cheap non-model classifier. |
| `arch-016`, `arch-063` | That the deployment model supports `tool_choice: "any"` / forced selection at all. Now flagged in-bank. |
| `arch-044` | That no handoff summary is required before escalation. |

---

## Distributions

### Answer letters (n = 109)

| A | B | C | D |
|---|---|---|---|
| 31 | 25 | 24 | 29 |

χ² = 1.20 (df 3, p ≈ 0.75) — no positional skew, slightly flatter than before the edits. **The answer leak in this bank is in option wording, not option position.**

### Difficulty

| easy | medium | hard |
|---|---|---|
| 22 (20.2%) | 55 (50.5%) | 32 (29.4%) |

Holds the 20/50/30 target after the additions. Labels remain less reliable than counts — see `arch-063`.

### Domain coverage

| Domain | Task statements | Questions | Share | Share if proportional to TS | Per TS |
|---|---|---|---|---|---|
| 1 — Agentic Architecture & Orchestration | 7 | 30 | 27.5% | 23% | 4.3 |
| 2 — Tool Design & MCP Integration | 5 | 21 | 19.3% | 17% | 4.2 |
| 3 — Claude Code Configuration & Workflows | 6 | 21 | 19.3% | 20% | 3.5 |
| 4 — Prompt Engineering & Structured Output | 6 | 22 | 20.2% | 20% | 3.7 |
| 5 — Context Management & Reliability | 6 | **15** | **13.8%** | 20% | **2.5** |

Domain 5 improved from 10 questions (1.7 per task statement) to 15 (2.5), but remains the thinnest and is still below its proportional share. Closing the gap fully needs about five more Domain 5 items; Domain 1 remains over-weighted.

### Task-statement coverage

| Domain | Counts | Thinnest |
|---|---|---|
| 1 | 1.1 ×4, 1.2 ×6, 1.3 ×6, 1.4 ×4, 1.5 ×5, 1.6 ×4, 1.7 ×3 | 1.7 |
| 2 | 2.1 ×4, 2.2 ×4, 2.3 ×4, 2.4 ×6, 2.5 ×3 | 2.5 |
| 3 | 3.1 ×5, 3.2 ×4, 3.3 ×2, 3.4 ×3, 3.5 ×4, 3.6 ×4 | 3.3 |
| 4 | 4.1 ×4, 4.2 ×4, 4.3 ×4, 4.4 ×3, 4.5 ×5, 4.6 ×2 | 4.6 |
| 5 | 5.1 ×4, 5.2 ×3, 5.3 ×2, 5.4 ×2, 5.5 ×2, 5.6 ×2 | 5.3–5.6 |

**No objective is now carried by a single question** — previously 5.3, 5.5 and 5.6 each had one, so a single defective item blanked an objective. 3.3 remains at two, and both still depend on the `.claude/rules/` mechanism, which is now verified.

---

## Duplicates and near-duplicates

Measured by raw sequence similarity over scenario + question (top pair 0.46) and IDF-weighted token overlap over scenario + question + correct option (top pair 0.286). **Lexically the bank is clean — no copy-paste.** The duplicates below were found by reading; the similarity scores understate them.

| Pair | Similarity | Verdict |
|---|---|---|
| `arch-006` / `arch-040` | 0.286 | **Rewrite one** — same problem, same answer |
| `arch-005` / `arch-085` | 0.269 | **Re-site one** — same skeleton, same mechanism |
| `arch-021` / `arch-071` | 0.233 | Separate in the pool (giveaway now fixed) |
| `arch-003` / `arch-089` | 0.222 | Keep, separate in the pool |
| `arch-026` / `arch-075` | — | Re-key one toward plan mode |
| `arch-031` / `arch-067` | — | Differentiate |
| `arch-051` / `arch-081` | 0.221 | Keep |
| `arch-007` / `arch-087` | 0.217 | Keep — deliberate contrast pair |
| `arch-014` / `arch-046` | 0.206 | Keep |
| `arch-011` / `arch-091`, `arch-019` / `arch-099`, `arch-002` / `arch-059`, `arch-062` / `arch-064` | ≤0.19 | Keep |

The nine new questions introduce no pair above 0.20 with any existing item.

---

## What I could not verify

1. **Pages were read at a point in time (2026-11-12) and several were truncated.** The batch-processing page was read to roughly 40k of 81k characters and the Claude Code MCP page to about 80k of 157k; parts of both came back as model-extracted summaries rather than verbatim text. Specifically unverified verbatim: the batch `custom_id` *purpose* wording, the `pause_turn` continuation note, and the MCP resources `@server:protocol://resource/path` reference format. The claims they support are consistent with the verbatim portions, but the exact wording is not confirmed.
2. **`docs.claude.com` now redirects** to `code.claude.com` (Claude Code) and `platform.claude.com` (API). Every `sourceHint` in the bank still says "Claude Code docs" / "Claude API docs" generically, which is fine, but any hard-coded URLs elsewhere in this project will need updating.
3. **The `tool_choice` 400-error restriction was read from the model-support table** on the tool-use page. I did not execute a request to confirm the error empirically, and the table may change per model release. This is the single finding most worth re-checking before acting on it.
4. **I did not re-derive the answer key from scratch.** I assessed whether each keyed answer is defensible and whether another option is *equally* defensible. A question whose keyed answer is merely second-best would not necessarily surface here.
5. **No psychometric data.** Difficulty labels, discrimination and distractor attractiveness cannot be assessed without learner response data. Difficulty-mislabel findings are judgment calls about cognitive load, not item statistics.
6. **Domain weighting is inferred.** The guide publishes no exam weightings, so the "proportional share" column uses task-statement count as a proxy.
7. **The Explore subagent's read-only nature** (relied on by `arch-026`, `arch-027`, `arch-075`) was confirmed only from this session's own agent roster, not from published documentation.
8. **I did not test the consuming web app** against the enlarged 109-item file beyond confirming it parses, that every item carries the full field set, and that option ids are always exactly A–D.
