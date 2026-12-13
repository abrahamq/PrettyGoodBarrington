# Main Street Quest — Build Plan

A retro top-down game set in downtown Great Barrington, MA. The player walks Main Street and Railroad Street, talks to shopkeepers, and plays short minigames at local businesses to collect stamps in a "Main Street Passport." The look is early Pokémon / Stardew Valley: chunky pixel art, wood-framed dialogue boxes, and a small fixed resolution scaled up.

This plan is written for Claude Code. Work through it one phase at a time. At the end of each phase, stop, summarize what changed, and tell me how to try it before starting the next one.

## Goals and constraints

- **Mobile-first, no app stores.** The game runs in a phone browser and installs as a PWA ("Add to Home Screen"). It must also work on desktop with a keyboard.
- **Engine:** Phaser 4, TypeScript, bundled with Vite. Scaffold with `npm create @phaserjs/game@latest` and pick Web Bundler → Vite → TypeScript. (Changed from JavaScript on 2026-09-27; see `DECISIONS.md`.)
- **Allowed dependencies:** `phaser`, `vite`, `vitest`, `vite-plugin-pwa`, and `typescript`. Ask before adding anything else.
- **No server needed.** All game state lives in the browser (`localStorage`). The optional leaderboard (added 2026-09-30) is a small Cloudflare Worker in `worker/` (it replaced the first server, a Rails API, on 2026-12-13); the game works fully without it. See `DECISIONS.md`.
- **I'm newer to JavaScript** (my background is Ruby). Keep code plain and readable, and prefer small, well-named functions over clever abstractions. Add a short comment at the top of each file explaining what it does.

## Visual spec

Mockups are in `docs/mocks/` as `.dc.html` files. They won't render on their own, but their inline SVGs are drawn on the game's real 480×270 pixel grid (shown at 2×), so the `path` coordinates can be ported directly into sprites and tiles. (The first set, used for Phases 1–5, was drawn on a 240×160 grid. The 480×270 set replaced it on 2026-12-13; see Phase 9.)

| Mockup file | Screen |
|---|---|
| `Main.dc.html` | Title screen |
| `Overworld.dc.html` | Overworld at Main St × Railroad St |
| `Passport.dc.html` | Passport menu |
| `SoCo.dc.html` | Scoop Stack minigame |
| `Mahaiwe.dc.html` | Curtain Call minigame |
| `GBEats.dc.html` | Breakfast Rush minigame |
| `GBEatsStages.dc.html` | Breakfast Rush cook stages: every food sprite state and its timing |
| `CocosCandy.dc.html` | Coco's Candy Shop minigame (playable) |
| `CocosCandyJars.dc.html` | Coco's Candy Shop: the 10 candy jars, customers and bag |
| `CocosCandyRules.dc.html` | Coco's Candy Shop: how to play and level table |
| `CocosCandyScoring.dc.html` | Coco's Candy Shop: scoring and pay |

**Resolution:** internal size 480×270 (landscape, 16:9, which fits modern phones held sideways), with `pixelArt: true`, `Scale.FIT`, and `CENTER_BOTH`. Never render at fractional positions: round sprite x/y, or enable `roundPixels`. (Changed from 240×160, 3:2, on 2026-12-13; see Phase 9.)

**Tiles:** 16×16. Character sprites are 16×24. UI text in Press Start 2P is 8px (16px on screen at 2×).

**Palette.** Put these in `src/palette.ts` and use them everywhere instead of hard-coding hex values:

| Name | Hex | Use |
|---|---|---|
| ink | `#2b2230` | outlines, text, dark UI |
| cream | `#f4ecd6` | UI panels |
| parchment | `#e7d3a1` | inner panel border, empty bars |
| wood | `#8a5a2b` | panel frames, counters |
| brick | `#b5553c` | brick walls, primary buttons |
| brickDark | `#7d3326` | button shading |
| gold | `#f7d58c` | highlights, lit windows |
| amber | `#f2b84b` | accents, cheese |
| teal | `#3f8f7a` | success, timers |
| mint | `#6cc3a0` | SoCo accents |
| pink | `#f29bab` | strawberry, SoCo |
| red | `#9b2d30` | Mahaiwe curtains, danger |
| grass | `#7bb454` | grass |
| grassDark | `#5e9a40` | grass detail |
| road | `#6d6a7a` | asphalt |
| paver | `#dcc9a0` | sidewalks |
| sky | `#6f9fd8` | glass, water |

**Fonts:** "Press Start 2P" (all in-canvas text, at 8px so it lands on the pixel grid) and "VT323" (optional, for longer dialogue if it reads well at 16px). Both are OFL-licensed. Bundle the font files locally so the game works offline, and wait for them to load in the Boot scene before showing any text.

**UI panel style:** cream fill, 1px ink outer border, 1px parchment line inside it, then 1px wood line. Build it once as a reusable 9-slice panel (`src/ui/Panel.ts`).

## Architecture

```
src/
  main.ts              game config + scene list
  palette.ts
  data/
    stops.ts           the 8 passport stops (name, street, minigame key, stamp id)
    dialogue.ts        all NPC lines, keyed by id
    charts/            rhythm-game note charts (JSON)
  state/
    save.ts            load/save/reset to localStorage, versioned
  logic/               pure game logic, no Phaser imports (unit-tested)
    scoopStack.ts
    breakfast.ts
    curtainCall.ts
  scenes/
    Boot.ts            load assets, fonts, generate placeholder textures
    Title.ts
    Overworld.ts
    UI.ts              HUD + dialogue, runs on top of Overworld
    Passport.ts
    minigames/ScoopStack.ts, BreakfastRush.ts, CurtainCall.ts
  ui/                  Panel, Button, DialogueBox, ProgressBar, TouchControls
public/
  assets/              tilesets, spritesheets, audio, fonts
  maps/downtown.json   Tiled-format map
tests/                 vitest specs for src/logic and src/state
```

**Rules that keep this manageable:**

- **Keep rules and rendering apart.** Minigame rules (timing windows, doneness, wobble) live in `src/logic/` as plain functions that take state plus elapsed time and return new state. Scenes only draw and handle input. This keeps the fun parts testable.
- **One source for names.** Business names appear in `src/data/stops.ts` only. These are real local businesses: use their names as plain text, never their logos, and keep the names easy to swap.
- **Scene flow.** Minigames always exit with `this.scene.start('Overworld', { result })`, where `result` is `{ stopId, passed, score }`. Overworld applies the result, updates the save, and shows the shopkeeper's win or lose line.

**Save format** (`localStorage` key `msq-save`), versioned so it can be migrated later:

```js
{ version: 1, stamps: { soco: false, ... }, bestScores: {}, tips: 0, dayMinutes: 840, lastPosition: { x, y } }
```

## Art approach (no artist yet)

Start with generated placeholder art so everything is playable immediately. Real art can be swapped in later without code changes.

- In `Boot.ts`, draw textures with `Phaser.GameObjects.Graphics` using the rectangles from the mockup SVGs, then `generateTexture()` them under stable keys (`player`, `npc-scooper`, `tiles`, `scoop-vanilla`, and so on).
- Every texture key used by a scene must also work if a real PNG spritesheet with the same key is loaded instead. Document the expected frame sizes and layouts in `public/assets/README.md`.
- The player needs 4-direction walk cycles (2–3 frames each). Placeholder frames can be simple bobs or leg swaps.

## The overworld map

- **Format.** Author `public/maps/downtown.json` in Tiled JSON format so I can edit it in Tiled later. Generate it with a script (`scripts/build-map.js`) rather than by hand. Layers: `ground`, `buildings`, `decor` (above the player), and an object layer `interactables` (doors, NPCs, signs, each with a `stopId` or `dialogueId` property).
- **Size and layout.** Stylized, not geographically exact: about 60×24 tiles, with the camera following the player. Main Street runs east–west across the middle. Railroad Street branches north (SoCo Creamery is on it). Put Baba Louie's, GB Eats, and the Triplex along Main or Railroad, and the Mahaiwe, Town Hall, Berkshire Food Co-op, and a stretch of river path for the Housatonic River Walk around the edges. Match the look of the Main × Railroad corner in `Overworld.dc.html`.
- **Collisions.** Buildings and water block movement. Doors are overlap zones.

## The eight stops

| id | Business | Minigame | Built in phase |
|---|---|---|---|
| soco | SoCo Creamery | Scoop Stack | 3 |
| gbeats | GB Eats | Breakfast Rush | 4, reworked in 9 |
| mahaiwe | Mahaiwe Performing Arts Center | Curtain Call | 5 |
| baba | Baba Louie's | Dough Toss | 8 (stub until then) |
| triplex | Triplex Cinema | Popcorn Panic | 8 (stub) |
| coop | Berkshire Food Co-op | TBD | 8 (stub) |
| townhall | Town Hall | TBD | 8 (stub) |
| riverwalk | Housatonic River Walk | TBD | 8 (stub) |

A stub stop has a door and a shopkeeper who says the game is "coming soon." It does not award a stamp. All stamps start empty in a new game.

Collecting all 8 stamps unlocks an ending where the Monument Mountain trail opens: a simple celebration screen is fine for now.

---

## Phases

### Phase 0 — Scaffold and deploy

Scaffold the Vite + TypeScript template, then:

- set the game config above
- create the folder structure
- add Vitest with one passing test
- add an npm script to build the map
- set up GitHub Pages deployment with a GitHub Actions workflow that builds on push to `main`

**Done when:** `npm run dev` shows a blank 240×160 canvas scaled crisply, `npm test` passes, and the deployed URL loads on my phone.

### Phase 1 — Title screen, scene flow, saving

- **Boot** loads the fonts and generates placeholder textures.
- **Title** matches `Main.dc.html`: sunset sky bands, mountain silhouette, town skyline, logo, and a menu with New Game, Continue (only enabled if a save exists), and Options.
- **Options** holds sound on/off and "Reset save" (with a confirm step).
- `src/state/save.ts` handles load, save, and reset, with tests.
- Menu works with arrow keys + Enter and with tapping.

**Done when:** New Game → Overworld (blank placeholder is fine) and Continue restore the saved state, including after a page reload.

### Phase 2 — Overworld and dialogue

- Load the tilemap. The camera follows the player and is clamped to the map bounds.
- **Movement.** Keyboard uses arrows/WASD. Touch uses tap-to-walk: the player walks toward the tapped tile along a simple grid path, avoiding blocked tiles. Also add an optional on-screen d-pad, toggled in Options. (Replaced on 2026-11-05 by an always-on joystick on touch screens.)
- **Interacting.** Face a door or NPC and press action (Space/Enter, or tap the NPC) to open dialogue.
- **UI scene** runs on top of Overworld and holds:
  - a location label (top-left) that updates by street zone
  - a clock box with day, time, and stamp count (top-right)
  - a Passport button
  - the dialogue box: bottom panel, speaker name tab, typewriter text (tap to finish the line, tap again to advance), and Yes/No choices
- **In-game clock.** It advances slowly (1 in-game minute every 2 real seconds). A tint overlay shifts between day, golden hour, and night as in the mockup's time-of-day variants.
- Walking into a playable stop's door runs its intro dialogue ("Stack five scoops…") and then the minigame on "Yes."

**Done when:** I can walk the whole map on my phone, talk to the SoCo scooper, and get sent into a placeholder minigame scene and back.

### Phase 3 — Scoop Stack (SoCo Creamery)

Match `SoCo.dc.html`.

**Mechanic:**
- A scoop slides left and right across the top of the screen.
- Tap, or press the action key, to drop it.
- It lands on the stack if its horizontal offset from the top scoop is within a tolerance. Otherwise it falls off and the run fails.
- Each landing adds that offset to a wobble value. The stack sways sinusoidally, and the sway amplitude grows with wobble and stack height.
- Too much wobble topples the stack.

**Rules:** win at 5 scoops within 30 seconds. Flavors cycle through vanilla, dark choc, strawberry, mint chip, and back.

**HUD:** title panel with a time bar, a stack counter with scoop icons, a wobble meter (safe/warn/danger zones), a tip line, [A] DROP, and [B] QUIT.

**Logic tests:** landing tolerance, wobble accumulation, topple threshold, win and lose conditions.

**Done when:** it's playable start to finish on a phone, winning stamps the passport, and quitting returns to the street with no stamp.

### Phase 4 — Breakfast Rush (GB Eats)

(First built on 2026-09-28 as Order Up!, a burger grill. Breakfast Rush replaces it; Phase 9 does the switch.)

Match `GBEats.dc.html` for the layout and `GBEatsStages.dc.html` for every sprite state and timing zone. The player runs a short-order breakfast line: bacon and eggs on a griddle, bread in a two-slot toaster, and one plate at a time to assemble and serve.

**Ingredients and stations (all tap-driven):**
- **Bacon.** Tap the bacon pack to lay a strip in an open griddle row (3 rows). Tap a strip to pull it onto the plate.
- **Eggs.** Tap the egg carton to crack one into an open griddle spot (6 spots). Tap an egg to plate it.
- **Toast.** Tap the bread loaf to load an empty toaster slot (2 slots). Tap the slot's lever to pop it, then tap the toast to plate it.
- **Bin.** Drag (or tap, then tap the bin) to throw out anything burnt or unwanted.

**Doneness.** Each item cooks on its own clock and changes sprite at each stage. A small meter beside or under each item shows the zones in the same colors as the stage sheet, with a marker for the current time.

| Item | Stages (seconds since it started cooking) | Good to serve |
|---|---|---|
| Bacon | raw 0–7 → crispy 7–12 → burnt 12+ | crispy |
| Eggs | raw 0–5 → sunny side up 5–9 → burnt 9+ | sunny side up |
| Toast | bread 0–3 → light 3–6 → golden 6–9 → dark 9–12 → burnt 12+ | whichever level the ticket asks for |

Put every number in this table in one config object (`src/data/breakfast.ts`) so they're easy to tune. Pulling an item freezes its stage. Burnt items smoke and can only go in the bin.

**Orders:**
- Up to 3 tickets hang on the rail. Each has a ticket number, a table label, 1–3 lines (for example "2× eggs sunny", "bacon crispy", "toast golden"), and a patience bar.
- The oldest ticket is "on the plate." Items you plate are checked against it. Plating something the ticket doesn't want, or at the wrong stage, gives a short "that's not right" bounce and the item goes back where it was.
- When the plate matches the ticket, SERVE (the bell, or the A key) sends it out. The tip is a base amount for the ticket plus a bonus scaled by remaining patience. If a ticket's patience runs out, it leaves with no tip.
- Tickets ramp up: early ones ask for one or two items, later ones mix all three with different toast levels.

**Round:** 2 minutes. Win by serving 5 plates. Tips accumulate across plays and show on the passport.

**HUD:** title panel with time bar, tips, and plates served; ticket rail; a tip line that tells the player what the current plate still needs; [A] SERVE and [B] QUIT.

**Logic tests (`src/logic/breakfast.ts`):** stage for each item at a given time, pulling freezes the stage, plate-vs-ticket matching (including toast levels and quantities), patience timeout, tip math, round win and lose.

**Done when:** it's playable on a phone, items are big enough to tap without misses (every tap target at least 24 game pixels, which is 48 screen pixels at 2×), and winning stamps the passport.

### Phase 5 — Curtain Call (Mahaiwe)

Match `Mahaiwe.dc.html`.

**Mechanic:**
- Four lanes (left, down, up, right). Notes scroll down to a hit line.
- Input: arrow keys, or tapping the four on-screen lane zones.
- Timing judgments against the audio clock (not frame time): Great within ±50 ms, Good within ±100 ms, otherwise Miss. Make the windows configurable.
- Combo counter, score, and an applause meter that rises on hits and drops on misses.
- Win if applause is at least 60% at the end of the song.

**Charts:** JSON files in `src/data/charts/` with the BPM, an offset, and a list of `{ beat, lane }`. Write one easy chart of about 60 seconds.

**Music:** CC0 or self-generated only; never copyrighted songs. Credit sources in `CREDITS.md`.

**Audio timing:** mobile browsers need a user tap before audio plays, so unlock audio on the Title screen's first tap. Add a calibration setting in Options that shifts the offset in ±10 ms steps.

**Logic tests:** judgment windows, combo reset, applause math.

**Done when:** it plays in sync on my phone after calibration.

### Phase 6 — Passport

Match `Passport.dc.html`:

- a 4×2 grid of stops with a progress bar and a "3 of 8 stamps" style subtitle
- stamped stops show a colored stamp icon at a slight tilt
- discovered but unstamped stops show a dashed ring and a "NEW" badge
- undiscovered stops show a lock and "???"

A stop counts as discovered once you've talked to its shopkeeper. Tapping a discovered stop shows the business name, street, and your best score.

Open the passport from the HUD button or the P key. Back returns to the Overworld at the same position.

**Done when:** stamps and discovery persist across reloads.

### Phase 7 — Mobile polish and PWA

- **Install and offline:** `vite-plugin-pwa` with a manifest (name, a 192 and 512 px icon made from the player sprite, `display: fullscreen`, `orientation: landscape`, theme color ink) and offline caching of all assets.
- **Portrait handling:** in portrait, show a "rotate your phone" screen and pause the game.
- **Layout:** respect safe areas (notches), and prevent scroll, pinch-zoom, and double-tap zoom on the canvas.
- **Lifecycle:** pause and mute when the tab is hidden. Save on the `visibilitychange` event.
- **Sound effects:** generate them with jsfxr-style tools or use CC0 packs. Add a mute toggle to the HUD.
- **Performance:** check for a steady 60 fps on a mid-range phone. Report any scenes that drop frames.

**Done when:** I can install it from Safari on iPhone and Chrome on Android, launch it full screen from the home-screen icon, and play offline.

### Phase 8 — Remaining stops

Replace the stubs one at a time, each as its own scene with logic in `src/logic/` and tests:

- **Dough Toss** (Baba Louie's): timing taps to toss and catch pizza dough as it stretches.
- **Popcorn Panic** (Triplex Cinema): catch falling popcorn in a bucket and avoid unpopped kernels.

Propose mechanics for the Co-op, Town Hall, and River Walk and check them with me before building.

### Phase 9 — Higher resolution and Breakfast Rush

Phases 0–5 were built at 240×160. This phase moves the game to 480×270 and replaces Order Up! with Breakfast Rush. The new mockups in `docs/mocks/` show every screen at the new size.

- **Resolution.** Change the game config to 480×270. Each screen now shows twice as many game pixels in each direction, at 2× instead of 4×, so the art can carry more detail.
- **Art.** Redraw the placeholder art from the new mockups: title, overworld, passport, Scoop Stack, and Curtain Call. Characters move from 12×16 to 16×24. Keep the existing texture keys so scenes and sprite PNGs stay in step, and update the frame sizes in `public/assets/README.md`.
- **Layout.** Re-lay out every UI panel, dialogue box, and HUD for 16:9. Touch targets stay at least 48 screen pixels, which is now 24 game pixels instead of 12.
- **Map.** Tiles stay 16×16, so the camera now shows more of downtown at once. Check that the map is still bigger than the view in both directions, and widen it if it isn't.
- **Breakfast Rush.** Build it as Phase 4 describes, with its timings in `src/data/breakfast.ts`, logic in `src/logic/breakfast.ts`, and its scene in `src/scenes/minigames/BreakfastRush.ts`. Remove Order Up! (`orderUp.ts`, its scene, and its tests) once Breakfast Rush passes its own. Keep the stop id `gbeats`, so existing saves keep their GB Eats stamp and tips.
- **Character Select, leaderboard, joystick, and Trim the GB** must keep working; resize their screens the same way.

**Done when:** every screen matches its new mockup on a phone, Breakfast Rush is playable start to finish, an old save loads without losing stamps, and `npm test` and `npm run build` pass.

### Phase 10 — Coco's Candy Shop

Match `CocosCandy.dc.html` for the screen, `CocosCandyJars.dc.html` for the jars, customers and bag, `CocosCandyRules.dc.html` for the level table, and `CocosCandyScoring.dc.html` for scoring. The full design, with the reasons behind each rule, is in `docs/superpowers/specs/2026-12-13-cocos-candy-shop-design.md`. The script inside `CocosCandy.dc.html` is a working prototype of every rule below.

It's a memory game set in Coco's, the candy shop in Great Barrington. A customer walks in and shows an order in a speech bubble. The bubble fades. The player taps candy jars to fill a brown paper bag from memory.

**The shop.**
- **Shelves.** Two wooden shelves of 5 glass jars on the back wall. Each lid matches its candy; the Gummy cluster's lid is rainbow-striped. Jars never move, so players learn where each candy lives.
- **Window.** On the right, looking out on a close tree and a small two-storey shop across the street. Every color in the view is desaturated 50% so the shop interior stands out. No city skyline: this is a small town.
- **Counter.** The bag sits in the middle of the counter. The customer stands behind it, under the window, seen from the waist up.

**The 10 jars.** The three gummies never sit side by side or one above another.

| Shelf | Left to right |
|---|---|
| Top | Blueberry gumball · Sunrise gummies · Swirl lollipop · Cocoa truffle · Gummy bear |
| Bottom | Butter toffee · Grape jelly bean · Gummy cluster · Maple leaf · Cherry licorice |

Candies are 12×12 sprites. Sunrise gummies are sugared orange-slice gummies. The Gummy cluster is rainbow balls, like a Nerds cluster. There is no candy corn.

**Customers.**
- **Art.** Customers use the `person()` template in `src/art/people.ts` and colors from `src/palette.ts`. Regulars get a random skin tone (with its neck shade), hair, shirt and pants, and sometimes a cap.
- **Faces.** Neutral while ordering, a wide smile for a perfect bag, and a frown with raised brows when they leave upset.
- **NY visitors.** Dark jacket, dark hair, sunglasses and a tote strap. They always order one level above the player's level.

**A round.**
1. **Walk in.** The customer walks in from the right (0.9 s).
2. **Order.** The bubble shows the order for that level's pop-up time and fades over its last 0.4 s. Matching candies sit side by side. An NY visitor's bubble has a "NY VISITOR · LEVEL n" tag. There are no timer bars.
3. **Fill the bag.** Each tap on a jar throws one candy in an arc that drops behind the front of the bag, so the player can't see what is already inside. A small ×n count shows how many have gone in. Empty Bag clears the bag. There is no undo for a single candy.
4. **Hand-over.** When the bag holds as many candies as were ordered, it goes to the customer by itself. Extra candies can't be added. There is no Hand Over button.
5. **Result.** The customer reacts. A wrong bag shows WANTED and GOT rows. Then the customer walks out and the next one comes in.

**Levels.** Put these numbers in one config object (`src/data/candyShop.ts`) so they're easy to tune.

| Level | Candies | Pop-up time | Doubles |
|---|---|---|---|
| 1 | 3 | 4.0 s | No |
| 2 | 4 | 3.5 s | No |
| 3 | 5 | 3.0 s | Yes, up to 3 of one candy |
| 4 | 6 | 2.6 s | Yes |
| 5 | 7 | 2.2 s | Yes |
| 6 | 8 | 1.8 s | Yes |
| 7 (NY visitors only) | 10 | 1.6 s | Yes |

- **Level up.** After 5 perfect bags. They don't need to be in a row, and the count resets when the level changes.
- **Level down.** After 2 upset customers in a row. An accepted but imperfect bag breaks the row.
- **Carry-over.** The player's level tops out at 6 and carries over to the next day (save it with the rest of the progress).
- **HUD.** Level pips, 5 green dots for perfect bags so far, and 2 red dots for upset customers in a row.

**Days.** The HUD shows the in-game weekday ("Main St · Thursday"). Next Day moves to the next weekday. Monday–Thursday shifts have 8 customers, and 1 in 10 is an NY visitor. Friday–Sunday shifts have 10 customers, and 1 in 3 is an NY visitor.

**Scoring.**
- **Fraction right.** For each candy type, take the smaller of the count in the bag and the count ordered. The sum, divided by the number ordered, is the fraction right. Order doesn't matter.
- **Outcomes.** Under 50% right: the customer leaves upset and pays $0. 50–99%: they take it with tip ×1. 100%: perfect, tip ×1.5.
- **Pay.** Each customer who leaves with candy pays $3 × the level of their order × the tip. A shift's pay is the sum. For example, a perfect bag at level 4 pays $18. Pay goes toward rent in the daily loop.
- **End of shift.** Perfect, OK and Upset counts, the pay, and tomorrow's weekday and level, then [A] NEXT DAY.

**HUD:** the title panel (COCO'S CANDY SHOP, Main St · weekday, level pips and dots, GUEST n/total, PAY), the bubble, the ×n bag count, and [B] EMPTY BAG.

**Logic tests (`src/logic/candyShop.ts`):**
- `makeOrder`: the right size for each level, no doubles below level 3, at most 3 of one candy.
- Bag scoring and the 50% and 100% cutoffs.
- The bag can't hold more than the order.
- Level up after 5 perfect bags and down after 2 upset in a row, including the row being broken.
- Pay for each outcome and for NY visitors.
- Weekday versus weekend shift size and NY visitor odds.

**Open questions:**
- **Stop.** Coco's isn't one of the eight stops yet. Decide whether it's a ninth stop or takes one of the TBD slots.
- **Empty Bag.** Keep it, or make every tap final?
- **The ×n count.** Keep it, or hide how many candies are in the bag?
- **Patience.** Filling the bag has no time limit yet. A visual-only patience cue (foot tapping, then a cross face) has been floated but not chosen.

**Done when:** it's playable on a phone with every jar an easy tap target (at least 24 game pixels), the level carries over between days, and `npm test` and `npm run build` pass.

---

## Working agreements

- Commit at the end of each phase with a clear message. Keep commits small inside a phase.
- Run `npm test` and `npm run build` before saying a phase is done.
- When you need a design decision this plan doesn't cover, make a reasonable choice, note it in `DECISIONS.md`, and keep going. Ask only when a choice would be expensive to undo.
- To test on my phone during development, run `npm run dev -- --host` and tell me the LAN URL.
