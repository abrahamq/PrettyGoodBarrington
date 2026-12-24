# Decisions: Steam noodle bar

Choices for `src/scenes/minigames/NoodleShop.ts` that `docs/PLAN.md` does not cover. Choices for the whole game are in `DECISIONS.md`.

## Steam noodle bar (2026-12-20)

1. **A ninth stop that never stamps.** Steam is a hand-pulled noodle bar, added to `stops.ts` after the eight passport stops. Like Coco's it pays but never stamps, so the passport still counts 8. On the map it stands on the north side of Main Street between Coco's and GB Eats (see the downtown layout below): a narrow grey building, 5 tiles wide, with dark grey edges and roof, orange-shuttered upstairs windows, a white name board with orange letters, an orange scalloped band under the sign, one orange-framed noodle window and a reddish-orange door. The noodle cook (`npc-noodlecook`, orange shirt, black apron, white headband) stands in the door and offers a shift; after a full shift they name the pay (`NoodleShopResult`). The level starts at 1 every shift, so nothing is saved.
2. **The prototype is the source.** `docs/mocks/SteamNoodles.html` is the playable prototype every rule and number came from, tuned in playtesting on 2026-12-20. Its numbers are in `src/data/noodleShop.ts`.
3. **One step on screen at a time:** pull, pour, toppings, with a PULL → POUR → TOP tracker. One ticket at a time.
4. **Pull.** Tap while the dough is stretched tight (a black TAP shows) to double the strands; off the beat it snaps back to 1. There is no Done button: the noodles must reach 128 strands (silky), then drop into the bowl by themselves. The words THICK, MEDIUM, FINE, SILKY show progress instead of a count.
5. **Pour.** The Stardew-fishing-style hold mechanic: hold to push the jug right, let go and it drifts left, starting in the middle and drifting slowly at first. The bowl wanders the counter. 5 s of on-target pouring fills it; 85% or more on target is a clean pour, under 40% messy.
6. **Toppings.** The 8 ingredients sit in a row; a tap drops one straight down, and it lands only if the bowl, sweeping end to end at a steady speed, is under it. A miss can be dropped again. Three in and the bowl serves itself; there is no Serve or Toss button.
7. **Pay.** Every served bowl pays $1.50. All three right adds a $0.50 tip, $0.50 more for a clean pour, half for a messy one, double for a New Yorker. Out of time after the drop, the customer takes the bowl as it is: paid without a tip if two of three are in, otherwise nothing. Out of time while still pulling, they leave. Noodle fineness earns nothing extra: silky is required.
8. **Difficulty only in timing and the bowl.** Each level (every 3 perfect, non-messy bowls, up to 6) speeds up the pull rhythm, narrows its window, and makes the bowl faster and jumpier. Every customer has the same 56 s of patience. Weekday and weekend differ only in New Yorker odds (1 in 10, 1 in 3); with no days yet, every shift is a weekday.
9. **Sound** reuses Breakfast Rush's kitchen sounds: a pop for a good pull, a thud for a snap or miss, a sizzle when an item lands, the bell on serve.

Update 2026-12-23: the level and the perfect bowls toward the next one are now saved, so a shift no longer starts at level 1. See "A level belongs to the character" in `DECISIONS.md`.

## First shift (2026-12-23)

Meghan decided Steam needs no tutorial. One line per step is enough: TAP TO PULL NOODLES, PRESS AND HOLD TO KEEP BROTH IN BOWL, TAP TO ADD INGREDIENTS.

1. **Until the player has worked one shift to the end, the first bowl has no time limit.** Once a bowl is paid for, a hand points at the teal strip of a regular's ticket (BE MINDFUL OF CUSTOMERS' PATIENCE. FINISH BEFORE THEY LEAVE.), then at a New Yorker's (NEW YORKERS HAVE EVEN LESS PATIENCE.). The clock starts with that New Yorker's bowl.
2. **New Yorkers wait 45 s, regulars 56 s.** This replaces "every customer has the same 56 s" in point 8, so the message is true. It is about the same cut as at Scoop Stack (4 s a scoop instead of 5).
