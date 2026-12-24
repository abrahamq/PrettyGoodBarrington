# Decisions: the junk guy and Pack the Truck

Choices for `src/scenes/minigames/PackTruck.ts`. Choices for the whole game are in `DECISIONS.md`.

## The junk guy (2026-12-24, decided with Meghan)

1. **He is in town on Saturdays and Sundays,** by the cab of his truck. Meghan drew his sprite (`npc-junkman.png`), and the truck was drawn from her photos.
2. **One try a day, and it takes 30 game minutes,** like the other extras.
3. **He says the same three lines on every visit.** Meghan wrote them and approved the rest of his lines (`src/data/dialogue.ts`).

## Pack the Truck (2026-12-24, decided with Meghan)

1. **Fit a house full of junk into the truck.** Three pieces wait on the sidewalk. The player drags them in, in any order, and taps to turn them. A piece drops straight down, and can come out again if nothing is above it. When the truck leaves, anything above the red line falls off. The round is won only when nothing is left behind.
2. **Every load can be packed.** The game fills the bed first and then takes the pieces out (`src/logic/packTruck.ts`). The two dolls come every time.
3. **Four levels.** A win moves up one level for the next visit, and a loss or a quit repeats the level. The level stays through an eviction. The numbers are in `src/data/packTruck.ts`. Meghan tried them in a prototype and dropped its easiest level.
4. **Pay:** $10 in under 30 seconds, $7 in under a minute, $5 for any other full load, nothing for a loss. The $5 was Claude's suggestion.
5. **The clock stops while everything is in and under the line,** so checking the load before GO costs nothing.
6. **The pictures are painted PNGs** (`junk-*.png`, `pack-*.png`), so they can be redrawn. A piece must keep its size and shape.
7. **The end-of-day screen shows it as JUNK TRUCK,** on the line it shares with the other side jobs. The scene key is `PackTruck`.
