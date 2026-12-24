# Decisions: Coco's Candy Shop

Choices for `src/scenes/minigames/CandyShop.ts` that `docs/PLAN.md` does not cover. Choices for the whole game are in `DECISIONS.md`.

## Coco's Candy Shop (2026-12-13)

1. **Coco's replaces Town Hall.** It stands on Town Hall's lot on Main St, pink with white trim, and takes `townhall`'s place in `stops.ts`, so there are still 8 stops. Nothing else on the map moves. (Map change: PR #17. In the same PR, SoCo becomes tan, black and white.)
2. **No passport stamp.** A shift never stamps. Stamps go away in Phase 14 anyway.
3. **Pay is worked out and shown, and goes nowhere.** Nothing banks it until money and days are in the save (Phases 11–12). It is in cents: $3 × the order's level, ×1.5 for a perfect bag, $0 when upset.
4. **No days yet.** The HUD always says Monday, so every shift is a weekday shift: 8 customers, 1 in 10 an NY visitor. There is no NEXT DAY; the end screen goes back to the map. The weekend numbers (10 customers, 1 in 3) wait for Phase 13.
5. **Levels still move.** 5 perfect bags up, 2 upset in a row down, 1–6 for the player, 7 for NY visitors only. The level is saved between visits.
6. **Every jar tap is final.** There is no Empty Bag button. This answers the spec's open question.
7. **The ×n count stays.** A small count by the bag shows how many candies have gone in.
8. **No patience cue for now.** Filling the bag has no time limit.
9. **Keyboard: a cursor over the jars.** Arrow keys move a highlight over the 2×5 jars and A drops a candy. There are no number-key shortcuts.
10. **Rules first.** `src/data/candyShop.ts` holds every number, `src/logic/candyShop.ts` the rules, with tests in `tests/candyShop.test.ts`. Time is passed in (`updateCandyShop(state, deltaMs)`), so tests play a whole shift without a clock. Orders and NY visitors come from a seeded generator, now shared in `src/logic/random.ts` (moved out of `orderUp.ts`).

## Coco's Candy Shop: steady timing, tap to start, 2-minute shift (2026-12-17, issue #38)

1. **The pop-up time is 4.0 s at every level.** It used to shrink from 4.0 s to 1.6 s. Bigger orders make the levels harder; the candy counts and doubles are unchanged. (Two customers at once from level 4 was tried and dropped.)
2. **A jar tap hides the order.** Tapping a jar (or pressing A) while the bubble shows ends the pop-up time at once, and that tap counts as the first candy.
3. **A shift lasts 2 minutes, not 8 customers.** Customers keep coming until the shift clock passes 2:00; then no one new walks in, but the customer at the counter is served (filling a bag has no time limit, so a bag is never cut off). The HUD shows the time left counting down in place of GUEST n/8, red for the last 30 seconds. Point 4 of the first Coco's entry (8 customers a shift) no longer applies.
4. **Layout.** The shift clock and the pay moved to one panel in the top right corner (TIME 1:59 over PAY $0.00); the bottom left is empty now. The counter (with the bag, register and glass) sits 16 pixels lower than in the mockup, and the window and its awning move down 16 and grow 16 taller, so the order bubble has more room above the customer.

## Coco's Candy Shop: 1-minute shift (2026-12-23)

1. **A shift lasts 1 minute instead of 2,** at Meghan's request. With the clock at 1 real second a game minute (issue #45), that is 1 game hour of work. The customer at the counter is still served when time runs out.
2. **The time turns red for the last 15 seconds,** not 30, which would be half the shift.
3. **A bag pays $0.50 × the level of its order,** down from $1, at Meghan's request. A perfect bag still pays 1.5 times that, so the tip is halved too: a perfect bag pays $0.75 at level 1 and $4.50 at level 6. In her playtest a 2-minute shift paid $50 to $60, about five times as much per minute as Scoop Stack.

## Coco's Candy Shop: the shift ends at 0:00 (2026-12-23, issue #44)

1. **The shift ends when the clock reaches 0:00.** Before, the customer at the counter was still served and a bag had no time limit, so the game sat at TIME 0:00 until the player filled the bag. The issue calls that broken. This replaces point 3 of the issue #38 entry and the last sentence of point 1 of the 1-minute entry.
2. **A bag that is not full pays nothing and does not move the level,** the same rule as an unfinished cone at Scoop Stack. A bag that is already full is still scored, then the shift ends.
3. **The shift length and the pay are not changed here.** The 1-minute shift and the $0.50 a level came from the entry above. A first version of this change had a 90-second shift.

## Practice bags (2026-12-23)

Before the first shift worked to the end, the player fills two practice bags that pay nothing (`src/logic/candyTutorial.ts`). The only guide is text on the front of the counter: Meghan took out the pop-ups, the red circle and the hand. The first customer wants three candies, with no time limit, and a wrong jar shows the order again. Then a New Yorker orders four by the real rules. SKIP leaves the practice.
