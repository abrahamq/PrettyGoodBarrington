# Decisions: Doggone Pizza

Choices for `src/scenes/minigames/DoggonePizza.ts` that `docs/PLAN.md` does not cover. Choices for the whole game are in `DECISIONS.md`.

## First build (2026-12-24)

Items 1, 4, 5, 6, 11 and 12 are replaced by "The two-minute shift" below.

The source is a working HTML canvas prototype, the Claude artifact "Doggone Pizza". It replaces the plan's "Dough Toss" at Baba Louie's. The prototype file is not in `docs/mocks`.

1. **The game.** A side-scrolling platformer. A shift is three orders, one room each: the dining room, the kitchen, the cellar. The player collects three of each topping on the ticket and carries the pizza to the oven at the far end.
2. **Dogs.** A bite costs one of the four slices. A jump on a dog boops it. A tossed crust makes a dog stop and eat. The shepherd runs faster; the pup is small. With no slices left, the order is lost. A fall into a floor hatch costs one slice.
3. **Rules and numbers.** The rules are in `src/logic/doggonePizza.ts` (`stepRun`, a pure function, fixed 1/60 s step). The numbers and the three rooms are in `src/data/doggonePizza.ts`. They are copies of the prototype's values.
4. **Pay.** An order pays $1.00, plus 25 cents for each slice left, plus 10 cents for each topping beyond the ticket. A New Yorker's order pays two times that, and has a clock (60, 75, 90 seconds by room). The scene banks the pay when the pizza reaches the oven, so a later quit keeps it. These amounts are first guesses.
5. **A lost order.** TRY AGAIN starts the same room with the same customer. QUIT ends the shift with the pay so far. The shift counts as passed only with all three orders done.
6. **Shift time and access.** A shift takes 180 game minutes. Baba Louie's is open from the start: it is not in `JOB_ORDER`, and it is not a once-a-day game.
7. **Whole pixels at two scales.** The room is 320x180 and shows at 1.5 times the size of the 480x270 interface. While the scene runs, the game size is 960x540: the room camera has zoom 3 and the interface camera has zoom 2. The scene sets 480x270 again before it leaves.
8. **Room art.** `paintRoom` draws a room one time onto a canvas. The scene cuts it into textures at most 512 pixels wide, for phone graphics chips. The hills from the title screen show through the windows and move at a quarter of the camera speed.
9. **Touch.** Four buttons on the floor strip: left, right, TOSS, JUMP. They show only on a touch device. A thumb can slide between left and right.
10. **Not copied from the prototype.** The title screen and the character select. The game uses the save's character. The sound switch on the pause card changes the game's own Sound setting.
11. **Night report.** Baba Louie's has a line with the shops, after Bizen, every day. The end-of-day screen fits its rows to the space above the rent.
12. **Open questions.** The pay against the other jobs. A save field for progress (the three rooms are always the same). Play on a real phone.

## The two-minute shift (2026-12-24)

The source is the second version of the prototype and its spec, "Doggone Pizza design (2026-12-24)".

1. **The shift.** A shift is 2 minutes of orders. The clock runs only while the player can move. At 0:00 the order in hand ends with no pay. There is no TRY AGAIN: a lost order leads to the next order.
2. **Levels.** The player's level (1 to 3) selects the room: dining room, kitchen, cellar. Three pizzas delivered move the player up one level. The level and the count toward the next level are saved (`pizzaLevel`, `pizzaDelivered`). The player does not go down a level.
3. **New rooms.** The kitchen has belts that push the player and trays that move on rods. The cellar has old boards that break 0.6 seconds after a step and come back after 3.6 seconds. Some dogs live on a platform. Dogs are faster at each level (`dogsByLevel`).
4. **Pay.** A pizza pays $2, $3 or $4 by level, plus a tip: 50 cents for each slice left and 10 cents for each spare topping. A New Yorker doubles the tip only, and has a clock of 35, 45 or 55 seconds.
5. **Good shift.** 2 or more pizzas delivered, with the shift played to the end. A quit keeps the pay so far, but the shift does not count.
6. **Unlock order.** `JOB_ORDER` is SoCo, Coco's, Steam, Baba Louie's, GB Eats, Bizen. Two good shifts at Steam open Baba Louie's. `isOpen` is also true for a shop where the player was hired or worked, so a save with GB Eats or Bizen open keeps them.
7. **Shift time.** 240 game minutes.
8. **Night report.** Baba Louie's is a sixth row in the shops list, after Steam, with the pizza icon.
9. **Cards.** One card for each order. Its heading tells how the last order went. The first card and a level-up card wait for START. The other cards start after 2.4 seconds, or on GO.
10. **Not copied.** The title screen, the character select, the level buttons 1 to 3, the portrait layout, and the deeper floor on touch.
11. **Choices where the spec had an open question.**
    - GB Eats needs two good shifts at Baba Louie's for a new player.
    - New Yorkers use `newYorkerChance`, the same as the other shops: only Friday to Sunday, and only at the top level.
    - The lines for the pizza maker, and the new locked lines at GB Eats and Bizen, are placeholders.
    - There is no practice shift.
12. **Open.** Play on a real phone. The pay against the other jobs.
