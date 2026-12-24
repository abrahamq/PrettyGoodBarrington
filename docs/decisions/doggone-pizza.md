# Decisions: Doggone Pizza

Choices for `src/scenes/minigames/DoggonePizza.ts` that `docs/PLAN.md` does not cover. Choices for the whole game are in `DECISIONS.md`.

## First build (2026-12-24)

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
