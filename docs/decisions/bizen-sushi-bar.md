# Decisions: Bizen sushi bar

Choices for `src/scenes/minigames/SushiBar.ts`, decided with Meghan. The numbers and recipes are in `src/data/sushiBar.ts`, the rules in `src/logic/sushiBar.ts`. Choices for the whole game are in `DECISIONS.md`.

## Bizen sushi bar (2026-12-24)

1. **A game of memory and agility.** The ticket names a roll. The player lays its fillings from memory or from the recipe book, drags the mat up, and slices by eye, with no guide lines.
2. **Only the ticket, the book, the mat and the fillings are on screen.** No customers and no sushi chef.
3. **The recipe book covers the mat but not the fillings.** A tap on a filling closes it and still counts. The clock and the customer keep going while it is open.
4. **Five levels, 6 perfect rolls each,** not always in a row, so there is time to learn the recipes. Level 1: California, Spicy tuna and Daddy dragon, always 4 slices. Level 2: 4, 6 or 8 slices. Level 3: Yo-yo-ma-ma. Level 4: Godzilla, and regular customers get a patience strip. Level 5: Alaskan, and more New Yorkers on weekends.
5. **"4x" is the number of slices.** One order is always one roll.
6. **Pay.** $1.25 a roll, the same for every size. A perfect roll adds a $0.50 tip; a badly rolled or unevenly cut one adds $0.25. One wrong filling means no tip, two mean no pay. New Yorkers tip double. This is half of the first numbers: in Meghan's first playtest they paid about $60 in 2 minutes, starting at level 1, which would now be about $30 a shift.
7. **A bad roll shows a card** (TOO FAST! or TOO SLOW!) with a picture of it. The clock waits, and a tap closes it.
8. **Patience.** New Yorkers wait 10 s, and regulars 15 s from level 4, then the ticket flashes red 10 times over 5 s, with a thick bright red outline (3 thin dark flashes were easy to miss), and can still be served. Meghan set these after playing with 20 s and 28 s, which put no pressure on her.
9. **A shift is 2 real minutes and 5 game hours,** like Steam, so the last start is 5:30 PM. It was 3 minutes and 6 hours before the first playtest. The roll on the mat when time runs out can still be finished.
10. **The first shift teaches with a small hand and short captions,** no pop-ups, as at SoCo. The first order has no clock, and a bad roll gets another try. Then a New Yorker comes in (NEW YORKERS WANT THEIR ROLLS ASAP), and the shift starts with that order.
11. **The knife's handle faces the player,** with a slim blade, a red handle, and a shadow instead of an outline. Its tip makes the cut.
12. **Bizen opens after two good shifts at GB Eats.** A good shift there is 6 tipped plates, played to the end. PLAY AGAIN counts each shift. A good shift at GB Eats also gets the `win` line.
