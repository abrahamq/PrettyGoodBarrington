# Decisions: Scoop Stack

Choices for `src/scenes/minigames/ScoopStack.ts` that `docs/PLAN.md` does not cover. Choices for the whole game are in `DECISIONS.md`.

## Phase 3: Scoop Stack (2026-09-28)

1. **Numbers.** A scoop lands if it is within 7 px of the top scoop's current position. The stack topples at 20 wobble. The sliding scoop moves ±44 px at 60 px/s, plus 15 px/s for each scoop already stacked, and falls at 180 px/s. All tuning numbers are in `SCOOP_STACK` in `src/logic/scoopStack.ts`.
2. **Wobble settles over time** (2 per second). The plan did not say whether wobble goes down. With settling, the mockup's tip "Drop when the cone stops swaying" has a real choice behind it: waiting steadies the stack but uses up the 30 seconds.
3. **Sway.** Amplitude = wobble × 0.35 × (1 + 0.25 × scoops), at most 10 px, on a 1.4-second cycle. Higher scoops lean further, and a landing is measured against where the top scoop is at that moment.
4. **The fifth scoop can still topple the stack.** The topple check comes before the win check.
5. **Score** = 100 per scoop, plus 10 per whole second left on a win (at most 800). A score of 0, for example from quitting, is not saved as a best score, so the passport shows no score instead of 0.
6. **HUD at 8px.** Changes from `SoCo.dc.html`: no subtitle under SCOOP STACK; the flavor board shows swatches with marks instead of names, and a gold arrow points at the current flavor; the tip panel shows "NEXT: <flavor>" plus a tip that changes with the wobble; [B] QUIT and [A] DROP are stacked at the bottom right; the framed picture is gone (the HUD would cover it), and there is one lamp over the cone.
7. **Input.** A tap anywhere drops the scoop, and so do Space, Enter, Z, and A. Escape, Backspace, X, B, or [B] QUIT leave without a stamp.
8. **Ending.** A spill drops the missed scoop onto the floor; a topple tips the scoops toward the side the stack leans. A banner shows the result and score for 1.8 seconds, then the game returns to the street. Quitting also shows the scooper's "try again" line.
9. **New UI parts.** `src/ui/Button.ts` (primary and secondary styles from the mockups) and `src/ui/ProgressBar.ts` (the TIME bar).

## Scoop Stack orders (2026-12-13, issue #20)

1. **One customer per round, one order of five flavors.** The order is random and reads from the bottom scoop up. No flavor comes twice in a row, so the player picks again before every drop. `randomOrder` in `src/logic/scoopStack.ts` takes the random function, so tests give it a fixed one.
2. **The player picks the flavor.** A tap on a row of the flavor board picks it; so do Up/Down, W/S, and 1-4. The chalk box now goes around the whole row of the picked flavor. The first flavor on the board is picked at the start, and the pick stays after a drop.
3. **A wrong flavor that lands loses the run** (WRONG FLAVOR!), as a spill does. A scoop that is wrong and also misses counts as a spill. The wrong scoop earns no points.
4. **A falling scoop keeps its flavor.** A pick during the fall is for the next scoop, so a fast player can pick ahead.
5. **The STACK panel is now ORDER, and it shows the finished cone.** The panel is taller (160 pixels) and holds a picture of the cone as the customer wants it, at the size of the real one, so the player compares the two. A red arrow and the flavor's name sit beside the scoop that is wanted next, and move up as the stack grows. The tip panel reads "WANTS: <flavor>", and says PICK IT ON THE BOARD while another flavor is picked. The HUD scoop icons and three of their colors are gone; the picture uses the real scoop sprites.
6. **The display case is gone.** Its five tubs were boxes of flavor colors under the flavor board, and they looked like something to tap.
7. **Not done here:** a customer to look at, and more than one customer per round. Customers and New Yorkers come with the shift conditions of Phase 13.

## Scoop Stack shifts and levels (2026-12-17)

1. **A 2-minute shift of customers instead of one 30-second cone.** Meghan asked for Scoop Stack to be harder and to level up like Coco's Candy Shop, and for the shift to run on a 2-minute clock (3 minutes felt too long) rather than a set number of customers. Customers keep coming until the clock runs out; a cone still unfinished then pays nothing and doesn't move the level. 6 good cones stamp the passport; 3 good cones level the player up (Coco's needs 5 perfect bags), and 2 ruined cones in a row level them down, as at Coco's.
2. **More scoops per level, a flat 50¢ a scoop, and a neat bonus.** Orders grow from 3 scoops at level 1 to 7 at level 5, so bigger orders pay more. Meghan chose a flat 50¢ a scoop over a per-level rate, plus a bonus for good alignment: each scoop landing within 3.5 px (about a quarter of the landing tolerance) adds 10¢, or 25¢ from an NY visitor. A level-1 cone pays $1.50, the same as a perfect level-1 bag at Coco's at $1 a level.
3. **Patience per scoop instead of a 30-second clock.** Meghan set locals at 5 s per scoop ordered and NY visitors at 4 s, so bigger orders get more time. NY visitors come at Coco's odds (1 in 10), order one level up, and show their patience as a taxi-tape strip like Breakfast Rush's; locals get a teal strip in the same place.
4. **Big orders squeeze in the ORDER panel.** An 8-scoop order would run into the ORDER label at the full 13px step, so the picture's scoops step closer (down to 8px) for orders over 5.
5. **Stricter topple for 3 scoops.** Three landings can barely reach the usual topple wobble of 35, so a level-1 cone never toppled. A 3-scoop order now topples at 20, at Meghan's request.
6. **Score.** 100 points per matching scoop across the shift; the old time bonus went with the 30-second clock.

Update 2026-12-23: the good cones toward the next level now carry over between shifts. See "A level belongs to the character" in `DECISIONS.md`.

## One-minute shifts (2026-12-23)

Meghan asked for Scoop Stack shifts to last 1 minute instead of 2, like Coco's. Passing the shift now takes 3 good cones instead of 6, half as many for half the time. She also asked for slightly bigger hit boxes: a scoop now stays on if it lands within 13.5 px of the scoop below, up from 12.25 (about 10% more forgiving). The neat bonus window (3.5 px) and the topple and sway numbers are unchanged. A shift now takes 1 game hour on the day clock instead of 2 (`src/data/shiftTimes.ts`).

## First-shift hints (2026-12-23)

Meghan tried a practice cone with pop-ups and dropped it as too much. Instead, a small hand and a few words teach during the real first shift, until the player has worked one shift to the end:

1. Under the board, a hand points up at it: CHOOSE FLAVOR. The first customer is a local who doesn't start with vanilla, which is already picked.
2. In the same spot: TAP TO DROP, until a scoop has landed. The clock and the customer's patience wait for the first drop.
3. The hand points at the teal strip: CUSTOMERS WILL WALK OUT IF YOU DON'T FINISH THE ORDER IN TIME.
4. After the first finished cone the next customer is a New Yorker, and the hand points at the taxi tape: NEW YORKERS HAVE LESS PATIENCE.

The game holds still for 3 and 4 until a tap, or 7 seconds. `src/ui/HandSign.ts` draws the hand and the words, here and at Steam.
