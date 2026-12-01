# Front-end design rules

Read this before any front-end change. These rules protect behavior that has broken before. Colors, spacing and component states are defined in [`design-tokens.md`](design-tokens.md).

Do not remove or override a rule here as a side effect of another change. If a request conflicts with a rule, say so and get the user's agreement first, then update this file in the same change.

## Answer options (`src/components/OptionList.tsx`)

This component renders the options both during a test and in **Review answers**, so every rule applies to both.

1. **Uniform border width.** Every state uses a 1px border on all sides. Draw the 3px left bar of the selected, correct and incorrect states as 1px border plus `shadow-[inset_2px_0_0_var(--<role>)]`. Never use `border-l-[3px]` or compensating left padding.
2. **No color transitions.** Do not add `transition`, `transition-colors` or similar to an option row.
   - *Why (rules 1 and 2):* in Brave, a thicker left border on a rounded, animating row intermittently painted a solid block of the border color over the selected option. The cause was not reproduced in tests; removing both stopped it.
3. **One background class per state.** Set the background only in `STATE_STYLES`, never in the row's shared classes.
   - *Why:* a shared `bg-surface` overrode the state tints in the generated CSS, leaving correct and incorrect options white.
4. **Hover only on unmarked options.** `hover:bg-tint-hover` applies only when the state is `default`, the answer is not revealed and the option is not disabled. Selected and revealed options keep their tint under the pointer.
5. **Option text stays selectable.** Never add `select-none` or `user-select: none`; users copy question and option text.

## Verifying a change to option styles

Unit tests do not check rendered CSS or painting. Check in a real browser, in light and dark themes:

- Select an option, then move the pointer away slowly and quickly. The whole row stays the light selected tint.
- Press **Check** on a wrong answer. The pick is light red and the correct option light green.
- Hover selected and revealed options. Their colors do not change.
- Drag across option text. It highlights and can be copied.
