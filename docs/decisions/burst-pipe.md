# Decisions: the handyman and Burst Pipe

Choices for `src/scenes/minigames/PipeBurst.ts`. Choices for the whole game are in `DECISIONS.md`.

## The handyman (2026-12-24, decided with Meghan)

1. **He is in town on Tuesdays and Thursdays, at all hours.** He stands on the sidewalk by the left windows of GB Eats. `src/data/schedules.ts` lists who is out on which days; anyone not listed is out every day. On his days off his tile is free to walk on. This is the first of the people who come on certain days.
2. **Meghan drew his sprite** (`npc-handyman.png`), so there is no code-drawn version.
3. **He says the same three lines on every visit.** Meghan chose the wording. His other lines are drafts.
4. **One try each visit.** It is used up when the round starts, like the other once-a-day extras, and takes 30 game minutes. The last start is 10:00 PM. His "too late" line leaves out "come back tomorrow", because he will not be there.

## Burst Pipe (2026-12-24, decided with Meghan)

1. **Tap the leaks.** Leaks open at 15 pipe joints. A small one takes 1 tap. Left alone, it turns into a big one, which takes 3 taps and floods faster. The water rises while anything leaks and drains when nothing does. Reaching the fuse box loses the round; lasting 45 seconds wins it.
2. **Four levels.** A win moves up one level for his next visit, and a loss or a quit repeats the level. The level stays through an eviction, like the others. The numbers are in `src/data/pipeBurst.ts`. Meghan tuned them by playing a prototype.
3. **How hard each level is.** The share of rounds lost by a scripted player who taps every 0.85 seconds: about 18%, 33%, 53% and 79%. After the first version, Meghan asked for 1.5 times these shares at every level. Level 4 was already at 71%, so it is 1.5 times as hard for a quicker player (every 0.75 seconds: 20% became 31%).
4. **Pay:** $10 if the water stayed low, $7 for any other win, nothing for a loss.
5. **The end-of-day screen has a BURST PIPE line only on his days.** The rows move closer together to fit it.
6. **Keyboard.** Arrow keys or WASD move a gold frame between the joints, and Space, Enter, or Z taps.
