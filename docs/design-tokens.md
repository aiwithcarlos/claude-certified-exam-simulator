# Design Tokens — CCAR-F Exam Simulator

Editorial, warm-neutral, card-based. Font: **Inter** (SIL OFL), fallback `system-ui, sans-serif`. Every pair below is contrast-verified; see the table at the end.

```css
:root {
  --bg: #F3F2EF;        --surface: #FFFFFF;      --surface-sunken: #F7F5F1;
  --text: #1D2226;      --text-muted: #56606A;
  --accent: #0A66C2;    --accent-hover: #004182; --accent-on: #FFFFFF;
  --tint-selected: #EAF2FB; --tint-hover: #F0EFEC;
  --border: #E3E1DC;    --border-interactive: #767F88;
  --success: #1A6B3C;   --danger: #B3261E;       --warning: #A8490A;  --track: #E3E1DC;
  --correct: #1F7A33;   --correct-on: #FFFFFF;   --correct-tint: #E8F6EA;
  --incorrect: #b9121b; --incorrect-on: #FFFFFF; --incorrect-tint: #FBEAEA;
  --shadow-1: 0 1px 2px rgb(0 0 0 / .06), 0 1px 3px rgb(0 0 0 / .04);
  --shadow-2: 0 2px 8px rgb(0 0 0 / .08);

  --text-xs: .75rem; --text-sm: .875rem; --text-base: 1rem;
  --text-lg: 1.125rem; --text-xl: 1.375rem; --text-2xl: 1.75rem; --text-3xl: 2.25rem;
  --leading-body: 1.6; --leading-head: 1.25; --measure: 68ch;

  --sp-1:4px; --sp-2:8px; --sp-3:12px; --sp-4:16px;
  --sp-5:24px; --sp-6:32px; --sp-7:48px; --sp-8:64px;
  --radius-sm:8px; --radius-md:12px; --radius-lg:16px; --radius-pill:999px;
  --focus-ring: 0 0 0 3px var(--bg), 0 0 0 6px var(--accent);
}

:root[data-theme="dark"] {
  --bg: #121417;        --surface: #1B1F23;      --surface-sunken: #22272C;
  --text: #E8E6E3;      --text-muted: #A7B0BA;
  --accent: #70B5F9;    --accent-hover: #9CCBFB; --accent-on: #0A1016;
  --tint-selected: #17293A; --tint-hover: #232930;
  --border: #2A3138;    --border-interactive: #7D8893;
  --success: #7BD1A0;   --danger: #F2B8B5;       --warning: #F0B429;  --track: #2A3138;
  --correct: #45BF55;   --correct-on: #0A1016;   --correct-tint: #132A18;
  --incorrect: #F2726A; --incorrect-on: #0A1016; --incorrect-tint: #2C1416;
  --shadow-1: 0 1px 2px rgb(0 0 0 / .5); --shadow-2: 0 2px 10px rgb(0 0 0 / .6);
}
```

Mirror the dark block under `@media (prefers-color-scheme: dark)` guarded by `:root:not([data-theme="light"])`.

## Components — one rule each

| Component | Rule |
|---|---|
| **Button, primary** | `--accent` fill, `--accent-on` text, `--radius-pill`, `--sp-3`/`--sp-5` padding; one per screen. |
| **Button, secondary** | Transparent fill, 1px `--accent` border, `--accent` text; never two primaries side by side. |
| **Question card** | `--surface`, `--radius-lg`, `--shadow-1`, `--sp-6` padding (`--sp-4` under 640px), capped at `--measure`. |
| **Scenario block** | `--surface-sunken` inset, 3px `--accent` left rule, `--radius-md`; `--text-sm` on mobile, collapsible past 6 lines. |
| **Answer option** | Full-width row, 1px `--border-interactive`, `--radius-md`, min-height 48px; whole row is the hit target. |
| **Progress indicator** | `--track` bar with `--accent` fill plus "7 / 30" label; a `--warning` dot marks each skipped item. |
| **Timer chip** | `--radius-pill`, `--text-sm` tabular numerals; switches to `--danger` text under 5:00 in exam mode. |
| **Score display** | `--text-3xl` numeral over `--text-sm` `--text-muted` caption; never the only result signal. |
| **History table** | Rows on `--surface`, `--border` hairline dividers; collapses to stacked cards under 640px. |

## States (answer option)

`hover` `--tint-hover` · `focus-visible` `--focus-ring` · `selected` **`--tint-selected` + 3px `--accent` left bar + letter chip filled + `font-weight:600` + `✓` glyph** · `disabled` 60% opacity.

`hover` applies only to unselected options, so a selected or revealed option keeps its tint under the pointer. Option rows draw the 3px bar as a 1px border plus a 2px inset shadow and do not animate colour changes; a mixed-width border on the rounded row caused paint glitches in Chromium. Option text stays selectable.

**Selected never relies on colour alone** — the left bar (position), filled chip and check glyph (shape), and weight (typography) each carry it independently.

**Multiple-response questions** use checkboxes with the same option states. Once the required number is selected, the other options are disabled (60% opacity) until one is cleared, and the line under the form reports "1 of 2 selected". Check stays disabled until the selection is complete.

## Checking a selected answer (practice mode)

Pressing **Check** reveals the verdict in place. The revealed states reuse the selected state's grammar exactly — same tint, same 3px left bar, same filled letter chip, same weight — and change only the colour role and the glyph.

| State | Applies to | Role colour | Glyph |
|---|---|---|---|
| `correct` | every right option, always marked once revealed | `--correct` / `--correct-tint` / `--correct-on` | `✓` |
| `incorrect` | each of the learner's picks that is wrong | `--incorrect` / `--incorrect-tint` / `--incorrect-on` | `✗` |

Rules: nothing green or red renders before Check is pressed; the options lock on reveal, so a verdict cannot be used to change the answer; changing the answer beforehand clears any verdict; and **Check is never rendered in exam mode**.

Below the verdict sentence, an **answer feedback box** shows `Explanation:` and `Source:` (the question's `sourceHint`), separated by a blank line. It borrows the selected state's blue (`--accent` border with 3px left bar, `--tint-selected` fill). Web addresses in the source are underlined `--accent` links that open in a new tab. Option letters in the explanation are remapped to the displayed order.

**Review answers** (results screen) lists each question as a card: number and verdict, domain, scenario, question, the four options in their revealed states (green for the correct one, red for a wrong pick), the correct and chosen letters, then the same answer feedback box.

The glyph differs by shape (`✓` vs `✗`), a verdict sentence is announced in a live region, and each marked option carries sr-only text ("Correct answer", "Your answer, incorrect"), so the verdict never rests on colour alone.

**On the two brand colours:** `#45BF55` and `#b9121b` were specified, and each is used in the theme where it measures. `#45BF55` is 6.98:1 on the dark surface but only **2.38:1 on white**, so light mode uses `#1F7A33` (5.40:1). `#b9121b` is 6.63:1 on white but only **2.50:1 on the dark surface**, so dark mode uses `#F2726A` (5.83:1).

## Verified contrast

Body, muted, accent and warning text on every background they land on: **5.02–16.04:1** (AA needs 4.5). State-bearing borders, bars, rings, skip dots, verdict borders and progress fills: **3.63–9.90:1** (AA needs 3.0). Light and dark both clean, 0 failures across 56 checked pairs. `--warning` is `#A8490A` rather than a brighter amber because `#B45309` measured 4.49:1 as text on `--bg` — just under AA.
