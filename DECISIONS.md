# Decisions

Choices that `docs/PLAN.md` does not cover. Each entry says what we chose and why.

## Phase 0: Scaffold (2026-09-27)

1. **Scaffold source.** We copied the official `phaserjs/template-vite` (JavaScript) repo. `npm create @phaserjs/game@latest` downloads this same template, but it needs interactive answers that an automated shell cannot give. We removed the demo scenes, the demo images, and `log.js`. `log.js` sent a usage ping to `gryzor.co` on each dev and build run.
2. **Node 22.12.0, pinned in `.nvmrc`.** Vitest 5 needs Node 22.12 or later. We installed it with nvm for this project only. The global default stays on Node 20.14.0. The deploy workflow reads the same `.nvmrc`.
3. **Vite 8, not the template's Vite 6.** Vite 8 works with Vitest 5 and with `vite-plugin-pwa` 1.3 (needed in Phase 7).
4. **No terser.** The template used terser to minify. Vite's built-in minifier does the same job, so the dependency list stays inside the allowed packages.
5. **One `vite.config.ts`.** The template had separate dev and prod configs. One file is easier to read, and Vitest reads the same file.
6. **Phaser in its own build file.** Phaser is about 1.4 MB. In its own file, the browser keeps it cached when only game code changes.
7. **Palette format.** `PALETTE` holds `'#rrggbb'` strings for text styles. `colorNumber(name)` returns the `0xrrggbb` number that Phaser Graphics needs. TypeScript rejects an unknown name at compile time. At run time an unknown name (for example, one read from JSON) throws an error.
8. **Page background.** `src/style.css` repeats the `ink` hex code, because CSS cannot import `palette.ts`.
9. **Map script output.** `npm run build:map` writes a blank 60x24 grass map with the four planned layers. `npm run build` does not run it, so edits made in Tiled stay. The tileset points to `public/assets/tiles.png`, which does not exist yet. Phase 2 must write that PNG, so Tiled can show the tiles.
10. **Boot scene draws a 1-pixel frame.** It is a temporary check that the canvas is 240x160 and scales crisply. Phase 1 replaces it.
11. **Deploy is local only for now.** The repo is private, and GitHub Pages needs GitHub Pro for a private repo. The workflow is committed but not pushed, and Pages is off. Because of this, the Phase 0 check "the deployed URL loads on my phone" is not done yet. Use `npm run dev -- --host` to test on a phone.
12. **The plan lives in the repo.** `docs/PLAN.md` holds the full build plan, so each new work session can read it.
13. **TypeScript instead of JavaScript.** Abe asked for TypeScript after the JavaScript scaffold was done, so we converted it. Details:
    - **TypeScript 6.0, not 7.0.** 7.0 is the new native compiler. Vite's own TypeScript starter (`create-vite` 9.2) still uses 6.0, so we follow it.
    - **`strict` is on.** `strictPropertyInitialization` is off, as in the Phaser TypeScript template, because scenes set their fields in `create()`, not in the constructor.
    - **Imports use the `.ts` extension**, as in Vite's starter, so each import names the real file.
    - **`npm run build` runs `tsc` first.** Vite and Vitest do not check types, so a type error stops the build (and the deploy) instead.
    - **`scripts/build-map.js` stays JavaScript.** Node 22.12 runs `.ts` files only with an experimental flag, and type-checking Node scripts needs `@types/node`, which is not on the allowed list.

## Phase 1: Title screen, scene flow, saving (2026-09-27)

1. **Mockups folder.** The mockups are in `docs/mocks/`, not `docs/mockups/` as the plan first said. We kept Abe's folder name and changed the plan.
2. **Text sizes.** The mockup SVGs use game pixels, but the mockup HTML text does not (for example, 20px CSS is 5 game pixels). All text uses Press Start 2P at 8px, and the logo uses 16px, so each glyph pixel lands on a game pixel.
3. **Tagline on two lines, without the dark box.** At 8px the tagline is 304 pixels wide, wider than the 240-pixel screen. VT323 is 243 pixels wide at 16px, and its glyph pixels blur at smaller sizes. So the tagline takes two lines. A 1px ink shadow replaces the box, so the text does not cover the sun.
4. **Extra mockup colors.** The sunset, mountains, and skyline use colors that are not in the 17-color palette. They are in `SCENERY` in `src/palette.ts` with names, so no hex codes appear anywhere else.
5. **Placeholder art is painted one pixel row at a time.** Phaser's `generateTexture` draws with the Canvas 2D API, which blurs diagonal edges (the church steeple). `src/art/svgPath.ts` turns the mockup paths into rows of whole pixels, so every edge stays crisp. The mockup paths are copied as-is.
6. **PRESS START comes first.** The mockup shows PRESS START and the menu together. Both do not fit at 8px, so the first key or tap hides PRESS START and opens the menu. Phase 5 can unlock audio on that same first tap. The menu opens on the key or tap *release*, so the same press cannot also pick a menu item.
7. **Menu input.** Tapping a menu row picks it at once. Escape or Backspace goes back. Rows are 12 game pixels tall (48 screen pixels at 4x).
8. **New Game over an existing save asks first.** One wrong tap on a phone must not erase progress. Continue is disabled (grey) when there is no valid save.
9. **Settings are stored apart from the save** (`msq-settings`), so "Reset save" does not turn the sound back on.
10. **Save details.** The stop `id` is also the stamp id. `lastPosition: null` means "start at the map's start point". `loadSave` replaces missing or broken values with new-game defaults, and it ignores a save from a newer game version. Two browser tabs share one save; the last write wins.
11. **The save in play lives in Phaser's registry** (`src/state/session.ts`), so every scene can read it.
12. **Placeholder Overworld.** A 15x10 grid of grass with a box for the player. Arrows, WASD, or a tap move one tile, and each step writes the save. MENU or Escape goes back to the Title menu. Phase 2 replaces it.
13. **Streets in `stops.ts`.** SoCo and the Triplex are on Railroad St; GB Eats, Baba Louie's, and Town Hall on Main St; the Mahaiwe on Castle St; the Co-op on Bridge St; the River Walk on River St. Change them in that one file if they are wrong.
14. **Panels need WebGL.** Phaser's NineSlice works only in WebGL. `AUTO` picks WebGL on every phone we target.

## Phase 2: Overworld and dialogue (2026-09-27)

1. **Grid movement.** The player moves one whole tile per step (200 ms), like early Pokémon, instead of using a physics engine. Tap-to-walk uses a breadth-first path search on the same grid (`src/logic/grid.ts`), so it always goes around blocked tiles.
2. **The map script is TypeScript.** `scripts/build-map.ts` runs with Node's `--experimental-strip-types` flag, so it shares the tile art and map code with the game. It writes `tiles.png` with Node's built-in zlib. `scripts/node.d.ts` declares the few Node functions it needs, instead of adding `@types/node`. This replaces Phase 0 decision 13 (the script stayed JavaScript).
3. **Tile art lives in one place** (`src/map/tileset.ts`). The game paints the `tiles` texture from it at startup, and `build:map` saves the same art as `public/maps/tiles.png` for Tiled. Each tile has a `blocks` property in the Tiled tileset, and the game reads blocking from the map JSON, so edits made in Tiled keep working.
4. **Map layout.** 60x24 tiles. Main Street is rows 13-16; Railroad Street goes north at columns 30-33 (the Triplex and SoCo are up it); Castle Street is a lane at the west end (the Mahaiwe); Town Hall, Baba Louie's, and GB Eats face Main Street; Bridge Street goes south to a bridge, with the Co-op on the river; the River Walk boardwalk runs along the Housatonic, and its ranger stands on a small pier.
5. **Two extra object layers.** Besides `interactables`, the map has `zones` (rectangles named with the street for the HUD label; the first match wins, and MAIN ST covers the rest) and `labels` (where the building name boards go).
6. **Building names come from `stops.ts`.** Each stop has a short `sign` (for example "BABA LOUIE'S"), and the game paints the name board at runtime. Dialogue writes `{soco}` instead of a name, and `fillNames()` fills it in. A test fails if a business name is typed straight into dialogue.
7. **Doors.** A door tile blocks movement. Walking into it opens the shopkeeper's dialogue (once per bump, so holding the key does not reopen it), and the shopkeeper stands in the doorway. Signs and other NPCs need the action key or a tap, so walking past them does not interrupt you.
8. **HUD at 8px.** The mockup's HUD text is smaller than 8px, so it was simplified: the clock reads "SAT  2:40PM" (no date), the stamp count is the stamp icon plus "3/8", and the location panel has no subtitle.
9. **Dialogue layout.** 3 lines of 27 characters per page, typed at 40 characters per second. Choices appear in a small menu above the right end of the box, not inside it: at 8px, "LET'S SCOOP" does not fit in the mockup's side column.
10. **Clock.** `dayMinutes` counts game minutes since midnight of day one (a Saturday); the game starts at 2:00 PM. The tint fades over 30 game minutes at 6:00 AM (night to day), 5:00 PM (day to golden hour), and 7:30 PM (golden hour to night). The save is written after every step and every 5 game minutes.
11. **Minigame placeholders.** Until phases 3-5, the Scoop Stack, Order Up!, and Curtain Call scene keys run a placeholder with WIN, LOSE, and QUIT. A loss still records the best score; a stamp is never taken away.
12. **Passport button.** Until Phase 6, `[P] PASSPORT` shows a dialogue with the stamp count.
13. **On-screen d-pad.** Off by default, turned on in Options, stored as `dpad` in `msq-settings`. It adds an A button for talking. It hides while dialogue is open. Replaced by the joystick (2026-11-05).
14. **Small choices.** Escape goes back to the Title menu (a desktop shortcut). The player's facing is kept in memory across a minigame, not in the save. NPCs draw above decor, so shopkeepers show in front of their door art.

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

## Phase 5: Curtain Call (2026-09-30)

1. **Music made in code.** "Opening Night" is played by a small Web Audio synthesizer (`src/audio/synth.ts`): drums from noise and pitch sweeps, triangle-wave bass and chords, and a square-wave lead. No recordings or existing songs; see `CREDITS.md`. The chords follow a common I-vi-IV-V pattern (C, Am, F, G).
2. **The chart drives the melody.** Every chart note plays a lead note at the same moment (lane picks the chord tone: left root, down third, up fifth, right octave), so the notes you tap are the melody you hear and cannot drift apart. A test checks this for every note.
3. **The chart.** `src/data/charts/openingNight.json`: 112 BPM, 68 notes on whole beats from beat 8 to beat 104 (about 56 seconds), no two notes closer than one beat, no chords. Bars 0-1 are a drum count-in with clicks. The file follows the plan's format (`bpm`, `offsetMs`, `notes: [{ beat, lane }]`), plus a `title`.
4. **Timing.** Song time comes from the AudioContext clock. A tap is timed from its browser event timestamp, moved onto the audio clock, so a late frame does not make a tap late. Great is within 50 ms, Good within 100 ms (configurable in `CURTAIN_CALL.windows`); a note more than 100 ms late is a Miss. A tap with no note in reach does nothing (no penalty).
5. **Calibration.** The offset (`audioOffsetMs` in `msq-settings`, -300 to +300 ms) is added to the latency the browser reports (`baseLatency + outputLatency`, where available). Positive means the player hears the music late, so notes are drawn and judged that much later. Options > CALIBRATE opens a metronome screen: tap along, and USE sets the offset to your average (rounded to 10 ms), or nudge it with -10 and +10.
6. **Scoring.** Great 100 points, Good 50. Applause starts at 50%: +4 per Great, +2 per Good, -8 per Miss, kept between 0 and 100. The show ends 2 seconds after the last note, and 60% applause wins. A tick on the applause bar marks 60%; the bar turns teal above it.
7. **Controls.** Left, Down, Up, Right, or D, F, J, K. On touch, each lane is a tap zone, and the two outer lanes stretch to the screen edges for thumbs; the scene allows 3 fingers at once.
8. **Audio unlock.** Phaser unlocks Web Audio on the first touch, click, or key press on the page, which is the Title screen's PRESS START. If Web Audio is not running when a song starts, Curtain Call plays silently on the page clock instead, so it never freezes.
9. **HUD at 8px.** Changes from `Mahaiwe.dc.html`: the title panel reads CURTAIN / CALL with no subtitle; score and combo are stacked on four lines; the applause panel sits at the bottom left, next to [B] QUIT.
10. **Placeholders removed.** All three minigames are real now, so the Phase 2 placeholder scene is gone.

## Leaderboard (2026-09-30)

1. **A Rails API in `server/`.** You asked for Ruby on Rails. It is API-only (`rails new --api --minimal`), with SQLite, in this repo so one commit can change both sides. The plan's "No server" rule now says the game must work fully without it. Design: `docs/superpowers/specs/2026-09-30-leaderboard-design.md`.
2. **Names, no login.** The first SUBMIT asks for a name and the server returns a secret token, stored in `msq-leaderboard` apart from the save, so RESET SAVE keeps the name. Only the token's SHA-256 digest is stored on the server. If the server no longer knows the token (for example, after a database reset), the game forgets it and asks for a name again.
3. **Ranking.** Most stamps, then most tips, then the earliest to reach that score. Scores only go up. SUBMIT is manual, so nothing is sent unless the player asks.
4. **Self-reported scores.** A determined person can post fake numbers with `curl`. Value caps (8 stamps, $1000 in tips), a rate limit (10 per minute per IP), and removing rows by hand are the defense. That is enough for a hometown game.
5. **Port 3030.** The game looks for the server on the page's host at port 3030, unless `VITE_LEADERBOARD_URL` is set. Port 3000 was already taken on this computer by another Rails app, which then got the game's requests.
6. **5-second timeout.** On this Mac, a request to a LAN port with nothing on it hangs instead of failing (the firewall drops it), so without a timeout the screen would say LOADING forever.
7. **Name picker keys.** Arrow keys and Enter work the letter grid. Typing a letter jumps the cursor to OK, so typing a name and pressing Enter sends it. Space types a space (it does not pick, unlike in menus); Backspace deletes; Escape goes back. Names are 3-10 characters; the game checks this before it sends, and the server checks again.
8. **Layout.** The board shows 10 rows of 10 pixels (the stamp icon is 10 pixels tall). Status messages sit on a dark strip, because the title backdrop's road has yellow dashes behind them. The title menu moved up to y 88 to fit LEADERBOARD.
9. **One gem added: `rack-cors`.** The game and the API run on different ports, so the browser needs CORS headers. The plan's dependency rule covers npm packages; this is a Ruby gem that the Rails template already lists, commented out.

## Character Select (2026-09-30)

1. **Three boys, no names.** NEW GAME (after the erase confirm, if there is a save) opens Character Select. The player picks one of three boys: 5 years old, 11, or 15. The screen shows no names or ages, only the heading WHO'S PLAYING?. The pick changes only the walking sprite.
2. **One frame size.** Each boy stands at his own height inside the same 12x16 frame: 11, 14, and 16 pixels. The map, collision, and tap targets did not change. The 15-year-old is as tall as the adult NPCs.
3. **Looks.** 5: fair skin, light brown eyes, mousey brown hair, 4-pixel-wide red Mickey Mouse tee (a 4x3 ink Mickey head), 1-pixel legs. 11: mid-tan skin, brown eyes, dark brown hair over the ears, 6-pixel-wide teal tee, 2-pixel legs. 15: fair skin, blue eyes, blonde hair, 4-pixel-wide navy tee, long arms, 1-pixel legs 4 pixels long. The teal and navy shirts are placeholder choices. The side views have no arm: a 1-pixel arm read as a stripe on the shirt.
4. **Widths.** A playtest asked for the boys 20% skinnier. Each body lost 1 pixel per side, so the boys are 6, 8, and 6 pixels wide, down from 8, 10, and 8. 20% of 8 is 6.4; it rounds to 6, because an odd width cannot stay centered in the 12-pixel frame. The 15-year-old's hair lost its side tufts, so his head is no wider than his body.
5. **Save.** The save has a `character` field. A save from before this phase has no such field, so it loads as the 11-year-old. The version stays at 1, because the loader already fills in missing fields.
6. **Textures.** Three spritesheets (`player-five`, `player-eleven`, `player-fifteen`) replace `player`. Boot makes all twelve walk animations once, because animations belong to the whole game.
7. **Controls.** Left/Right move the gold arrow, and the chosen boy walks in place. Space, Enter, Z, or A starts; Escape, Backspace, X, or B goes back to the Title menu, and the old save stays. On touch, the first tap on a card chooses that boy, and a second tap (or `[A] GO`) starts. Boys who are not chosen keep their real colors: a grey tint made their skin and hair look wrong.

## Character sprites (2026-09-30)

1. **Characters are PNGs you can paint.** `npm run export:sprites` (`scripts/export-sprites.ts`) saves the player sheets and NPC frames from `src/art/people.ts` as PNGs in `public/assets/sprites/`. Boot loads them, and a loaded image wins over the placeholder, so a pixel edit made in Aseprite, Piskel, or LibreSprite shows in the game. You asked to edit a character by painting it. Phaser Editor v5 cannot do that: it has no pixel-paint tool, and its Scene Editor shows only image files, not art drawn in code.
2. **Trade-off.** The PNGs now replace `people.ts` for characters, so code edits to that art no longer show in the game. To go back to code art for one character, delete its PNG and run `npm run export:sprites`.
3. **The script never overwrites a file that exists**, so a re-run cannot erase your painting. `build:map` is different: it overwrites `tiles.png`. Painted art takes longer to make again than a Tiled edit.
4. **One drawing path.** `drawPlayerSheet` and `drawNpc` moved into `people.ts`. The game draws with them on a Graphics object, and the export script draws with them on a pixel buffer, the same way the tileset works (Phase 2 decision 3).

## Jack and Trim the GB (2026-10-02)

1. **A side game, not a ninth stamp.** Jack mows the lawn at the east end of the map, north of Main Street, beside the GB hedge with a flagpole between the letters. Talking to him ("Help me trim these bushes?") offers Trim the GB. It earns no stamp, so the passport stays at 8 and the leaderboard does not change. The save keeps the best score in a new `sideBests` field (`src/data/sideGames.ts` lists the side games). Older saves load with no side-game scores; the version stays at 1.
2. **Jack is painted only, and stands still.** His art is `public/assets/sprites/jack_sprite.png`, two 20x22 frames stacked. Boot loads it as a spritesheet, and the map shows only the top frame (a playtest asked for no animation; the PNG did not need editing). He is bigger than the 12x16 NPCs, so every NPC is now drawn centered on its tile with its feet on the tile's bottom row; the 12x16 ones land exactly where they did before. He blocks one tile, and his art hangs over its edges. If the PNG is missing, he is not drawn (there is no code placeholder).
3. **The map hedge is 6x3 tiles.** A playtest asked for it 3 times bigger than the first 2x1 version. Its 18 tiles (`hedge0x0` to `hedge5x2`) are cut from one 96x48 picture, made from the minigame's own letter shapes, squeezed to 65% wide and 50% tall, so the map and the minigame show the same GB. The flagpole (2 tiles) and flag stand between the letters, as in the minigame. Three trees on that lawn were removed to make room. New tiles are added at the end of the tileset, so the older town tiles keep their ids; `tiles.png` grew to 128x144. The hedge is also a sign you can read. On a phone-sized view, the HUD covers the flag when you stand next to Jack; it is decoration only.
4. **You trim the edges.** A playtest asked to trace the outline of the letters, not their middle. The hedge is every pixel within 7 pixels of each letter's middle line; guide points sit about 2 pixels apart on its edge pixels, around the outside of each letter and around the two holes in the B. Dragging the clippers trims every guide point within 5 pixels, which is less than the hedge's half-width, so cutting one edge never trims the edge across from it. Trimming 95% wins, and the last few clumps fall off on their own. The 30-second clock starts at the first cut. Only the first finger trims, and lifting it between strokes costs nothing. The rules are in `src/logic/hedgeTrim.ts`.
5. **Scoring.** Aim is measured over every pixel the clippers travel: 100% within 3 pixels of the edge, falling to 0% at 10. A win scores 1000 x aim, plus 10 per whole second left (a fast, perfect trace scores about 1200). Running out of time scores 1000 x aim x the share trimmed, with no time bonus. Quitting scores 0 and saves nothing.
6. **The hedge is painted pixel by pixel.** It changes as you trim, so the scene repaints a canvas texture whenever another guide point is trimmed. Each pixel belongs to its nearest guide point: untrimmed, it is shaggy (mottled leaves that spill past the edge in clumps, about 1-8 pixels); trimmed, it is neat (a flat face, a light top edge, a dark bottom edge, a shadow below). Dots about 5 pixels apart on the untrimmed edges show where to trace.
7. **Keyboard.** The plan asks for every game to work with a keyboard. Arrow keys or WASD steer the clippers from the top of the G at 60 pixels per second, and they cut wherever they go. Escape, Backspace, X, or B quit, as in the other minigames.
8. **Results.** At the end, the HUD hides and a card above the hedge shows the time, the aim, and the score (with BEST! for a new best), so the finished GB stays in view. After 3.2 seconds you are back next to Jack.
9. **Jack's verdict.** He says one of three lines with your score, picked by how the round went: "Could be better... you only scored X." when the time ran out, "Not bad, you scored X." for a finished round scoring 1000 or more (`greatScore` in `src/data/sideGames.ts`), and "Those look okay, you got X points." for any other finished round. The results card still shows your best.

## Joystick (2026-11-05)

1. **A joystick replaces the d-pad.** A 36-pixel ring sits at the bottom left, where the d-pad was, and the A button stays at the bottom right. You asked for the joystick at the bottom right, then picked this layout. Design: `docs/superpowers/specs/2026-11-05-joystick-design.md`.
2. **Always on, touch screens only.** The controls show when Phaser reports a touch screen (`device.input.touch`, true on phones, iPads, and touch laptops). Players with a mouse and keyboard do not see them. D-PAD left Options, and an old stored `dpad` value is ignored.
3. **Four directions.** The map moves one tile at a time, so the joystick picks up, down, left, or right. Nothing happens inside 4 pixels of the center. To change axis, the new axis must be 25% bigger than the current one, so a thumb near a diagonal does not make the player zigzag (`src/logic/joystick.ts`).
4. **Grip.** The grab area is a 26-pixel radius, bigger than the ring. After a finger grabs the joystick, the joystick follows only that finger, anywhere on the screen, until it lifts. Lifting a different finger (for example, after a tap on A) does not stop the player. The UI scene has 2 touch pointers for this.
5. **Art.** The ring and knob are pixel circles drawn in code (`discPath` in `src/art/svgPath.ts`), at 70% and 90% opacity so the map shows through.

## Phase 9, part 1: 480x270 (2026-12-13)

1. **This part is the resolution only.** The game draws at 480x270 and shows at 2x on a 960x540 screen. Breakfast Rush is the next part. Until then, Order Up! shows its old 240x160 stage at 1.5x in the middle of the screen, with uneven pixels.
2. **Mockups become art with a script.** `scripts/mock-layers.ts` turns a mockup's SVG into `Layer[]` code, and `scripts/preview-art.ts` saves any `Layer[]` as a PNG. Layers can now have a clip path and a repeating pattern (`patternFill` in `src/art/paint.ts`). Curtain Call's art matches its mockup pixel for pixel.
3. **Dev shortcut.** In dev builds, `?scene=ScoopStack&data={"stopId":"soco"}` opens one scene directly.
4. **Text.** Press Start 2P stays at 8px, 16px for titles, and 24px for the logo. Dialogue stays in Press Start 2P: VT323 showed grey edges at 16px and 20px. A dialogue page is 3 lines of 55 characters (39 next to choices).
5. **Painted boys keep their pixels.** Each 12x16 frame sits in a 16x24 frame, centered, feet on the bottom row (`scripts/pad-player-sheets.ts`). They now look small next to the 16x24 NPCs. The code art in `people.ts` has new boys 16, 20, and 24 pixels tall; delete a boy's PNG and run `npm run export:sprites` to use it.
6. **NPCs.** All ten are redrawn at 16x24 with an ink outline. The eight shopkeepers share one body with different colors and props. Characters sort by their feet, and the player draws in front of decor unless his tile has decor (before, decor always covered him).
7. **Dialogue choices sit inside the box**, at the right, as in the mockup, each 24 pixels tall. This replaces the menu above the box. Z also picks a choice.
8. **HUD.** Location label top left; clock box (weekday over time, stamp count) and the [P] PASS button top right.
9. **Joystick numbers doubled** to keep its size on screen: ring 72, knob 28, grab radius 52, travel 22, dead zone 8, A button 44. This replaces the numbers in "Joystick" items 1, 3, and 4.
10. **Map.** Still 60x24 tiles of 16x16; the view is now 30x17 tiles. Every older tile keeps its id, and 28 new tiles follow the hedge tiles (`tiles.png` is 128x192). Buildings are rebuilt as roof, upper windows, name board, awning, shop row. Shingles are 8 wide (the mockup's are 6) and crosswalk bars repeat every 16 pixels, so tiles join with no seam. Doors stay one tile tall, so shopkeepers are taller than their doors. GB Eats is teal with a slate roof. A fence blocks row 0 except at the two streets; planters and a bench block 5 tiles of the south sidewalk.
11. **Title.** The tagline is one line in an ink box, and the place line reads GREAT BARRINGTON, MA, as in the mockup. The menu has four rows, so it starts higher than the mockup's. The prompt stays PRESS START.
12. **Menus.** Menu rows are 24 pixels tall to tap. Leaderboard messages can be 36 characters (they were 28).
13. **Scoop Stack.** Scoops are 28 wide (they were 16), so every pixel rule is 1.75 times the old one; times and ratios are the same. The flavor names now fit on the board, and a cream box marks the next flavor (it replaces the gold arrow). A dotted line under the sliding scoop shows where it will fall, as in the mockup; it changes no rule but helps aiming. To remove it, delete `drawGuide` in `ScoopStack.ts`.
14. **Curtain Call.** Lanes are 24 wide at x 192-288, as in the mockup. A note still takes 971 ms to reach the hit line. The valance is its own texture above the notes. The two middle tap zones are 24 game pixels wide (48 on screen, half their old size); the outer zones reach the screen edges.
15. **Trim the GB.** The letters and every pixel rule are 1.5 times the old size (doubling does not fit 270 pixels of height). The lawn is redrawn with no mockup. QUIT is 72x24. The map hedge is the same 96x48 picture, with about 5% of its edge pixels moved by one.
16. **PR #1 (wide screens) is not part of this.** The fixed 16:9 size fits phones held sideways, so the screen no longer needs to stretch.

## Leaderboard on Cloudflare Workers (2026-12-13)

1. **A Cloudflare Worker with D1, in `worker/`.** You asked for a very low-cost server and database, then for a rewrite in TypeScript (issue #4). Workers and D1 cost nothing at this game's size, D1 is SQLite like the Rails database, and the code is TypeScript like the game. User accounts come later, in their own issue.
2. **The same API.** The routes, JSON, error codes, name rules, score caps, and rank order match the Rails server that it replaces, so the game's requests did not change. The local Worker also uses port 3030.
3. **`server/` is gone.** You asked to remove the Rails server in the same pull request. No hosted Rails database existed, so no rows moved. The Leaderboard section above (2026-09-30) is history; items 1 and 9 there no longer apply. The root `npm run server` and `npm run server:test` scripts are gone too.
4. **Its own `package.json` and Node version.** Wrangler 4 needs Node 22.19 or later, and the game pins 22.12.0. `worker/.nvmrc` says 24.24.0. The game's packages and Node version did not change, and the plan's dependency rule for the game is not affected.
5. **No web framework.** Four routes fit in one lookup table in `worker/src/index.ts`. Dev packages only: `wrangler`, `@cloudflare/vitest-plugin`, `vitest`, `typescript`, `@faker-js/faker`.
6. **Rate limit by Cloudflare's rate limiting binding.** 10 writes per minute for each IP address, as before. Cloudflare counts per location and syncs the counts with a short delay, so the limit is approximate. That is enough for this use.
7. **Dates are ISO 8601 text.** D1 has no date type. This text sorts in time order, which the rank needs.
8. **A taken name is checked two times.** One query gives `name_taken` before `bad_score`, as the Rails server did. The unique index catches two players who ask for the same free name at the same moment.
9. **Dev origins are off unless asked for.** `DEV_ORIGINS` is `"false"` in `wrangler.jsonc`, and `npm run dev` passes `true`. A hosted Worker allows only the origins in `ALLOWED_ORIGINS`.
10. **`worker-configuration.d.ts` is not in git.** `npm run typecheck` makes it from `wrangler.jsonc`.
11. **Hosted on 2026-12-13.** The Worker is at https://main-street-quest-leaderboard.main-street-quest-leaderboard.workers.dev. Wrangler picked the account's `workers.dev` subdomain (the second part of the address) by itself, from the Worker's name, because the deploy ran with no prompt. You can change it in the Cloudflare dashboard; the address then changes, and the `LEADERBOARD_URL` repo variable must change with it.
12. **The database is in eastern North America (`enam`).** That is the region closest to Great Barrington. Its id is in `wrangler.jsonc`; the id is not a secret.
13. **Only the hosted game can call the hosted Worker.** `ALLOWED_ORIGINS` is `https://abrahamq.github.io`. A local game cannot use the hosted board; it uses the local Worker on port 3030.
14. **Deploys are by hand.** `npm run deploy` in `worker/`. A deploy from GitHub Actions needs a Cloudflare API token as a repo secret, and is not set up.
15. **The game gets the address from a repo variable.** `deploy.yml` passes `vars.LEADERBOARD_URL` to the build as `VITE_LEADERBOARD_URL`. With no variable, the build looks for port 3030 on the page's host, as before.

## Breakfast Rush redesign (2026-12-13)

1. **Read the food, not a meter.** All cook bars, patience bars, and the round's tip line are gone. Doneness shows only in the sprites; toast that is down shows only as smoke.
2. **A bigger menu.** Bacon or sausage; three breads (white, whole wheat, pumpernickel since issue #28; first rye, sourdough, white), each not toasted, toasted, or burnt; eggs over easy, over medium, or over hard (raw is bluish white); and home fries from a two-basket fryer. One egg per plate.
3. **Three plates, served by dragging.** The SERVE button is gone. A finished plate is dragged into the serve pass along the bottom edge. The trash chute sits next to QUIT (a trash can since issue #28).
4. **Scoring.** Perfect: $3 tip. Wrong doneness: $1 tip. Anything burnt or one wrong item: no tip. Two wrong items: no pay. Nothing is sent back. A shift's result is plates served plus bonus tips. Undercooked non-egg items (raw meat or fries, wrong toast level) count like a poorly cooked egg; this is a guess, not settled.
5. **New Yorkers.** TO GO tickets with a taxi tape that ticks down over 35 s, then three red flashes and a walk-out. They tip $5 or $2. These numbers are first guesses; difficulty still needs tuning.
6. **Open question: the passport stamp.** The old rule was "serve 5 plates in 2 minutes". The new design has no plate target yet. Pick one before building the stamp.
7. **The mockup is a working prototype.** `docs/mocks/GBEats.dc.html` runs in the Design canvas's Play mode. Its script is a reference for the rules, not code to copy: the game's version belongs in `src/logic/breakfast.ts` with tests.

## One Worker on prettygoodbarrington.app (2026-12-13)

1. **One Worker serves the game and the API.** You asked for the frontend and the Worker on `prettygoodbarrington.app`, then picked one Worker over two hosts. The Worker's static assets are the built game (`dist/`), and only `/api/*` runs code. Requests for the game's files are free and are not counted.
2. **The API moved under `/api`.** `/api/leaderboard`, `/api/players`, `/api/players/me`, `/api/up`. The game's files own every other path, so the two cannot collide.
3. **Same origin, no setting.** A hosted build calls `/api` on its own origin. The dev server calls port 3030 on its own host, as before, now with `/api`. `VITE_LEADERBOARD_URL` still overrides both. Vite's `import.meta.env.DEV` tells the two cases apart (`leaderboardBaseUrl` in `src/net/leaderboardClient.ts`).
4. **Cloudflare made the DNS records and the certificate.** The `routes` entry with `custom_domain: true` does this on deploy. `www.prettygoodbarrington.app` is not set up.
5. **No `workers.dev` address.** `workers_dev` is `false`. Items 11 and 13 of the section above no longer apply: the old address answers 404.
6. **One deploy command.** `npm run deploy` in `worker/` builds the game, then uploads both. Since the section below, a push to `main` runs it.
7. **The GitHub Pages copy stays for now.** It still builds on each push to `main`. Its `LEADERBOARD_URL` variable is `https://prettygoodbarrington.app/api`, and `ALLOWED_ORIGINS` still lists `https://abrahamq.github.io`, so its leaderboard works.
8. **`npm run dev` makes an empty `dist/` when there is none.** Wrangler refuses to start when the assets folder does not exist. The specs do not need the folder.

## Favicon and deploy on push (2026-12-13)

1. **The page icon is a 16x16 sunset over Main Street.** It uses the title screen's colors. `scripts/build-favicon.ts` draws it with the same layer tools as the game's art and writes three files to `public/`: `favicon.svg`, `favicon-32.png` for browsers that do not take SVG, and `apple-touch-icon.png` (192x192, square corners) for phone home screens. The files are in git, like the sprites. Run `npm run build:favicon` after a change to the art.
2. **A push to `main` publishes to prettygoodbarrington.app.** `.github/workflows/deploy-cloudflare.yml` runs both test suites and the Worker's type check, applies new D1 migrations, then runs `npm run deploy`. A failed test stops the publish.
3. **npm scripts, not the Wrangler action.** The workflow calls `npm run migrate` and `npm run deploy`, so CI uses the Wrangler version in `worker/package-lock.json` and the same commands as a deploy by hand.
4. **One Node version in that workflow: 24.24.0.** It comes from `worker/.nvmrc`. The game's tests and build also pass on it. The Pages workflow still uses the game's 22.12.0.
5. **The secrets go only to the two publish steps.** The install and test steps do not get them. With no `CLOUDFLARE_API_TOKEN` secret, the workflow passes with a warning and publishes nothing.
6. **You make the API token and both secrets.** The token is a credential for your Cloudflare account, so it goes from the Cloudflare dashboard to GitHub by your hand only.
7. **The GitHub Pages workflow stays.** It still publishes the second copy on each push.

## Title menu first (2026-12-13)

1. **No PRESS START.** You asked to drop it. The title screen opens with the menu (NEW GAME, CONTINUE, LEADERBOARD, OPTIONS). Item 6 of the first Title decision above no longer applies.
2. **Audio unlock is now the first menu pick.** Phaser unlocks Web Audio on the first touch, click, or key press on the page. That was PRESS START; it is now the tap or key that picks a menu row. Curtain Call still plays on the page clock if Web Audio is not running.
3. **`onFirstInput` is removed.** Only PRESS START used it, so `src/ui/input.ts` is gone.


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

## Pull request previews (2026-12-14)

1. **Cloudflare Workers Previews.** You asked for an environment for each branch. `wrangler preview` makes a named copy of the Worker with the game's files and the API on one address, so it matches the live setup. The feature is in open beta.
2. **One preview for each pull request, named `pr-<number>`.** `.github/workflows/preview.yml` makes or updates it on each push, edits one comment with the address, and deletes the preview when the pull request closes.
3. **One shared test database.** `main-street-quest-preview`, in eastern North America. A preview cannot write to the live board. A database for each pull request was more setup than this game needs.
4. **Addresses on `workers.dev`.** `preview_urls` is `true`. The live site's own `workers.dev` address stays off. These addresses are public and send `noindex`. A preview on the game's own domain needs a wildcard DNS name and has no `noindex`, so it is not used.
5. **Its own rate limit counter.** The preview's `WRITE_LIMITER` uses namespace `1002`, so test writes do not use up the live site's limit (namespace `1001`).
6. **No previews for forks.** GitHub gives a fork's pull request no secrets.
7. **A second small config file.** `wrangler d1 migrations apply` does not read the `previews` block, so `worker/wrangler.preview-db.jsonc` names the test database for `npm run migrate:preview`. The id is in two files.

## Coco's Candy Shop (2026-12-13)

1. **Coco's replaces Town Hall.** It stands on Town Hall's lot on Main St, pink with white trim, and takes `townhall`'s place in `stops.ts`, so there are still 8 stops. Nothing else on the map moves. In the same change, SoCo becomes tan, black and white.
2. **No passport stamp.** A shift never stamps. Stamps go away in Phase 14 anyway.
3. **Pay is worked out and shown, and goes nowhere.** Nothing banks it until money and days are in the save (Phases 11–12). It is in cents: $3 × the order's level, ×1.5 for a perfect bag, $0 when upset.
4. **No days yet.** The HUD always says Monday, so every shift is a weekday shift: 8 customers, 1 in 10 an NY visitor. There is no NEXT DAY; the end screen goes back to the map. The weekend numbers (10 customers, 1 in 3) wait for Phase 13.
5. **Levels still move.** 5 perfect bags up, 2 upset in a row down, 1–6 for the player, 7 for NY visitors only. The level is saved between visits.
6. **Every jar tap is final.** There is no Empty Bag button. This answers the spec's open question.
7. **The ×n count stays.** A small count by the bag shows how many candies have gone in.
8. **No patience cue for now.** Filling the bag has no time limit.
9. **Keyboard: a cursor over the jars.** Arrow keys move a highlight over the 2×5 jars and A drops a candy. There are no number-key shortcuts.
10. **Rules first.** `src/data/candyShop.ts` holds every number, `src/logic/candyShop.ts` the rules, with tests in `tests/candyShop.test.ts`. Time is passed in (`updateCandyShop(state, deltaMs)`), so tests play a whole shift without a clock. Orders and NY visitors come from a seeded generator, now shared in `src/logic/random.ts` (moved out of `orderUp.ts`).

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

## Scoop Stack orders (2026-12-13, issue #20)

1. **One customer per round, one order of five flavors.** The order is random and reads from the bottom scoop up. No flavor comes twice in a row, so the player picks again before every drop. `randomOrder` in `src/logic/scoopStack.ts` takes the random function, so tests give it a fixed one.
2. **The player picks the flavor.** A tap on a row of the flavor board picks it; so do Up/Down, W/S, and 1-4. The chalk box now goes around the whole row of the picked flavor. The first flavor on the board is picked at the start, and the pick stays after a drop.
3. **A wrong flavor that lands loses the run** (WRONG FLAVOR!), as a spill does. A scoop that is wrong and also misses counts as a spill. The wrong scoop earns no points.
4. **A falling scoop keeps its flavor.** A pick during the fall is for the next scoop, so a fast player can pick ahead.
5. **The STACK panel is now ORDER, and it shows the finished cone.** The panel is taller (160 pixels) and holds a picture of the cone as the customer wants it, at the size of the real one, so the player compares the two. A red arrow and the flavor's name sit beside the scoop that is wanted next, and move up as the stack grows. The tip panel reads "WANTS: <flavor>", and says PICK IT ON THE BOARD while another flavor is picked. The HUD scoop icons and three of their colors are gone; the picture uses the real scoop sprites.
6. **The display case is gone.** Its five tubs were boxes of flavor colors under the flavor board, and they looked like something to tap.
7. **Not done here:** a customer to look at, and more than one customer per round. Customers and New Yorkers come with the shift conditions of Phase 13.

## Clock in 10-minute steps (issue #32, 2026-12-17)

1. **Only the HUD steps.** `clockText` rounds the time down to `CLOCK_STEP_MINUTES` (10), so the clock reads 2:00, 2:10, 2:20, ... and changes every 20 real seconds. Underneath, `dayMinutes` still counts every game minute at the same speed, so the sky tint still fades smoothly, the save still happens every 5 game minutes, and old saves load as they are.

## Scoop Stack shifts and levels (2026-12-17)

1. **A 2-minute shift of customers instead of one 30-second cone.** Meghan asked for Scoop Stack to be harder and to level up like Coco's Candy Shop, and for the shift to run on a 2-minute clock (3 minutes felt too long) rather than a set number of customers. Customers keep coming until the clock runs out; a cone still unfinished then pays nothing and doesn't move the level. 6 good cones stamp the passport; 3 good cones level the player up (Coco's needs 5 perfect bags), and 2 ruined cones in a row level them down, as at Coco's.
2. **More scoops per level, a flat 50¢ a scoop, and a neat bonus.** Orders grow from 3 scoops at level 1 to 7 at level 5, so bigger orders pay more. Meghan chose a flat 50¢ a scoop over a per-level rate, plus a bonus for good alignment: each scoop landing within 3.5 px (about a quarter of the landing tolerance) adds 10¢, or 25¢ from an NY visitor. A level-1 cone pays $1.50, the same as a perfect level-1 bag at Coco's at $1 a level.
3. **Patience per scoop instead of a 30-second clock.** Meghan set locals at 5 s per scoop ordered and NY visitors at 4 s, so bigger orders get more time. NY visitors come at Coco's odds (1 in 10), order one level up, and show their patience as a taxi-tape strip like Breakfast Rush's; locals get a teal strip in the same place.
4. **Big orders squeeze in the ORDER panel.** An 8-scoop order would run into the ORDER label at the full 13px step, so the picture's scoops step closer (down to 8px) for orders over 5.
5. **Stricter topple for 3 scoops.** Three landings can barely reach the usual topple wobble of 35, so a level-1 cone never toppled. A 3-scoop order now topples at 20, at Meghan's request.
6. **Score.** 100 points per matching scoop across the shift; the old time bonus went with the 30-second clock.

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

## Downtown layout and storefronts (2026-12-20, decided with Meghan on the art canvas)

1. **Doors as tall as the NPCs.** Every shop's ground floor is two tiles tall, so door openings are 24 px, the height of an NPC. Doors, shop windows and the theatre glass doors are tall two-tile pictures (an upper piece in the decor layer over the wall, a lower piece on the door row). Each building grew one row upward; door rows did not move. The Co-op cannot grow (Main Street above, the river below), so its name board sits on its roof.
2. **Railroad Street moved west, to columns 22-25.** Walking north from Main Street: Baba Louie's on the west corner with SoCo above it; Coco's on the east corner with the Triplex above it (the Triplex backs onto the north edge, where the fence stops for it). Then Steam and GB Eats continue east along Main Street. The Mahaiwe and the Co-op did not move. Trees and a lamp moved to make room.
3. **GB Eats** is black with a solid green awning and a white-lettered black name board, the red door in the middle and one big diner window on each side.

## Phase 10A: Player accounts (2026-12-13)

1. **HTML inputs, not the letter grid.** The plan said to reuse the Name Entry grid for the username. The grid has capital letters and digits only, so a password typed on a laptop keyboard could not be typed on a phone. Real inputs give a phone its own keyboard, let a password manager fill both boxes, and show the password as dots. `src/ui/CredentialsForm.ts` lays them over the canvas. The Name Entry scene, its logic, and its specs are gone.
2. **100,000 PBKDF2 rounds, and a risk on the Free plan.** The plan said to use the highest count the runtime allows. The local runtime did not refuse a higher count, so that limit is not proven. The real limit is CPU time: the Workers Free plan allows 10 ms for each request, with some room for a request that goes over now and then. One hash took 7 ms on a fast laptop, and Cloudflare's servers can be slower. After the first deploy, check the Worker's metrics for "Exceeded CPU Time Limits" on sign-up and log-in. If they appear, the fix is the Workers Paid plan, not fewer rounds: 100,000 is already below the 600,000 that OWASP names for PBKDF2-SHA256.
3. **The old `POST /api/players` route is gone, and old tokens are not sessions.** A row from before accounts keeps its place on the board, but its device cannot send scores until it signs up with the same name. The game sends the old token with the sign-up by itself, and the Account screen fills in the old name.
4. **A new account shows on the board at once,** with 0 stamps and $0.00.
5. **Wrong passwords lock the name, not the address.** 5 wrong tries lock the name for 15 minutes, also for the right password. The count does not fade: 4 wrong tries last week and 1 today lock the name. Someone who knows a name can lock its owner out for 15 minutes at a time; the address limit of 10 writes per minute slows that, and names are public on the board anyway.
6. **Log-in gives the same answer for an unknown name and a wrong password,** and every try costs one hash, so the two take the same time. A locked name answers at once with 429, which does show that the name has an account. Sign-up does say that a name is taken; it has to.
7. **The server does not read the save.** It checks for an object with a whole-number `version`, at most 16 KB. Save version 2 (Phase 11) needs no Worker change. There is no merge of two saves.
8. **A device with an old save cannot replace a newer one.** Each upload names the save time that the device last saw, and the server refuses it (409) if another device stored a save after that. Uploads from that device then stop, and the Account screen asks which save to keep. The Title screen also asks the server in the background each time it opens, so the question comes before the player continues an old save. With no network, nothing is asked and the game plays on.
9. **Two saves at log-in: the player picks.** If the device has a guest save and the account has a different save, the Account screen shows both (stamps and tips) and asks. The device is not logged in until the player picks, so a save from the device cannot replace the account's save by accident. A save from a newer game version that this game cannot read stops the log-in.
10. **Log out sends the save, then removes it from the device.** If the server cannot be reached, log out is refused, so progress is never dropped. The next player on a shared device then starts clean. RESET SAVE in Options does not log out.
11. **Uploads run in the background, at most one each 20 seconds.** The Overworld saves at every step. `src/state/saveSync.ts` keeps only the newest save that waits. A failed upload is dropped, and the next save tries again. If the page closes within those 20 seconds, the server has the save from before; the device still has the newest one.
12. **A session that the server no longer knows makes the device a guest again.** The save stays on the device.
13. **No Faker in the game's specs.** Faker is not in the game's allowed packages, so the new game specs use fixed values, as the old ones do. The Worker specs use Faker.
14. **A second review found 8 problems, and all are fixed.** A separate agent read the account code. The two serious ones: Phaser keeps the last scene data, so the "two saves" question could come back later with old saves; and the newest upload always won, so an old device could erase progress (item 8 is the fix). The others: wrong-password tries that arrive together could pass the lock, the body size was checked after the read, a sign-up could succeed but show an error, a short password showed by its timing which names have accounts, a double tap on the save question, and an upload answer that arrived after a change of account. No spec covers `src/scenes/Account.ts`; it was checked by hand in a browser.
15. **The merge to `main` is the deploy.** `deploy-cloudflare.yml` applies migration `0002_add_accounts.sql` to the hosted database, then publishes the Worker and the game together. The pull request's preview does the same on the shared test database. The GitHub Pages copy builds in a separate workflow, so its SUBMIT can fail for a short time between the two. Before the merge, check item 2 on the preview: sign up and log in there.
16. **An account is mandatory (changed the same day).** You asked for this after you tried the first version, which kept guest play. With no account on the device, the game opens on the Account screen in place of the Title menu, and the log-in form has no BACK (there is no PRESS START screen to go back to). The Title menu no longer has a LOG IN row; it always shows `ACCOUNT: NAME`. A logged-in player still plays with no network. If the server says the session ended, the Title screen sends the player to log in again; a save on the device from before stays, and the log-in asks which save to keep. The first run on a new device now needs the network, which narrows the "play offline" goal of Phase 7 to players who logged in before.
17. **Passwords need only 5 characters (changed on 2026-12-13).** You asked for this: it is just a game. The first version needed 8. A 5-character password is fast to guess, so the lock after 5 wrong tries (item 5) is now the main protection, and the note "USE A PASSWORD FROM NO OTHER SITE" matters more.
18. **Passwords need only 4 characters (changed on 2026-12-21).** You asked for this. The first version needed 8, then 5 (item 17). The lock after 5 wrong tries (item 5) stays the main protection.

## Passport removed, money only (2026-12-21)

You asked for this ahead of the plan (Phase 14 came after rent). The parts of Phase 14 that need rent are not built.

1. **Every finished shift's pay joins the player's money.** Scoop Stack, Breakfast Rush, Coco's and Steam call `bankPay` when the shift ends (the end box or banner), and the save is written at once. So PLAY AGAIN keeps the pay. A quit in the middle of a shift also banks the pay earned so far (you asked for this the same day; at first a quit paid nothing). A bag, cone, plate or bowl that is not served yet pays nothing. You chose this over "show money, bank nothing until Phase 11". Curtain Call and Trim the GB have no pay; they keep a best score only.
2. **The money keeps its old name in code:** `tips` in the save, `tipsCents` in the API, `tips_cents` in D1. A rename needs a save upgrade and a column rename, and Phase 11 brings save version 2 anyway.
3. **Save version stays 1.** `stamps` is no longer read or written. An old save, on a device or on the server, loads without its stamps and keeps everything else.
4. **HUD.** The clock box shows the weekday, the time and the money. The Passport button and the P key are gone, and so is the stamp icon.
5. **A shopkeeper says the "again" line once the player has a best score there.** Before, a stamp decided this. Coco's and Steam keep no best score, so they always say the first line, as before.
6. **`passed` stays in a minigame's result.** It no longer stamps anything; it picks the shopkeeper's win or lose line. Scoop Stack's `goodConesToStamp` is now `goodConesToPass`.
7. **Leaderboard: most money first, then whoever got there first.** The plan's "weeks of rent paid" waits for Phase 12.
8. **Migration `0003_drop_stamps.sql` drops the `stamps` column,** at your choice (the other option kept it unused). The stamp counts on the live board are deleted at the merge and cannot come back. SQLite will not drop a column that an index uses, so the migration drops the old index first and adds one on `(tips_cents, submitted_at)`.
9. **The money limit on the server stays at $1,000,** at your choice. Pay now adds up shift after shift, so a player with more than $1,000 gets `bad_score` on every SUBMIT, and their row stays at the last amount that was sent.
10. **Risk: all pull request previews share one test database.** When this pull request's preview applies migration 0003, a preview of a branch without this change reads a column that is gone, and its leaderboard fails until that branch has this change too.

## Install App on the Title menu (2026-12-21)

1. **A sixth menu row, INSTALL APP,** for a player in a browser tab. It is hidden when the game already runs from its home-screen icon.
2. **Where the browser has an install prompt, the row opens it** (Chrome on Android and on desktop). The page keeps the prompt from the `beforeinstallprompt` event, which the browser sends one time after the page loads.
3. **Elsewhere the row lists the steps.** An iPhone gives a page no way to open a prompt, so the game says: tap Share, tap Add to Home Screen, tap Add. Android without a prompt and other browsers get their own short lists (`src/logic/install.ts`). An iPad says it is a Mac, so a Mac with a touch screen counts as an iPad.
4. **The menu starts 14 pixels higher when it has six rows.** Six rows do not fit under the old top (y 122) on a 270-pixel screen. The menu then starts at y 108, 3 pixels under the tagline, and ends at the bottom edge. With five rows it stays where it was.

## Continue first on the Title menu (2026-12-23, issue #47)

1. **CONTINUE is the first row, and NEW GAME is the second.** You asked for this. A player who comes back has the highlight on CONTINUE, so one press of Enter resumes the game and cannot open the "erase your save" question by accident.
2. **With no save, CONTINUE stays in the first row, grey, and the highlight starts on NEW GAME.** The menu already skips a disabled row, so the rows do not move between a new player and an old one.

## Player name removed from the top left (2026-12-23, issue #46)

1. **The logged-in name no longer shows at the top left of every screen.** You asked for this. The `PlayerName` scene is gone.
2. **The issue said only "the name at the top left".** The map's street name panel is also at the top left; it stays. The player's name is the one that showed on every screen, so that one was removed.
3. **The Account screen still shows the name.** The Title screen does not get its old name label back.
