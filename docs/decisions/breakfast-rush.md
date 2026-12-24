# Decisions: Breakfast Rush

Choices for `src/scenes/minigames/BreakfastRush.ts` that `docs/PLAN.md` does not cover. Choices for the whole game are in `DECISIONS.md`.

## Phase 4: Order Up! (2026-09-28)

1. **Cooking.** Only the side facing down cooks. Doneness comes from the total cooking time: rare at 3 s, medium at 6 s, well at 9 s. One side alone burns at 6 s, so burning always comes from one side. A well-done patty needs its one flip between 3 s and 6 s. A blinking "FLIP!" appears when the bottom side passes 4.5 s.
2. **Taps.** A tap on a grill spot does one of these: add a patty (empty spot), flip it (first tap), serve it to the oldest ticket (second tap), or toss it (burnt). With no ticket waiting, the patty stays on the grill. There is no drag-to-plate; the plan offered it only as an alternative to the second tap.
3. **Tips.** The right doneness pays $3 plus 50 cents per extra, times the share of patience left, rounded to a quarter. The wrong doneness pays $0, and the ticket is gone. Extras (cheese, fries) change only the tip. Tips are stored in cents (`save.tips`), so totals stay exact.
4. **Tickets.** The round starts with 1 ticket; a new one comes every 7 s, up to 3 on the rail. Each has 25 s of patience; when it runs out, the ticket leaves with no tip. Tickets come from a seeded random generator, so tests are repeatable; the game seeds it from the clock.
5. **Balance.** A near-perfect scripted player earned $39 in 90 s, so the $10 goal is forgiving. The tuning numbers are in `ORDER_UP` in `src/logic/orderUp.ts`.
6. **Result and tips.** `MinigameResult` has an optional `tips` (in cents), added to the saved total whether the round is won or lost. Quitting gives up the round's tips.
7. **HUD at 8px.** Changes from `GBEats.dc.html`: the title panel shows the tips and a round time bar (the mockup has no timer, but a 90-second round needs one), and no subtitle; tickets hang at slightly different heights instead of being rotated (rotation blurs pixel art); each ticket shows #, RARE/MED/WELL with a color swatch, extras icons, and a patience bar that goes teal, amber, then red; a gold strip marks the oldest ticket; each patty has a label (RAW, RARE, MED, WELL, or TOSS when burnt); the action button's label follows the selected spot ([A] ADD, FLIP, SERVE, TOSS); the spatula is left out.
8. **Keyboard.** Left and Right pick a grill spot, 1-4 act on a spot directly, and Space, Enter, Z, or A act on the picked spot. Escape, Backspace, X, or B quit.
9. **Shared UI.** `src/ui/Banner.ts` (the end-of-round banner, now used by both minigames) and `src/ui/Popup.ts` (rising text like "+$2.75"). `Button` gained `setLabel`.

## Breakfast Rush redesign (2026-12-13)

1. **Read the food, not a meter.** All cook bars, patience bars, and the round's tip line are gone. Doneness shows only in the sprites; toast that is down shows only as smoke.
2. **A bigger menu.** Bacon or sausage; three breads (white, whole wheat, pumpernickel since issue #28; first rye, sourdough, white), each not toasted, toasted, or burnt; eggs over easy, over medium, or over hard (raw is bluish white); and home fries from a two-basket fryer. One egg per plate.
3. **Three plates, served by dragging.** The SERVE button is gone. A finished plate is dragged into the serve pass along the bottom edge. The trash chute sits next to QUIT (a trash can since issue #28).
4. **Scoring.** Perfect: $3 tip. Wrong doneness: $1 tip. Anything burnt or one wrong item: no tip. Two wrong items: no pay. Nothing is sent back. A shift's result is plates served plus bonus tips. Undercooked non-egg items (raw meat or fries, wrong toast level) count like a poorly cooked egg; this is a guess, not settled.
5. **New Yorkers.** TO GO tickets with a taxi tape that ticks down over 35 s, then three red flashes and a walk-out. They tip $5 or $2. These numbers are first guesses; difficulty still needs tuning.
6. **Open question: the passport stamp.** The old rule was "serve 5 plates in 2 minutes". The new design has no plate target yet. Pick one before building the stamp.
7. **The mockup is a working prototype.** `docs/mocks/GBEats.dc.html` runs in the Design canvas's Play mode. Its script is a reference for the rules, not code to copy: the game's version belongs in `src/logic/breakfast.ts` with tests.

## Phase 9, part 2: Breakfast Rush (2026-12-13)

Plan: the Claude Doc "Breakfast Rush: build plan".

1. **Money is worked out but kept nowhere.** A shift pays $3 a paid plate times how good it was (perfect x1.5, wrong doneness x1.25, burnt or one wrong item x1, two wrong items $0), and New Yorkers pay double, like Coco's. The end box shows SHIFT PAY. The scene hands back `{ stopId: 'gbeats', passed: false, score }` with no `tips`, so there is no stamp and the saved tips don't change. The score is plates served, so the best score still goes up. This replaces the tip table in PLAN.md Phase 4.
2. **GB Eats lines.** The grill cook talks about breakfast, and both endings thank you for the shift, since `passed` is always false until stamps or pay exist.
3. **Timings from playtesting** (the first numbers were too hard): eggs 10 s a stage; bacon crispy 8-20 s; sausage browned 10-22 s; toast 8-20 s, with grey smoke for its last 4 s; home fries golden 10-30 s (the note said burnt at 20; 30 matches the golden range); a 3-minute shift with a red time bar in the last 30 s; the New Yorker flash is 5 s. A scripted player who cooks one plate at a time serves about 5 plates.
4. **New Yorker odds follow Coco's:** 1 in 10 Monday-Thursday, 1 in 3 Friday-Sunday, by the in-game weekday (`weekdayName` in `src/logic/clock.ts`). The first three tickets are always the prototype's, with a New Yorker third.
5. **Tap targets.** Seven prototype hit boxes were smaller than 24 game pixels. Each grows to at least 24x24 around its center, and the closest center wins where grown boxes overlap (`src/logic/breakfastTargets.ts`).
6. **No ticket tilt and 8px text.** Tickets hang at 0, 2 and 1 px down instead of rotating. All text is Press Start 2P 8px; the title panel drops its subtitle and shows PAY and SERVED on two lines, and stamps show the word and the pay on two lines.
7. **Rules the prototype left open.** A ticket that shows a stamp, or whose New Yorker is leaving, takes no plate. Food keeps cooking in the hand and stops on a plate. A walked-out ticket's plate keeps its food for the next order. QUIT goes back to the street; the end box has PLAY AGAIN and DONE.
8. **Art is generated.** `npm run art:breakfast` reads the prototype's SPR table and its first SVG and writes `src/art/breakfast.ts`, plus the colors it needs into a marked block of SCENERY (named after where they are first used, such as `kitchen12`). Run it again after the mock changes.
9. **Look changes from playtesting,** made in the design canvas first and copied into `docs/mocks/GBEats.dc.html`: the toaster is 20 px shorter so the smoke can be 28x40; white oil flecks appear on bacon, sausage and home fries once they are ready and spray past them, at 3 frames a second when ready, speeding up to 16 just before they burn, then staying at 16 (`sizzleFrame`).
10. **Sound,** made with Web Audio in `src/audio/kitchenSounds.ts`: a sizzle when food goes on the griddle or in the fryer, a click when a slice goes down, a pop when it comes up, the serve bell, and a thud in the trash.
11. **Order Up! is gone,** with its scene, rules, art, tests and textures. `formatDollars` moved to `src/logic/money.ts` and the random generator to `src/logic/random.ts`.
12. **Plates are not tied to tickets** (changed after playtesting). A served plate goes to the open ticket it fits best: the best result, then a New Yorker, then the order that has waited longest (`matchTicket`). A plate that fits nothing goes to the order that has waited longest, as no pay, never to a New Yorker ahead of it. While a plate is held, its ticket lights up gold. The plate number tags and the ON PLATE tab are gone.
13. **Not built yet:** `MinigameShell`, and keyboard cooking (the keyboard only quits, and plays again from the end box).

## Breakfast Rush: toast and trash (issue #28, 2026-12-16)

1. **Three breads in one cartoon shape.** White, whole wheat and pumpernickel replace rye, sourdough and white. Every slice is the classic cartoon slice (a rectangle with a wider rounded cap), 22x20, so only color tells breads apart: wheat and pumpernickel have specks. Each loaf on the shelf is its plain slice seen face on, with three slices stepping back behind it. The loaves can't be taller: the order tickets hang just above that shelf.
2. **The mock is still the source.** The new slices, loaves and can were drawn as pixel grids and written into `docs/mocks/GBEats.dc.html` (the SPR table and the backdrop SVG), then `npm run art:breakfast` regenerated `src/art/breakfast.ts` and the palette block, so the mock stays the source.
3. **Bigger toast hit areas.** Each loaf's box is its whole share of the bread shelf, edge to edge, from y 74 down to the toaster (46x44, was 44x24). Each toaster slot owns a 30-pixel column from y 118 to 190: with the slice up, the top half takes the slice and the bottom half pushes the lever; with the slice down, the whole column pops it. Bread drops onto an empty slot anywhere in its column.
4. **A trash can, not a chute.** The black chute is gone. A 38x52 steel trash can sits between the third plate and QUIT, and its hit box is that whole stretch of counter (318, 200, 78x70).
5. **Griddle shelf order.** Left to right: sausage tray, bacon pack, egg carton, so the meat sits over the meat rows and the eggs over the egg spots. Their hit boxes moved with them.

## Breakfast Rush: practice order (2026-12-23, issue #42)

1. **A practice order, not a text box.** Meghan rejected the first version, a HOW TO PLAY box with ten lines of text. The player now cooks one real ticket (egg over easy, crispy bacon, toasted white, home fries) in the real kitchen, one step at a time. The rules are in `src/logic/breakfastTutorial.ts`.
2. **Everything on, then everything plated,** in Meghan's order: the ticket alone; then a pop-up and a move each for toast, eggs, bacon (its pop-up shows sausage too) and home fries; the toast smokes at once; toast and egg onto the plate; the burnt bacon into the trash and a new strip on; home fries, then the good bacon onto the plate; serve. One food at a time was tried and had too much waiting.
3. **Look, then do.** Pop-ups have red arrows from each stage to the next and no circles (Meghan, 2026-12-23). On the ticket, a red arrow points at the food the step is about. Circles are only for the kitchen: a red circle marks the next thing to press, where a hand shows the tap or drag.
4. **It can't go wrong.** Only the circled thing answers, ready food waits, the kitchen stands still behind a pop-up, and there is no time limit. The practice pays nothing and does not count as a served plate.
5. **The first bacon burns the moment the egg is picked up** (Meghan), which teaches the trash. The toast smokes and the egg is ready as soon as the potatoes are in, so there is no wait there. Practice food cooks 2.5 times as fast as in a shift.
6. **Shown until the player has a best score at GB Eats** (at least one plate served in a real shift), so the save needs no new field. SKIP or S leaves it, and PLAY AGAIN never shows it.
7. **Then a New Yorker, alone** (Meghan). Their ticket joins on the right while the first is stamped, and slides left when it leaves. A pop-up says they are impatient but tip well and will walk out. The player cooks the order with no circles, at full speed, against the 40-second tape. Served or not, the real shift follows.
8. **Fixed on the way.** The title panel is 61 px tall again, so it no longer covers the potatoes. A slice popped up early keeps the seconds it has toasted; before, it went back to 0 (or to 8 once toasted) when pushed down again.

## Breakfast Rush: the ticket rail (2026-12-23, issue #55)

1. **The leftmost ticket has always waited longest** (Meghan). When one leaves, the others slide left and the new order comes in from the right edge. Before, a new order took the place of the one that left.
2. **Regulars have no patience meter until level 4** (see levels, below).

## Breakfast Rush: New Yorker patience (2026-12-23)

1. **40 seconds, up from 35** (Meghan). An over hard egg takes 30 of them, so that order is meant to be the hard one.
2. **A flashing ticket can still be served,** for the full pay, during its 5 seconds of red. Before, it took no plate.

## Breakfast Rush: levels (2026-12-23)

Meghan's plan. The numbers are in `BREAKFAST.levels` in `src/data/breakfast.ts`. New Yorkers follow the same odds as in every shop (`src/data/newYorkers.ts`): 1 in 10 Monday to Thursday, 1 in 5 Friday to Sunday, and 1 in 3 Friday to Sunday at the top level, which is all that level 5 changes.

| Level | Tickets | Eggs | Bread | Regulars wait | New Yorkers wait |
|---|---|---|---|---|---|
| 1 | 2 | over easy | white, wheat | forever | 40 s |
| 2 | 3 | + over medium | white, wheat | forever | 40 s |
| 3 | 3 | + over hard | + pumpernickel | forever | 40 s |
| 4 | 3 | all | all | 45 s | 35 s |
| 5 | 3 | all | all | 45 s | 35 s |

1. **3 tipped plates in a row reach the next level.** A plate without a tip, an unpaid plate or a walk-out starts the row again. A level is never lost.
2. **The level and the row carry over** between shifts (`breakfastLevel` and `breakfastTips` in the save), like the other games. The practice order doesn't count.
3. **"Rye" in the plan is whole wheat,** which replaced rye in issue #28.
4. **The first three tickets are no longer fixed.** They follow the level like the rest.
5. **From level 4 regulars have a teal tape** in the same spot as the taxi tape. Like New Yorkers, they flash red for 5 more seconds, can still be served, and then walk out. A regular who was already waiting when level 4 came keeps no tape.

## Breakfast Rush: pumpernickel crust (2026-12-23)

1. **Pumpernickel has a 2-pixel dark crust in one flat color,** and the other breads keep their 1-pixel outline (Meghan; a 3-pixel crust with an outline and shading was tried and looked ugly). Plain pumpernickel and toasted whole wheat were too close in color to tell apart. The slices, the toaster and the loaf on the shelf all have it; it is drawn in the mock, which stays the source.

## Breakfast Rush: $2 a plate (2026-12-24)

1. **A paid plate pays $2 instead of $3,** at Meghan's request. The multipliers are the same, so a perfect plate pays $3, or $6 for a New Yorker. It goes with the shorter days ("Shorter days" in `DECISIONS.md`).

## Breakfast Rush: toast and serving (issue #91, 2026-12-24)

1. **Every order wants its bread toasted** (Meghan). Tickets no longer ask for plain bread. A slice served plain still counts as poorly cooked: a smaller tip.
2. **A bigger place to serve.** A plate is served when it is let go from 6 px above the pass down, as far right as the trash can, and also past the left and bottom edges of the game. Before, only the 24 px strip counted. An iPad has a black bar below the game, so a finger that slid into it sent the plate back. The pass looks the same.
3. **Bigger plate hit boxes** (Meghan). Each plate takes a press or a drop from 8 px above its old box to 10 px below it, where serving starts, and the three sit edge to edge from the left edge of the game to the trash can. The plates, outlines and practice circles look the same.
