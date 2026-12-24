# Main Street Quest — Build Plan

A retro top-down game set in downtown Great Barrington, MA. The player walks Main Street and Railroad Street, talks to shopkeepers, and works short minigame shifts at local businesses to earn money. Like Stardew Valley, each day has a clock and a weekday: you work until closing time, go home, and pay rent. As the game goes on you choose between paying more rent and moving farther away, which leaves less time each day to earn. The look is early Pokémon / Stardew Valley: chunky pixel art, wood-framed dialogue boxes, and a small fixed resolution scaled up.

(Until 2026-12-13 the goal was to collect stamps in a "Main Street Passport." The daily loop in Phases 11–14 replaces it. Earlier phases still speak of stamps and the passport where they describe what was built at the time. The long-term code structure for the daily loop is in `docs/ARCHITECTURE.md`. Player accounts, Phase 10A, come first: build them before Phase 11.)

This plan is written for Claude Code. Work through it one phase at a time. At the end of each phase, stop, summarize what changed, and tell me how to try it before starting the next one.

## Goals and constraints

- **Mobile-first, no app stores.** The game runs in a phone browser and installs as a PWA ("Add to Home Screen"). It must also work on desktop with a keyboard.
- **Engine:** Phaser 4, TypeScript, bundled with Vite. Scaffold with `npm create @phaserjs/game@latest` and pick Web Bundler → Vite → TypeScript. (Changed from JavaScript on 2026-09-27; see `DECISIONS.md`.)
- **Allowed dependencies:** `phaser`, `vite`, `vitest`, `vite-plugin-pwa`, and `typescript`. Ask before adding anything else.
- **A small server for accounts.** The Cloudflare Worker in `worker/` (added for the leaderboard on 2026-09-30; it replaced a Rails API on 2026-12-13) also holds player accounts and their saves from Phase 10A. An account is mandatory: the first run on a device needs the network to sign up or log in. After that the game must start and play with no network, with all state in `localStorage`. (Changed on 2026-12-13; the first version of this rule kept guest play. See `DECISIONS.md`.)
- **I'm newer to JavaScript** (my background is Ruby). Keep code plain and readable, and prefer small, well-named functions over clever abstractions. Add a short comment at the top of each file explaining what it does.

## Visual spec

Mockups are in `docs/mocks/` as `.dc.html` files. They won't render on their own, but their inline SVGs are drawn on the game's real 480×270 pixel grid (shown at 2×), so the `path` coordinates can be ported directly into sprites and tiles. (The first set, used for Phases 1–5, was drawn on a 240×160 grid. The 480×270 set replaced it on 2026-12-13; see Phase 9.)

| Mockup file | Screen |
|---|---|
| `Main.dc.html` | Title screen |
| `Overworld.dc.html` | Overworld at Main St × Railroad St |
| `Passport.dc.html` | Passport menu (dropped on 2026-12-13; see Phase 6) |
| `SoCo.dc.html` | Scoop Stack minigame |
| `Mahaiwe.dc.html` | Curtain Call minigame |
| `GBEats.dc.html` | Breakfast Rush minigame |
| `GBEatsStages.dc.html` | Breakfast Rush cook stages: every food sprite state, as a visual key |
| `CocosCandy.dc.html` | Coco's Candy Shop minigame (playable) |
| `CocosCandyJars.dc.html` | Coco's Candy Shop: the 10 candy jars, customers and bag |
| `CocosCandyRules.dc.html` | Coco's Candy Shop: how to play and level table |
| `CocosCandyScoring.dc.html` | Coco's Candy Shop: scoring and pay |
| `GBEatsStages.dc.html` | Breakfast Rush cook stages: every food sprite state, as a visual key |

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
| baba | Baba Louie's | Doggone Pizza (first planned as Dough Toss) | built; see `docs/decisions/doggone-pizza.md` |
| triplex | Triplex Cinema | Popcorn Panic | 8 (stub) |
| coop | Berkshire Food Co-op | TBD | 8 (stub) |
| townhall | Town Hall | TBD | 8 (stub) |
| riverwalk | Housatonic River Walk | TBD | 8 (stub) |

A stub stop has a door and a shopkeeper who says the game is "coming soon." It does not award a stamp. All stamps start empty in a new game.

Collecting all 8 stamps unlocks an ending where the Monument Mountain trail opens: a simple celebration screen is fine for now.

From Phase 11, each playable stop is a job instead: one play is one paid shift, and stamps and the Monument Mountain ending go away (Phase 14).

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
- **In-game clock.** It advances slowly (3 in-game minutes every real second). A tint overlay shifts between day, golden hour, and night as in the mockup's time-of-day variants.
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

**Rules:** a 1-minute shift of customers, modeled on Coco's Candy Shop (changed 2026-12-17, see `docs/decisions/scoop-stack.md`). Each customer orders a cone, and the player picks each flavor on the flavor board. A finished cone is good and pays; a spill, a topple, a wrong flavor, or running out of patience ruins it, that customer pays nothing, and the next one steps up, until the shift clock runs out; a cone still unfinished then pays nothing. Locals wait 5 s per scoop ordered, on a teal strip that ticks down.

- **Levels.** The player's level (1–5) sets the scoops per order: 3 at level 1, up to 7 at level 5. New flavors join the board and the orders at level 3 (cookie dough), 4 (birthday cake) and 5 (Oreo); until then their rows on the board are blank, with no hint, and the board keeps its full size. A 3-scoop cone topples at a wobble of 20 instead of 35. 3 good cones (not necessarily in a row) move the player up; 2 ruined cones in a row move them down. The level is saved between visits (`scoopLevel`).
- **NY visitors.** 1 in 10 customers, as at Coco's. They order one level above the player (one more scoop, so up to 8) and wait only 4 s per scoop, on a taxi-tape strip whose black marks tick away.
- **Pay.** A good cone pays $0.50 a scoop, plus a neat bonus for each scoop that lands within 3.5 px of the one below: $0.10 from a local, $0.25 from an NY visitor. A ruined cone pays nothing, neat or not. So a level-1 cone pays $1.50 to $1.80, and an 8-scoop NY cone $4.00 to $6.00.
- **Stamp.** A shift with at least 3 good cones stamps the passport.
- The numbers are in `src/data/scoopShift.ts` and the rules in `src/logic/scoopShift.ts`.

**HUD:** title panel with the level, guest count, the shift's pay and an NY visitor's taxi tape, a stack counter with the order's scoops, a wobble meter (safe/warn/danger zones), a tip line, [A] DROP, and [B] QUIT.

**Logic tests:** landing tolerance, wobble accumulation, topple threshold, win and lose conditions.

**Done when:** it's playable start to finish on a phone, winning stamps the passport, and quitting returns to the street with no stamp.

### Phase 4 — Breakfast Rush (GB Eats)

(First built on 2026-09-28 as Order Up!, a burger grill. Breakfast Rush replaces it; Phase 9 does the switch. Redesigned on 2026-12-13; see `DECISIONS.md`.)

Match `GBEats.dc.html` for the layout and `GBEatsStages.dc.html` for the sprite states. `GBEats.dc.html` is a working prototype: its script holds the rules described below, and `GBEats.png` is a screenshot of it. The player runs a short-order breakfast line and reads doneness from the food itself. **There are no cook timers, meters, or doneness bars anywhere.**

**Stations (left to right):**
- **Fryer.** Two tall fry baskets. A wicker basket of whole potatoes sits on the shelf above. Drag a potato into an empty basket; it fries into home fries.
- **Griddle.** A shelf above it holds, left to right, the sausage tray, the bacon pack, and the egg carton. Tap the carton to crack an egg onto the griddle (6 spots). Tap the bacon pack or sausage tray to lay meat (4 rows).
- **Toaster.** Four slots. The shelf above holds three loaves: white, whole wheat, and pumpernickel. Drag a slice from a loaf into an empty slot; it drops and starts toasting. Each slot has its own lever: tap it to pop the slice up, tap again to push it back down. While a slice is down, smoke rises from the slot (see below).
- **Plates.** Three plates on the front counter, one for each ticket, left to right. A plate holds one egg, one meat, one slice of bread, and one serving of home fries. **Only ever one egg per plate.**
- **Serve pass.** A dark strip along the bottom edge with gold down-arrows and a bell. Drag a finished plate down into it to serve.
- **Trash can.** Next to QUIT. Drop food (or a whole plate) in it to throw it away.

**Moving things.** Everything moves by drag and drop, or by tap to pick up then tap where it goes. While the player holds something, the places it can go get a dashed gold outline.

**Doneness.** Each item cooks on its own clock and changes sprite at each stage. Pulling an item off the heat (onto a plate) freezes its stage. (Playtesting on 2026-12-13 slowed every stage and lengthened the shift to 3 minutes; `src/data/breakfast.ts` has the numbers now in use, and they win over the tables below.)

| Item | Stages (seconds since it started cooking) | Look |
|---|---|---|
| Eggs | raw 0–4 → over easy 4–8 → over medium 8–12 → over hard 12+ | raw is bluish white; over easy has a runny orange yolk; over medium a light yellow yolk; over hard a white yolk. Eggs never burn. |
| Bacon | raw 0–6 → crispy 6–12 → burnt 12+ | pink → red-brown with gold flecks → near black |
| Sausage | raw 0–7 → browned 7–14 → burnt 14+ | pink → brown with grill marks → near black |
| Toast | not toasted 0–4 → toasted 4–9 → burnt 9+ | per bread: white, whole wheat (speckled), pumpernickel (dark, speckled); all the same slice shape |
| Home fries | raw 0–6 → golden 6–14 → burnt 14+ | pale cubes → golden cubes → dark cubes |

**Toaster smoke** (the only way to see toast that is down): a thin white wisp once it is toasted (4 s), grey smoke when it is about to burn (7 s), thick black smoke when burnt (9 s+).

Put every number in this section in one config object (`src/data/breakfast.ts`) so they're easy to tune.

**Tickets.** Three tickets hang on the rail. Each shows a number, a table label, and **pictures only** (no words) of what it wants: one egg at a doneness, one meat (crispy bacon or browned sausage), one bread (white, wheat, or pumpernickel; toasted or not), and golden home fries. Local customers have no timer.

**New Yorkers.** About 3 in 10 new tickets are New Yorkers, always labeled TO GO (locals never are). A New Yorker ticket has a yellow-and-black taxi tape across its top with 10 black marks. The marks tick away from the right over 35 seconds. When the last one is gone, the ticket's border flashes red three times and the ticket disappears (the customer walks out: no pay), and a new ticket replaces it. New Yorkers tip more (see below).

**Scoring a served plate.** Check the plate against its ticket:

| Plate | Result | Ticket stamp |
|---|---|---|
| Everything right | paid, tip $3 (New Yorker $5) | PERFECT! +$3 |
| An egg (or other item) cooked to the wrong doneness, nothing burnt or wrong | paid, tip $1 (New Yorker $2) | TIP +$1 |
| Anything burnt | paid, no tip | NO TIP |
| One wrong or missing item | paid, no tip | NO TIP |
| Two or more wrong or missing items | not paid | NO PAY |

Plates are never sent back: every served plate clears its ticket and a new order replaces it. A plate that is not paid does not count as served.

**Round:** a 2-minute shift with a countdown bar. The clock starts on the first tap, with an empty kitchen. **The shift's result is the number of plates served plus the bonus tips.** The end-of-shift box shows plates served, bonus tips, and unpaid plates (no-pay plates and walk-outs), with a play-again button.

**HUD:** title panel with the time bar, tips, and plates served; the ticket rail; [B] QUIT.

**Logic tests (`src/logic/breakfast.ts`):** stage for each item at a given time; pulling freezes the stage; toaster up/down keeps its progress; one egg per plate; plate-vs-ticket scoring for every row of the table above; New Yorker countdown and walk-out; round end and results.

**Done when:** it's playable on a phone, items are big enough to drag and tap without misses (every target at least 24 game pixels, which is 48 screen pixels at 2×), and serving plates stamps the passport (the stamp rule needs a target; see `DECISIONS.md`).

#### Breakfast Rush: full reference from the prototype

Everything below is taken from `GBEats.dc.html` as of 2026-12-13. Coordinates are game pixels on the 480×270 screen (the mock draws at 2×, 960×540). Where this and the prototype disagree, the prototype wins; tell me.

**Screen layout**

| Area | Position (x, y, w, h) | Notes |
|---|---|---|
| Title panel | top left | "BREAKFAST RUSH", "GB Eats · Main St", time bar, TIPS ($0.00 format), SERVED count |
| Ticket rail | top, three tickets right of the title | tickets tilt −1.5°, +1°, −1° |
| Back wall | cream brick, top of screen to y 116 | three shelves on brackets |
| Potato shelf | over the fryer | one wicker basket of whole potatoes; hit area 22, 70, 74×34 |
| Griddle shelf | x 152–328, y 104 | left to right: sausage tray (hit 160, 84, 42×20), bacon pack (216, 88, 40×16), egg carton (270, 82, 46×22) |
| Bread shelf | over the toaster | white loaf at x 340, wheat at 386, pumpernickel at 432 (hits 46×44 at x−2, y 74, edge to edge, down to the toaster) |
| Counter band | y 116–196, warm grey | checker trim along its top |
| Fryer | 8, 124, 136×72 | steel grey housing; two baskets 44×58 at x 22 and 86, y 132; no knobs |
| Griddle | 150, 116, 180×62 | dark plate with a grid; 4 control knobs below it (red, grey, red, red; decorative only) |
| Toaster | right, "TOAST-O 4" | four slots at x 348, 378, 408, 438; a lever under each slot |
| Front counter | wood, y 196 to bottom | three plates, 96×24 at x 10, 112, 214, y 204; a ticket-number tag under each |
| Serve pass | 4, 246, 298×24 | dark strip, gold down-chevrons, a bell at the left |
| Trash can | can 38×52 at 337, 212; hit 318, 200, 78×70 | a large steel trash can with a lid and handle, just left of QUIT |
| QUIT | bottom right | "[B] QUIT" |

**Griddle spots.** Six egg spots in two rows of three: (218, 121), (254, 121), (292, 121), (218, 150), (254, 150), (292, 150). Four meat rows on the left of the griddle at x 156, y 120, 133, 149, 162. Tapping the carton cracks an egg into the first free egg spot. Tapping the bacon pack or sausage tray lays one piece in the first free meat row. If every spot is full, nothing happens.

**Controls, exactly.**
- Pick up by pressing on a source or a cooking item, and drop by releasing over a target (drag). A press and release in place, without moving more than 8 screen pixels, picks the item up instead (tap to pick up); the next tap on a target drops it there.
- While an item is held, a grab-hand cursor follows the pointer with the item under it, and every valid target gets a dashed gold outline. The trash can is always a target while something is held.
- Dropping somewhere invalid puts the item back where it came from (an egg or meat goes back on its griddle spot with its cook clock still running; a slice goes back to its slot; fries go back to their basket). A potato or a fresh slice taken from a loaf has nowhere to go back to, so it is simply dropped.
- **Sources:** loaf → one plain slice; potato basket → one handful of potatoes; carton/pack/tray → tap only (no dragging).
- **Fryer basket:** drop potatoes into an empty basket to start frying. Oil bubbles animate (2 frames, 2 fps) while a basket is full. Press a full basket to lift out the home fries.
- **Toaster:** drop a slice into an empty slot. It goes straight down and starts toasting. While down, the slot glows and only the smoke shows. Tap the lever to pop it up (the slice peeks out of the top of the slot at its current toast level) or to push it back down; toasting **resumes from where it was**, not from zero. A slice that is down cannot be grabbed.
- **Plates:** drop egg, meat, slice, or fries onto a plate. Each plate takes **one of each**; dropping a second of the same kind sends the item back. Tap an empty plate to make it the active one (gold frame). Press a plate that has food on it to pick up the whole plate.
- **Serving:** drag a plate into the serve pass. Its ticket is scored on the spot.
- **Trash:** drop anything (an item or a whole plate) in the trash can to throw it away. Tapping the can with nothing held clears the active plate.
- **QUIT** resets the whole shift.

**Doneness lookups** (`a` = seconds since the item started cooking):
```
egg(a)     = a < 4 ? raw    : a < 8  ? easy    : a < 12 ? medium : hard
bacon(a)   = a < 6 ? raw    : a < 12 ? crispy  : burnt
sausage(a) = a < 7 ? raw    : a < 14 ? browned : burnt
toast(a)   = a < 4 ? plain  : a < 9  ? toasted : burnt
fries(a)   = a < 6 ? raw    : a < 14 ? golden  : burnt
smoke(a)   = a < 4 ? none   : a < 7  ? white   : a < 9 ? grey : black
```
For toast, putting a slice back down sets its start time so that `a` picks up where it left off (plain 0, toasted 4, burnt 9). Smoke is 26×22, two frames, rising from the top of the slot.

**Sprites and colors** (all pixel art, drawn in code; sizes in game pixels).
- **Eggs** (one size for every stage): raw has a bluish-white white `#e4edf0` with a `#c7d6dc` edge and a bright yolk `#fbbf3a` with a white highlight. Over easy: white `#fff7ea`, runny orange yolk `#f2a23b`. Over medium: light yellow yolk `#f7d36a` with a darker ring. Over hard: white yolk `#f3ecd8`. Cooked eggs have a light yellow edge `#e8c48a`.
- **Carton:** four eggs standing in a tan carton; each egg top has a thin `#e8c48a` rim so it stands out from the cream wall.
- **Bacon** (raw → crispy → burnt): pink `#e88a8a` with fat stripes; red-brown `#b5553c` with gold flecks; near black `#4a2a22`. A shorter crop of the strip is used on plates and tickets.
- **Sausage** (two linked sausages): pink `#eba3a3`; browned `#9a5230` with grill marks; burnt near black.
- **Bread slices:** every bread is the cartoon slice shape (a rectangle with a wider rounded cap on top), 22×20. White is plain; whole wheat is tan with darker specks; pumpernickel is dark brown with specks. Each has plain, toasted and burnt colorings.
- **Loaves on the shelf:** each loaf is its plain slice seen face on, with three slices stepping back to the right behind it.
- **Potatoes:** large, dark, lumpy and oddly shaped (outline `#3a2412`, skin `#8a5a30`, with eyes and freckles), heaped in a wicker basket. Held potatoes show as a small handful.
- **Home fries:** a pile of cubes with a few green herb flecks on plates. Raw are pale (`#f3e2a8`), golden are `#e8a83a`, burnt are dark brown.
- **Fry baskets:** tall wire mesh in amber oil, skinny with grey steel around them.
- **Plates:** white oval with a soft shadow. Layout on the plate: egg at the left, slice in the middle, home fries at the right, meat laid across the front.

**Tickets.**
- A ticket shows the order number (`#21`), its table label, and four pictures: egg (at its doneness), bread (kind and toast level), meat (always crispy bacon or browned sausage) and golden home fries.
- New tickets: egg is one of easy, medium or hard (never raw); meat is crispy bacon or browned sausage; bread is any of the three kinds, either plain or toasted (never burnt).
- Local table labels: TABLE 1–5, COUNTER, BOOTH. New Yorkers are always TO GO.
- The active plate's ticket gets a rust border and an "ON PLATE" tab.
- After a serve, the ticket shows a stamp for 1.6 s and then is replaced by the next number. Stamps: PERFECT! +$3 (green `#3f8f7a`), TIP +$1 (gold `#c9953c`), NO TIP (brown `#6b4a3a`), NO PAY (red `#9b2d30`). New Yorker amounts show as +$5 and +$2.
- **New Yorker taxi tape:** a 20-cell band across the top of the ticket that alternates yellow `#f2c230` and black `#2b2230`, so 10 black marks. Marks remaining = `ceil(10 × (1 − age / 35))`, removed from the right. At 35 s the border flashes red `#e0383a`, switching on or off every 0.25 s for 1.5 s (three flashes); then the ticket is replaced and the walk-out counts as an unpaid plate.

**Scoring a plate, exactly.** For each of the four items:
- missing, or the wrong kind (wrong meat, wrong bread): **wrong**
- the right kind but burnt (meat, toast, fries): **burnt**
- the right kind at the wrong doneness (any egg mismatch, including raw; raw meat; toast plain vs toasted; raw fries): **poor**

Eggs never count as burnt. Then: two or more wrong → no pay; otherwise one wrong or any burnt → no tip; otherwise any poor → small tip; otherwise perfect. Paid plates add to SERVED and tips; unpaid ones add to Unpaid plates. Serving an empty plate does nothing.

**Shift.**
- The shift is 120 s. The clock ticks every 0.1 s and starts on the first press anywhere.
- The time bar is teal `#3f8f7a` and turns red `#d9534f` in the last 20 s.
- **The shift starts empty:** nothing on the griddle, in the fryer or in the toaster, and all plates empty.
- Opening tickets:
  - #21 TABLE 4: over medium, browned sausage, toasted pumpernickel
  - #22 COUNTER: over easy, crispy bacon, plain white
  - #23 TO GO (a New Yorker, its tape starting at 0 s): over hard, crispy bacon, toasted wheat
- When time runs out, everything stops and the end box shows Plates served, Bonus tips and Unpaid plates, with PLAY AGAIN.

**Tuning knobs for `src/data/breakfast.ts`:**
- `ROUND = 120`
- every stage threshold above
- smoke thresholds
- `NY_CHANCE = 0.3`, `NY_PATIENCE = 35`, `NY_MARKS = 10`, flash switches every 0.25 s for 1.5 s
- tips: perfect 3 / small 1 (New Yorker 5 / 2)
- stamp time 1.6 s
- spot counts: 6 eggs, 4 meats, 2 baskets, 4 slots, 3 plates

The difficulty is expected to need tuning after playtesting.

**Known prototype quirk:** in the design canvas's edit view, dragging a plate can stop following the pointer. Use the canvas's Play mode. The real game does not have this problem.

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

### Phase 6 — Passport (dropped)

Not built. The daily loop in Phases 11–14 replaced the passport on 2026-12-13. The text below stays as a record.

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

- **Doggone Pizza** (Baba Louie's), built: a platformer. Collect toppings, keep the pizza from the dogs, reach the oven. A shift is 2 minutes of orders; 3 pizzas delivered move the player up a level (1-3), and each level has its own room. It opens after 2 good shifts at Steam. It replaced Dough Toss.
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
- **Pay.** Each customer who leaves with candy pays $0.50 × the level of their order × the tip. A shift's pay is the sum. For example, a perfect bag at level 4 pays $3. Pay goes toward rent in the daily loop.
- **End of shift.** Perfect, OK and Upset counts, the pay, and tomorrow's weekday and level, then [A] NEXT DAY.

**HUD:** the title panel (COCO'S CANDY SHOP, Main St · weekday, level pips and dots, GUEST n/total, PAY), the bubble, the ×n bag count, and [B] EMPTY BAG.

**Logic tests (`src/logic/candyShop.ts`):**
- `makeOrder`: the right size for each level, no doubles below level 3, at most 3 of one candy.
- Bag scoring and the 50% and 100% cutoffs.
- The bag can't hold more than the order.
- Level up after 5 perfect bags and down after 2 upset in a row, including the row being broken.
- Pay for each outcome and for NY visitors.
- Weekday versus weekend shift size and NY visitor odds.

**Decided (2026-12-13, see `docs/decisions/cocos-candy-shop.md`):** Coco's replaces Town Hall on the map; a shift pays but never stamps, and the pay goes nowhere until the day loop; there are no days yet (always a Monday shift, no NEXT DAY); every jar tap is final (no Empty Bag); the ×n count stays; no patience cue; the keyboard moves a cursor over the jars. These override the Days, Empty Bag and end-of-shift lines above until Phases 11–13.

**Done when:** it's playable on a phone with every jar an easy tap target (at least 24 game pixels), the level is saved between visits, and `npm test` and `npm run build` pass.

### Phase 10A — Player accounts

Build this before Phase 11. A player makes an account with a username and a password, so their progress and their leaderboard row belong to them on any device. It has its own number so that Phases 11–14 keep theirs.

**Worker (`worker/`):**
- **Tables.** A new D1 migration adds `password_salt`, `password_digest`, `save_json`, and `save_updated_at` to `players`, and makes a `sessions` table (`player_id`, `token_digest`, `created_at`, `expires_at`).
- **Sign up.** `POST /accounts` with `{ username, password }` makes the account and answers with a session token. Username rules are the leaderboard name rules (3–10 letters, digits, and single spaces; unique; the rude-word list). Password: 8–72 characters, no other rules.
- **Log in.** `POST /sessions` with `{ username, password }` answers with a new session token. A wrong username and a wrong password give the same error, so the answer doesn't show which names exist.
- **Log out.** `DELETE /sessions/me` deletes that session.
- **The save.** `GET /saves/me` and `PUT /saves/me` read and write the account's save. The server checks only that it is a JSON object with a `version` number and is under 16 KB. It doesn't read the fields, so save version 2 (Phase 11) and later versions need no Worker change.
- **Password storage.** Never store or log the password. Hash it with PBKDF2-SHA256 through the Workers Web Crypto API, with a random 16-byte salt for each account. Use the highest iteration count the Workers runtime allows; check the current Cloudflare docs for that number before building. Compare digests in constant time. No new packages.
- **Sessions.** A random 32-byte token; the database keeps only its SHA-256 digest, as it does for the leaderboard token now. A session ends after 30 days.
- **Rate limit.** Sign-up and log-in share the existing write limit. Log-in also has a limit for each username: 5 wrong tries, then a 15-minute wait.
- **No email, so no password reset.** The sign-up screen says so plainly, and tells the player not to use a password from another site. To remove an account, I delete its row by hand; put the command in `worker/README.md`.
- **Existing leaderboard players.** A device that holds a leaderboard token can claim its name: `POST /accounts` with the old Bearer token sets a password on the same row. Rows that nobody claims stay on the board.

**Game:**
- **Account scene.** Opened from the Title menu, with Sign Up, Log In, and Log Out. It replaces the Name Entry scene. The username and password boxes are real HTML inputs laid over the canvas, so a phone shows its own keyboard and a password manager can fill them. The password shows as dots and has a show/hide button. (Changed on 2026-12-13 from the letter grid; see `DECISIONS.md`.)
- **Code.** `src/state/account.ts` keeps the username and session token in `localStorage`. The requests go in `src/net/`. Only those two places know about accounts.
- **At log-in,** load the save from the server. If the device also has a save (from before accounts, or from a session that ended), ask which one to keep.
- **While logged in,** send the save to the server each time the game saves locally. If the network is down, keep playing and try again at the next save. The game never waits on the server.
- **An account is mandatory.** With no account on the device, the Title screen opens the Account scene in place of its menu. A logged-in player can play with no network. The Title menu shows who is logged in. (Changed on 2026-12-13 from "guest play stays".)
- **Leaderboard.** It needs an account from now on. Remove the token-only `POST /players` path once the claim path works.

**Tests:** Worker specs for sign-up, log-in, a wrong password, a taken name, an expired session, the rate limit, a save round trip, a save that is too big, and claiming an old row (use Faker for names and passwords). Game specs for the account state and for the choice between a guest save and a server save.

**Done when:** I can sign up on my laptop, log in on my phone with the same username and password, and continue the same game there; a wrong password is refused; nobody can reach the menu with no account; and a logged-in player can still play offline.

### Phase 11 — The day: clock, weekdays, and going home

The first step of the daily loop. See `docs/ARCHITECTURE.md` for how the code is laid out.

- **Day logic in one place.** Put the calendar, opening hours, closing time, and curfew in `src/logic/day.ts` (pure, tested) and their numbers in `src/data/day.ts`. Scenes and minigames never check the weekday themselves.
- **Clock.** The HUD clock shows the weekday and the time (it already does: `src/logic/clock.ts`). A new game starts on a Monday morning, so the first days are quiet. A whole day takes about 5 to 7 real minutes since 2026-12-24 (see "Shorter days" in `DECISIONS.md`): 1 real second is 3 game minutes.
- **Shifts use clock time.** On the street, 1 real second is 3 game minutes, and the clock stands still during dialogue. A minigame takes a flat amount of game time instead (`src/data/shiftTimes.ts`): Trim the GB 30 minutes, Curtain Call 1 hour, Coco's and Scoop Stack 3 hours, Steam 5 hours, Breakfast Rush 6 hours. A shop refuses a new shift when there isn't enough time left before closing.
- **Opening hours.** Each stop can have its own hours in `src/data/stops.ts` (for example the Mahaiwe in the evening). Start with every stop open 9:00 AM–9:00 PM.
- **Going home.** At closing time the HUD tells the player to go home. They walk to their home's door, or to the bus stop or parking spot at the edge of the map if they live out of town (Phase 12). Arriving ends the day.
- **Curfew.** If the player isn't home by curfew (start with 11:00 PM), they pass out: they lose a share of the day's money (start with 25%) and wake up 2 hours late.
- **Day end.** A **DayEnd** scene lists each shift (business, pay), the day's total, and the money now held. Then the next day starts at home.
- **Save version 2.** Add `money` (cents), `day`, and `minuteOfDay`. Upgrade version 1 saves: `tips` becomes `money`, the character and best scores stay, the day starts at 1. Write the upgrade as its own tested function (`v1ToV2`) so later versions can chain onto it. The game saves at the start of each day and after each shift; for a logged-in player each save also goes to the server (Phase 10A).

**Logic tests:** weekday for a day number, the "too late for a shift" rule, closing and curfew, the pass-out penalty, and the version 1 to version 2 save upgrade.

**Done when:** I can work shifts on Monday, watch the clock move after each one, walk home at closing time, see the DayEnd screen, and wake up on Tuesday; missing curfew costs money; and an old save loads with its tips as money.

### Phase 12 — Rent and where you live

**Status (2026-12-23):** the first part is built ahead of Phase 11, for issue #3: one home, $200 a week ($500, then $250, until 2026-12-24), a letter from the landlord, rent taken at the end of Sunday, and eviction when the money is short. The housing ladder, the lease, the choice screen, the landlord on the map and the numbers below are not built. See "Weekly rent" in `DECISIONS.md`.

- **Rent is weekly.** Rent is due every Sunday night, on the DayEnd screen. The game starts on a Monday, so the first rent comes after a full week of work. All rent numbers go in `src/data/housing.ts` and the math in `src/logic/rent.ts`.
- **Housing.** The player lives in one of a short ladder of places. Closer costs more; farther costs less but leaves less play time each day, because the commute comes out of the day. The first two places have their numbers; the rest are to be tuned with the economy model (see "Starting numbers" below).

| Place | Weekly rent | Play time each day |
|---|---|---|
| Room above a Main Street shop | $1,000, rising to $1,100 after week 4 | the full day, 9:00 AM–9:00 PM |
| Housatonic | $950 | the day ends at 8:00 PM (one hour less) |
| Apartment elsewhere in Great Barrington | to be tuned | 30 minutes less |
| Sheffield or Lee | to be tuned | 1 hour 30 minutes less |
| Pittsfield | to be tuned | 2 hours 30 minutes less |

- **Places on the map.** Town names are plain text, like the business names. Each place has a spawn point in the map's `interactables` layer. The lost play time is game minutes taken off the clock (Housatonic: the last bus leaves at 8:00 PM); there is no second map.
- **The choice.** A lease runs 4 weeks. Every player starts in the room above a Main Street shop. At the end of week 4 the landlord raises its rent to $1,100. The player chooses: pay $1,100 and keep the full day, or move to Housatonic for $950 and lose an hour each day. Later leases rise 10% each time. A choice screen shows both options with their rent and the hours left for work.
- **The choice should depend on skill.** With the starting numbers, the hour in Housatonic costs a novice about $86 a week, an average player $159 and an expert $237, against $150 a week saved in rent. So moving pays off for novices, and average and expert players should stay. Keep that true when tuning.
- **Can't pay?** The player has to move to the next cheaper place. If they're already in the cheapest place, the run ends ("EVICTED"), showing the weeks survived; then a new run starts on Monday of week 1 with $0. Best scores and the character stay.
- **Landlord.** A landlord NPC explains the loop in two sentences on day 1.
- **Save:** add `housing`, `weeklyRent`, `leaseEndsWeek`, and `weeksPaid`.

**Starting numbers.** These come from the economy model (the "Main Street Quest economy model" spreadsheet on claude.ai, which works out each job's game time, pay per shift and weekly pay for novice, average and expert players). They are starting values to tune in playtests; put each one in a data file, not in the logic.

| Job | Pay rule |
|---|---|
| Scoop Stack | $2 per correct scoop, $5 for a win, $0.25 per second left on a win |
| Curtain Call | $10 for a win, one time a day (changed 2026-12-23) |
| Breakfast Rush | $7 per paid plate, plus the tips in Phase 4 |
| Coco's Candy Shop | $0.50 × level × tip per customer (Phase 10) |
| Trim the GB | $10 at 90% aim or higher, $7 at 70%, $5 at 50%, $3 below that, one time a day |

- **Busy days (Friday–Sunday):** jobs pay 30% more (except Coco's, which has more customers instead), and wins, hits and plates come 15% less often. New Yorkers are 1 in 10 customers on quiet days and 1 in 3 on busy days; in Scoop Stack, Curtain Call and Trim the GB they add 50% to the pay.
- **What a week pays (closest home, two shifts of each job a day plus one Trim the GB):** about $1,260 for a novice, $2,320 for an average player and $3,660 for an expert. Against $1,000 rent, an average player keeps about $1,300 a week.

**Logic tests:** weekly rent charged only on Sunday night, the rent rise at the end of each lease, play time lost for each place, can't-pay moves you down a step, eviction at the bottom step, and the run reset.

**Done when:** a new player understands the goal from the landlord without help, rent is taken on Sunday night of week 1, the rent screen offers "pay $1,100 or move to Housatonic" at the end of week 4, living in Housatonic visibly ends the day at 8:00 PM, and missing rent at the cheapest place ends the run.

### Phase 13 — Busy weekends and New York visitors

- **Weekday profiles.** Each weekday gets a profile in `src/data/days.ts`: Monday–Thursday quiet, Friday busy, Saturday and Sunday the busiest. A profile sets a difficulty level and the share of customers who are New Yorkers.
- **Shift conditions.** When a shift starts, `src/logic/day.ts` builds its conditions from the profile: the difficulty and the list of customers. Every minigame reads these instead of the calendar. Each game maps difficulty to its own knobs (for example a faster slide in Scoop Stack, denser notes in Curtain Call, less time in Trim the GB).
- **New Yorkers.** A customer type with less time on their task and a bigger tip. They show up mostly on weekends and look different (for example a tote bag and a phone in hand), so players see them coming.
- **Games that already have rules for this keep them.** Breakfast Rush (Phase 4) and Coco's Candy Shop (Phase 10) already define their own New Yorker and weekday rules. Don't change those games' rules here; only feed them the weekday and customer list from the shift conditions, so the odds come from one place.

**Logic tests:** the profile for each weekday, shift conditions for a quiet and a busy day, and each game's difficulty mapping.

**Done when:** a Saturday shift is clearly harder and better paid than a Tuesday shift in every playable game, and New Yorkers appear more often on weekends.

### Phase 14 — Remove the passport

**Status (2026-12-21):** done early, before Phases 11–13, except for the leaderboard, which ranks by money, not by weeks paid (no `weeks_paid` column yet). See "Passport removed" in `DECISIONS.md`.

- Delete `stamps` from the save (save version 2 already drops them), from `src/state/progress.ts`, from the stop data, and from dialogue. Rewrite shopkeeper lines that talk about stamps to talk about work and pay.
- **HUD.** The clock box shows the weekday, the time, the money, and today's rent. It replaces the stamp count. Remove the Passport button and the P key.
- Drop the Monument Mountain ending.
- **Leaderboard.** The Worker in `worker/` ranks by stamps. Rank instead by most weeks of rent paid in one run, then money earned in that run, then who got there first. Change the D1 columns (`stamps` goes; add `weeks_paid`), the API fields, and the Leaderboard scene. Old rows start at 0 weeks.
- Where a minigame's "Done when" says it stamps the passport (including Phases 3, 4, and 9), read that as "pays for the shift."

**Done when:** no screen or line talks about stamps or a passport, the leaderboard ranks by weeks paid, and `npm test` and `npm run build` pass in both the game and `worker/`.

---

## Working agreements

- Commit at the end of each phase with a clear message. Keep commits small inside a phase.
- Run `npm test` and `npm run build` before saying a phase is done.
- When you need a design decision this plan doesn't cover, make a reasonable choice, note it in `DECISIONS.md` (or in the minigame's file in `docs/decisions/`), and keep going. Ask only when a choice would be expensive to undo.
- To test on my phone during development, run `npm run dev -- --host` and tell me the LAN URL.
