# Main Street Quest — Build Plan

A retro top-down game set in downtown Great Barrington, MA. The player walks Main Street and Railroad Street, talks to shopkeepers, and works short minigame shifts at local businesses to earn money. Rent is due at the end of each game day, and the goal is to pay it for as many days as possible. The look is early Pokémon / Stardew Valley: chunky pixel art, wood-framed dialogue boxes, and a small fixed resolution scaled up.

(Until 2026-12-13 the goal was to collect stamps in a "Main Street Passport." The rent loop replaced it; see Phases 10–12. Phases 0–9 still speak of stamps and the passport where they describe what was built at the time.)

This plan is written for Claude Code. Work through it one phase at a time. At the end of each phase, stop, summarize what changed, and tell me how to try it before starting the next one.

## Goals and constraints

- **Mobile-first, no app stores.** The game runs in a phone browser and installs as a PWA ("Add to Home Screen"). It must also work on desktop with a keyboard.
- **Engine:** Phaser 4, TypeScript, bundled with Vite. Scaffold with `npm create @phaserjs/game@latest` and pick Web Bundler → Vite → TypeScript. (Changed from JavaScript on 2026-09-27; see `DECISIONS.md`.)
- **Allowed dependencies:** `phaser`, `vite`, `vitest`, `vite-plugin-pwa`, and `typescript`. Ask before adding anything else.
- **A small server for accounts.** The Cloudflare Worker in `worker/` (added for the leaderboard; it replaced a Rails API on 2026-12-13) also holds player accounts and their saves from Phase 10. The game must still start and play as a guest with no network, with state in `localStorage`; a guest has no leaderboard row and no save on the server. See `DECISIONS.md`.
- **I'm newer to JavaScript** (my background is Ruby). Keep code plain and readable, and prefer small, well-named functions over clever abstractions. Add a short comment at the top of each file explaining what it does.

## Visual spec

Mockups are in `docs/mocks/` as `.dc.html` files. They won't render on their own, but their inline SVGs are drawn on the game's real 480×270 pixel grid (shown at 2×), so the `path` coordinates can be ported directly into sprites and tiles. (The first set, used for Phases 1–5, was drawn on a 240×160 grid. The 480×270 set replaced it on 2026-12-13; see Phase 9.)

| Mockup file | Screen |
|---|---|
| `Main.dc.html` | Title screen |
| `Overworld.dc.html` | Overworld at Main St × Railroad St |
| `Passport.dc.html` | Passport menu (not used after Phase 12; there is no mockup yet for the log-in, rent, or day-end screens) |
| `SoCo.dc.html` | Scoop Stack minigame |
| `Mahaiwe.dc.html` | Curtain Call minigame |
| `GBEats.dc.html` | Breakfast Rush minigame |
| `GBEatsStages.dc.html` | Breakfast Rush cook stages: every food sprite state and its timing |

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
    stops.ts           the 8 stops (name, street, minigame key)
    rent.ts            rent, pay, and day-length numbers, all in one place
    dialogue.ts        all NPC lines, keyed by id
    charts/            rhythm-game note charts (JSON)
  state/
    save.ts            load/save/reset to localStorage, versioned
    account.ts         the logged-in username and session token
  net/                 requests to the Worker (accounts, saves, leaderboard)
  logic/               pure game logic, no Phaser imports (unit-tested)
    scoopStack.ts
    breakfast.ts
    curtainCall.ts
    rent.ts            pay for a shift, rent for a day, what happens at day end
  scenes/
    Boot.ts            load assets, fonts, generate placeholder textures
    Title.ts
    Overworld.ts
    UI.ts              HUD + dialogue, runs on top of Overworld
    Account.ts         sign up, log in, log out
    DayEnd.ts          rent bill at the end of each day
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
- **Scene flow.** Minigames always exit with `this.scene.start('Overworld', { result })`, where `result` is `{ stopId, passed, score }`. Overworld applies the result, pays the player for the shift, moves the clock forward, updates the save, and shows the shopkeeper's win or lose line.

**Save format** (`localStorage` key `msq-save`), versioned so it can be migrated later:

```js
{ version: 2, character, money: 0, day: 1, daysPaid: 0, bestScores: {}, sideBests: {}, dayMinutes: 540, lastPosition: { x, y } }
```

Money is in cents. Version 1 (used through Phase 9) had `stamps` and `tips` in place of `money`, `day`, and `daysPaid`. Phase 11 upgrades a version 1 save: `tips` becomes `money`, the character and best scores stay, the stamps go, and the day starts at 1.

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

| id | Business | Minigame (the job) | Built in phase |
|---|---|---|---|
| soco | SoCo Creamery | Scoop Stack | 3 |
| gbeats | GB Eats | Breakfast Rush | 4, reworked in 9 |
| mahaiwe | Mahaiwe Performing Arts Center | Curtain Call | 5 |
| baba | Baba Louie's | Dough Toss | 8 (stub until then) |
| triplex | Triplex Cinema | Popcorn Panic | 8 (stub) |
| coop | Berkshire Food Co-op | TBD | 8 (stub) |
| townhall | Town Hall | TBD | 8 (stub) |
| riverwalk | Housatonic River Walk | TBD | 8 (stub) |

A stub stop has a door and a shopkeeper who says the game is "coming soon." It pays nothing.

From Phase 11, each playable stop is a job: one play is one paid shift. There is no ending; the run goes on until the player cannot pay rent. (Before Phase 12, each stop gave a passport stamp, and all 8 stamps opened the Monument Mountain trail.)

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

### Phase 6 — Passport (dropped)

Not built. The rent loop in Phases 10–12 replaced the passport on 2026-12-13. The text below stays as a record.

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

### Phase 10 — Player accounts

The first step of the rent loop. A player makes an account with a username and a password, so their progress and their leaderboard row belong to them on any device.

**Worker (`worker/`):**
- New D1 migration: add `password_salt`, `password_digest`, and `save_json` to `players`. Add a `sessions` table (`player_id`, `token_digest`, `created_at`, `expires_at`).
- `POST /accounts` with `{ username, password }` makes the account and answers with a session token. Username rules are the leaderboard name rules (3–10 letters, digits, and single spaces; unique; rude-word list). Password: 8–72 characters, no other rules.
- `POST /sessions` with `{ username, password }` logs in and answers with a new session token. A wrong username and a wrong password give the same error, so the answer does not show which names exist.
- `DELETE /sessions/me` logs out and deletes that session.
- `GET /saves/me` and `PUT /saves/me` read and write the account's save. Check the save's shape and size on the server.
- **Password storage.** Never store or log the password. Hash it with PBKDF2-SHA256 through the Workers Web Crypto API, with a random 16-byte salt for each account. Use the highest iteration count the Workers runtime allows; check the current Cloudflare docs for that number before building. Compare digests in constant time. No new packages.
- **Sessions.** A random 32-byte token; the database keeps only its SHA-256 digest, as the leaderboard token does now. Sessions end after 30 days.
- **Rate limit.** Sign-up and log-in share the write limit, and log-in also has a limit for each username (5 wrong tries, then a 15-minute wait).
- **No email, so no password reset.** The sign-up screen says so plainly, and tells the player not to use a password from another site. To remove an account, I delete its row by hand; write the command in `worker/README.md`.
- **Existing leaderboard players.** A device that holds a leaderboard token can claim that name: `POST /accounts` with the old Bearer token sets a password on the same row. Rows that nobody claims stay on the board.

**Game:**
- An **Account** scene, opened from the Title menu, with Sign Up, Log In, and Log Out. It replaces the Name Entry scene; reuse its on-screen keyboard for the username. The password field shows dots and has a show/hide button.
- `src/state/account.ts` keeps the username and session token in `localStorage`. `src/net/` holds the requests.
- At log-in, load the save from the server. If the device also has a guest save, ask which one to keep. While logged in, send the save to the server when the game saves locally; if the network is down, keep playing and try again at the next save.
- **Guest play stays.** New Game works with no account and no network. The Title screen shows who is logged in.
- The leaderboard needs an account from now on. Remove the token-only `POST /players` path once the claim path works.

**Tests:** Worker specs for sign-up, log-in, wrong password, taken name, expired session, rate limit, save round trip, and claiming an old row (use Faker for names and passwords). Game specs for the account state and for the choice between a guest save and a server save.

**Done when:** I can sign up on my laptop, log in on my phone with the same username and password, and continue the same game there; a wrong password is refused; and a guest can still play offline.

### Phase 11 — Earn money each day

Each minigame becomes a job. The stamps stop mattering here, and Phase 12 removes them.

- **Money.** One number in the save, in cents, shown in the HUD. It replaces `tips`.
- **Pay.** Every playable stop pays for a shift: a base amount for passing, plus a bonus from the score. A failed or quit shift pays a small amount or nothing. Breakfast Rush (or Order Up!, until Phase 9 finishes) pays its tips as it does now. Side games such as Trim the GB pay too.
- **The day.** A day runs from 9:00 AM to 9:00 PM. A shift takes game time (start with 2 hours), so a day holds about 6 shifts. The clock still ticks slowly while the player walks. A shop refuses a new shift when there is not enough time left before 9:00 PM.
- **All numbers in one file.** Put base pay, bonus rates, shift length, and day length in `src/data/rent.ts`, and the math in `src/logic/rent.ts`, so they are easy to tune.
- **Save version 2.** Add `money`, `day`, and `daysPaid`; upgrade version 1 saves as the Save format section says.
- **After a shift,** the shopkeeper says what the shift paid, and the HUD money counts up.

**Logic tests:** pay for each game at several scores, shift time, the "too late for a shift" rule, and the version 1 to version 2 save upgrade.

**Done when:** I can work shifts at SoCo, GB Eats, and the Mahaiwe, watch the money and the clock change after each one, and see both survive a reload and a log-in on another device.

### Phase 12 — Pay the rent, and remove the passport

- **Rent.** Rent is due at 9:00 PM each day. Start with $20 on day 1, plus $5 for each later day, in `src/data/rent.ts`. Tune it so day 1 needs about 2 good shifts and the rent passes what a perfect day can earn somewhere near day 15.
- **HUD.** The clock box shows the day, the time, the money, and the rent due today. It replaces the stamp count. Remove the Passport button.
- **Landlord.** Add a landlord NPC by the player's apartment door on the map. Talk to them to pay early and end the day, or wait: at 9:00 PM the **DayEnd** scene opens by itself.
- **DayEnd scene.** It lists each shift's pay, the day's total, the rent, and the money left. If the player can pay: take the rent, add 1 to `daysPaid`, and start the next day at 9:00 AM outside the apartment. Money left over carries to the next day.
- **If the player cannot pay,** the run ends. Show "EVICTED", the days paid, and the best run; then start a new run at day 1 with $0. Best scores and the character stay.
- **Leaderboard.** Rank by most days paid in one run, then by money earned in that run, then by who got there first. Change the Worker columns and caps (`stamps` goes; add `days_paid`), the API fields, and the Leaderboard scene. Old rows start at 0 days.
- **Remove the passport.** Delete `stamps` from the save, from `src/state/progress.ts`, from the stop data, from dialogue, and from the Worker. Drop the Monument Mountain ending. Rewrite shopkeeper lines that speak of stamps to speak of work and pay.
- **Dialogue.** A first-day line from the landlord explains the loop in two sentences.

**Logic tests:** rent for a given day, day end with enough and with too little money, carry-over, run reset, and leaderboard order.

**Done when:** a new player understands the goal from the landlord without other help, a full day takes 5–8 real minutes, missing rent ends the run and starts a new one, no screen or line speaks of stamps or a passport, and `npm test` and `npm run build` pass in both the game and `worker/`.

---

## Working agreements

- Commit at the end of each phase with a clear message. Keep commits small inside a phase.
- Run `npm test` and `npm run build` before saying a phase is done.
- When you need a design decision this plan doesn't cover, make a reasonable choice, note it in `DECISIONS.md`, and keep going. Ask only when a choice would be expensive to undo.
- To test on my phone during development, run `npm run dev -- --host` and tell me the LAN URL.
