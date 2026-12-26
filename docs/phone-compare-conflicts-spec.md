# Phone layout spec: This or that and Resolve conflicts

Status: built (DECISIONS #179 to #181). Where the build differs from this page, #181 says how. Phone only (below 640 px, Tailwind `sm`). Desktop and
tablet stay as they are.

Wireframes (current state and proposals): the "Pairwise phone wireframes" canvas, boards
"This or that: proposed" and "Resolve conflicts: proposed".

## Why

On a phone today, answering one "this or that" question means scrolling. The header, list
bar and step rail take about 250 px, the title block another 190 px, and the two pair
cards are about 460 px each, stacked. The second "Choose This Pair" button is two screens
down. This is the most repeated action in the app.

Resolve conflicts has the same stacked cards, plus reorder rows with 22 px arrows and a
28 px drag grip.

## Goal

- Both pairs of a question, and every way to answer it, fit on one phone screen (390 × 844,
  Safari bars showing, so about 660 px of page).
- Every control is at least 44 px tall.
- One conflict fits on one screen.

## Not in this change

- Desktop and tablet layouts.
- "Make a specific comparison" mode. Only the way to reach it moves.
- Rank, Final list and the other pages, except the shared list bar (part 1).
- The engine, the questions asked, and what an answer means.

## Part 1: one-row list bar (all four list steps)

Today: a list bar that wraps to two or three lines, then a step rail that scrolls sideways.

On phones these become one 54 px row (built, DECISIONS #179):

- Left: a back arrow to the dashboard (44 px, labelled "Back to dashboard" for screen
  readers) and "List 1". The list name and the "last saved" chip are not shown on phones.
- Right: the four steps as numbered circles. Only the current step shows its name. A done
  step shows a check. Each step is 44 px tall; the ones without a name are 36 px wide, so
  the row fits a 360 px phone.
- "Versions" leaves this row on phones. It is already on the Final list toolbar and the
  dashboard.

This row is used by Rank, This or that, Conflicts and Final list, and by Map and Versions
(where no step is current).

## Part 2: compact pair card

A new phone-size variant of the pair card: `PairCompact` in
`apps/web/src/components/pair-compact.tsx` (built, DECISIONS #180).

What it shows, top to bottom, about 140 px tall:

1. Partner 1: avatar, short program name (17 px, bold), "Name · City, ST" (12 px), and
   "#rank · Tier" at the right.
2. The distance chip (band and miles).
3. Partner 2, same as line 1.

Rules:

- No mini map and no full program name on the card.
- Tiers follow the existing private-tiers rule: a hidden tier is not shown.
- A "No Match" side reads "No Match".
- Long short names wrap to a second line; they are not cut off.

**Show details.** One toggle under the answer buttons, "Show maps and full names", expands
both cards to today's large card. The choice is remembered on the device. It is a separate
control, not a tap on the distance chip, because the whole card is already a button and a
button inside a button is not allowed.

## Part 3: This or that

Top to bottom on a phone:

1. Header (unchanged) and the one-row list bar.
2. Title row: "This or that" (22 px) and a 44 px "?" button. The "?" opens "How to answer
   these" (the same five points) in the existing help panel. The block is no longer on the
   page, so it no longer opens by default for the first five answers.
3. One line: "Imagine you were offered both. Tap the pair you’d rather match into."
4. List confidence as one thin line: label, bar, "62% · 14 answers". It does not change as
   you scroll. Tapping it shows the full sentence that is on the page today, including the
   "your list is in good shape" and "resolve conflicts" messages.
5. Question notes, when there are any (partner answered this one, saved for later, a harder
   one), as one short line each.
6. Card, "or" divider, card.
7. Answer row: "Too Close to Call" (full button, takes the spare width), "Later" (was "Come
   Back to This Later"), flag (icon toggle, labelled "Flag to discuss together"), undo
   (icon, labelled "Undo last answer", only after an answer this session). All 44 px.
8. "Show maps and full names" and "Make a Specific Comparison" as two 44 px text buttons.
9. Below the fold: "Flagged to discuss" and the note about answers, as today.

### Tapping a card

- The whole card is one button. Its accessible name is "Choose this pair: X and Y".
- A tap saves the answer at once. The chosen card fills for about 300 ms, then the next
  question appears.
- Every answer shows a toast: "Saved. Undo". Undo removes the answer and brings the
  question back. This uses the existing undo action and the existing 6 second toast.
- "Too Close to Call" and "Later" show the same toast.
- While an answer is saving, both cards and the answer row are dimmed and ignore taps, so
  a double tap cannot answer the next question by accident.
- Plain click handling only. No custom touch handling, so the browser keeps telling a
  scroll from a tap.

### Height budget (390 px wide)

| Block                          | Height |
| ------------------------------ | ------ |
| Header                         | 44     |
| List bar                       | 52     |
| Title row, prompt, confidence  | 120    |
| Two cards and divider          | 310    |
| Answer row                     | 44     |
| Gaps and padding               | 80     |
| Total                          | 650    |

A question note adds about 24 px. Two long program names add about 22 px each.

## Part 4: Resolve conflicts

One conflict per screen.

1. Header and the one-row list bar.
2. Title row: the conflict's title ("Put these pairs in order", "Which would you rather?",
   "Decide this one together"), a "1 of 2" counter, and "Next" and "Back" (44 px) when
   there is more than one. Resolving a conflict moves to the next one.
3. One line of explanation.
4. The conflict itself (below).
5. "Exceptions you’ve made (2)" as one closed row at the bottom. Tapping opens the list
   that is on the page today.

"Back to Questions" is removed on phones. Step 2 in the list bar goes to the same place.

The order of conflicts stays as it is today, including "the move you just made" first.

### Put these pairs in order

- Row: position number, the two short names stacked, the distance as a line of text under
  them, then an up arrow and a down arrow, 44 px each.
- No drag grip on phones. For three to five rows, arrows are enough. Keyboard reordering
  stays. Dragging stays on desktop.
- "This order sets aside 1 answer" is one summary line in plain words. Tapping it opens the
  detailed lines shown today. It updates as rows move.
- "Save This Order" is full width, directly under the summary. The existing "Saved your
  order. Undo" toast stays.

### Disagreements and second looks

- The two pairs use the compact card from part 2, tap to choose, with the "or" divider.
  They are not wrapped in a second padded card.
- "Too Close to Call" is a full-width button under the cards.
- A tap saves at once and shows an Undo toast, the same as This or that.

**New work:** there is no undo for these choices today (only for saved orders). It needs a
new action that puts the conflict back as it was. If that turns out to be hard, the
fallback for this page only is: tap to select, then a "Confirm" button.

### Empty state

Unchanged: "No conflicts" and "Go to the Final List".

## Accessibility

- Cards are real buttons, reachable by keyboard, with a visible focus ring.
- Icon-only buttons have labels.
- The chosen-card fill is not the only signal: the toast says what was saved.
- With "reduce motion" on, the fill and the question change happen without animation.
- Toasts are announced politely (already true).

## Decisions

| Decision                                        | Choice                                    |
| ----------------------------------------------- | ----------------------------------------- |
| Tap the card to choose, no button               | Yes                                       |
| Undo toast after every answer                   | Yes                                       |
| "Too Close to Call"                             | Stays a full button                       |
| List confidence                                 | One thin line, no change on scroll        |
| Mini map and full names on phone cards          | Off, behind "Show maps and full names"    |
| List bar and step rail                          | One row on phones, all list steps         |
| Conflicts                                       | One per screen, arrows only for reorder   |
| Where the phone layout starts                   | Below 640 px                              |

## Build order

Each step is one small PR.

1. One-row list bar on phones.
2. Compact pair card, with "Show maps and full names".
3. This or that: new phone layout, tap to choose, undo toast.
4. Conflicts: one per screen, 44 px arrows, summary line, full-width save.
5. Conflicts: tap to choose with undo for disagreements (new action and database test).

## How we know it works

- A Playwright check at 390 × 664: on This or that, both cards and the answer row are
  inside the screen without scrolling.
- The existing phone test (`apps/web/e2e/layout.spec.ts`) still passes: no page is wider
  than the screen, in light and dark.
- A test that tapping a card saves one answer, and Undo removes it.
- A test that two fast taps save one answer, not two.
- No control on these two pages is under 44 px tall on a phone.
- Try it on a real iPhone and a real Android phone before merging step 3.
