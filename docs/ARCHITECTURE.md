# Main Street Quest: long-term architecture plan

Dec 13, 2026 · Meghan. Living version: Claude Doc "Main Street Quest: long-term architecture plan". Diagrams below are Mermaid redraws of the doc's figures.

> **Note (2026-12-13).** This was written against commit `b99f56d`. Since then `main` has moved to 480×270 and replaced the Rails leaderboard with a Cloudflare Worker (`worker/`), so "The game today" and the Rails mentions are out of date. `docs/PLAN.md` Phases 11–14 are the build steps for the daily loop. Where the two differ, PLAN.md wins. Rent there is due every Sunday night, as below, with a 4-week lease and the numbers set on 2026-12-20.

## Summary

Main Street Quest becomes a Stardew-style money game. Each day you work Main Street's minigames for cash, get home before the day ends, and pay rent. The Passport and stamps go away. The code is a good base for this: rules already live apart from rendering in `src/logic/`, there are 222 tests, the clock already counts weekdays, and Order Up! already saves tips in cents. What's missing is a day-and-money layer, plus the scaling work that 8 stops and a 480×270 screen need.

The five changes:

1. **A day loop and economy.** Pure, tested logic for the calendar, closing time, going home, rent, housing and customers. It decides how hard each minigame is today and how much clock time it uses.
2. **A minigame contract.** Each business is one registered module: a pure rules file, a scene, and a manifest. It takes today's difficulty in and hands money back. A shared shell gives it the HUD, quit, pause and end banner.
3. **Layout from the screen size, not pixel constants.** UI is placed by anchors and a safe-area grid, so the Phase 9 move to 480×270 is the last resolution change that touches every scene.
4. **Content as data.** Stops, customer types, housing options, weekday profiles and tuning numbers sit in typed data files with validation tests.
5. **Save migrations.** Ordered, tested steps (v1 → v2 → …), so today's stamp saves upgrade to money saves instead of being wiped.

This plan sits beside `docs/PLAN.md` (what to build, phase by phase) and `DECISIONS.md` (choices made along the way). It covers how the code should be shaped so those phases stay cheap.

## Game design: the daily loop

The goal of each week is to earn enough to pay rent. The world clock runs while you walk. Every shift at a business uses up clock time. When closing time comes you have to get home, and Sunday night is rent night.

```mermaid
flowchart LR
    wake[Wake at home<br/>new day, weekday shown] --> commute[Commute in<br/>time set by housing]
    commute --> work[Work a shift<br/>harder Fri to Sun]
    work --> closing{Closing time?}
    closing -- "no: next shop" --> work
    closing -- yes --> home[Get home by curfew<br/>late: pass out, lose cash]
    home --> ledger[Day ledger<br/>cash earned today]
    ledger --> sunday{Sunday night?}
    sunday -- no --> wake
    sunday -- yes --> rent[Pay rent<br/>lease end: pay more or move farther]
    rent --> wake
```

The player loses a day's earning time in two ways: a longer commute, and getting home late. Both are tied to where you live, which is the game's main long-term choice.

### Clock and calendar

- The clock already tracks weekdays (`src/logic/clock.ts`). Today day one is a Saturday at 2:00 PM, and one game minute passes every 2 real seconds. That makes a full day about 48 real minutes, much longer than Stardew's. Speed and day length become tuning values; a day should run 12–15 real minutes.
- Proposed: start the game on a Monday morning, so the first days are quiet and teach the games before the weekend rush.
- The clock runs in the overworld. A minigame round is short in real time (30–120 s), so it charges a fixed block of game time instead (for example, one shift = one game hour). That keeps the day readable.
- Businesses can have opening hours (the Mahaiwe in the evening, a breakfast spot in the morning). That gives the day a route to plan, as in Stardew.

### Going home

- At closing time the HUD says go home. You must walk to your home's tile, or the bus stop or car if you live out of town, before curfew.
- Missing curfew: you pass out, lose a share of the day's cash, and wake up later the next day. This mirrors Stardew's 2 AM rule.
- The end-of-day ledger lists each shift: business, customers served, money earned, and the running total toward rent.

### Rent and housing

Rent is due weekly, on Sunday night. A lease runs a few weeks. At each lease end the landlord raises the rent, and you choose: pay more and stay close, or move farther away for less rent and a longer commute. Not making rent forces the move.

| Housing (proposed ladder) | Rent | Commute each way | Day effect |
| --- | --- | --- | --- |
| Room above a Main Street shop | highest | none | full working day |
| Apartment elsewhere in Great Barrington | high | short walk | lose a little at each end |
| Housatonic | medium | short drive or bus | start later, leave earlier |
| Sheffield or Lee | low | longer drive | noticeably shorter day |
| Pittsfield | lowest | long drive | shortest day |

All rents and commute times are tuning values in `src/data/housing.ts`, to be set by playtest. The town names are real nearby places; they appear only as text, like the business names.

### Weekdays and weekends

Friday to Sunday are busier: more customers, harder minigames, and more money on the table. Each weekday gets a profile, and every minigame reads it.

| Day | Crowd | Difficulty | New Yorker share |
| --- | --- | --- | --- |
| Mon–Thu | quiet | base tuning | few |
| Fri | busy | harder | some |
| Sat–Sun | rush | hardest | many |

"Harder" means each game's own knobs move: shorter ticket patience and faster arrivals in Breakfast Rush, a faster slide and tighter landing in Scoop Stack, denser notes in Curtain Call, less time in Trim the GB.

### New York visitors

New Yorkers are a customer type. They give you less time on their task and tip more when you make it. On ticket games they get a shorter patience bar; on single-task games their order shortens the round. They show up mostly on weekends and get their own look (a tote bag, a phone in hand) so the player sees them coming.

## The game today

The repo is about 8,400 lines of TypeScript in `src/`, plus a small Rails leaderboard. It runs Phaser 4 at 240×160. Phase 9 (480×270 and Breakfast Rush) is planned but not started: `src/layout.ts` still says 240×160.

```mermaid
flowchart TB
    scenes["scenes/ (Phaser): draw, read input, switch scenes by hand<br/>Boot, Title, Options, Calibrate, CharacterSelect, Leaderboard, NameEntry<br/>Overworld (541 lines) + UI overlay<br/>Minigames: ScoopStack, OrderUp, CurtainCall, HedgeTrim<br/>also map/ and audio/"]
    scenes --> ui["ui/ + art/<br/>panels, buttons, HUD; code-drawn art, PNGs"]
    scenes --> logic["logic/<br/>pure rules, no Phaser; 222 Vitest tests"]
    scenes --> data["data/<br/>stops, dialogue, rhythm chart JSON"]
    scenes --> state["state/ + net/<br/>save v1, settings, leaderboard client"]
    state --> ls[(localStorage<br/>msq-save, msq-settings)]
    state --> rails[(Rails API :3030<br/>optional, SQLite)]
```

The rules layer (accent) is the strongest part: every minigame's timing, scoring and win checks are plain functions with tests. The weak joints are above it. Scenes switch with `this.scene.start(...)` calls (25 of them) spread over 13 files, and each minigame rebuilds its HUD and exit by hand.

| Area | What exists | Where |
| --- | --- | --- |
| Playable stops | Scoop Stack, Order Up! (to be replaced by Breakfast Rush), Curtain Call | `src/scenes/minigames/`, `src/logic/` |
| Side games | Trim the GB (Jack), best score only, no stamp | `src/data/sideGames.ts` |
| Stub stops | Baba Louie's, Triplex, Co-op, Town Hall, River Walk | `src/data/stops.ts` (`minigame: null`) |
| World | 60×24 tile map built by script, Tiled format, grid movement, joystick, tap-to-walk | `src/map/`, `scripts/build-map.ts` |
| Art | Placeholder art painted in code; characters exported to editable PNGs | `src/art/`, `public/assets/` |
| Audio | Web Audio synth; rhythm timing on the audio clock with calibration | `src/audio/` |
| Persistence | One save schema (`version: 1`), settings and leaderboard token kept apart | `src/state/` |
| Online | Optional Rails API, name + secret token, self-reported scores | `server/` |
| Not yet built | Day loop and rent, PWA/offline, portrait handling, sound effects (the planned Passport is dropped) | PLAN.md Phases 6–7 |

## Goals and constraints

The architecture has to make the eighth stop as cheap as the fourth, and keep every old save loading. The constraints below come from `docs/PLAN.md` and `DECISIONS.md`. The architecture keeps them rather than reopening them.

| Goal | What it means for the code | Source |
| --- | --- | --- |
| 8 businesses to work at, plus side games | Adding a minigame touches a registry and its own folder, not Overworld, main.ts and save.ts | PLAN.md, stops table |
| Mobile-first browser game, installable as a PWA, offline | Every asset is local and precached; nothing needs the network to play | PLAN.md, Phase 7 |
| Keyboard and touch for every screen | Input goes through one action layer, not raw key codes in each scene | PLAN.md, goals |
| 480×270, 16×16 tiles, 16×24 characters | No pixel coordinates tied to one screen size | PLAN.md, Phase 9 |
| Old saves upgrade instead of being wiped (stamps go, tips become money) | Ordered save migrations with tests | PLAN.md, save format; Phase 9 "done when" |
| Art can be swapped without code changes | Stable texture keys with documented frame sizes; code art is only a fallback | PLAN.md, art approach |
| Real business names in one place, no logos | `stops.ts` stays the only file that names businesses | PLAN.md, rules |
| Plain, readable code for a Ruby developer new to JS | Few abstractions; each one small, named for what it does, and commented | PLAN.md, goals |
| Small dependency list (phaser, vite, vitest, vite-plugin-pwa, typescript) | No state library, ECS or UI framework; build the small pieces in-repo | PLAN.md, goals |
| Leaderboard is optional | The game must never block on the server | DECISIONS.md, Leaderboard |
| A daily loop: weekdays, closing time, go home, weekly rent | Calendar, curfew, rent and housing are pure logic with tests, like the minigame rules | Design change, 2026-12-13 |
| Fri–Sun harder; New Yorkers give less time per task | Every minigame takes a difficulty input; no game reads the calendar or customer list itself | Design change, 2026-12-13 |
| Housing trades rent against working time | Commute is game minutes taken from housing data, not a second map | Design change, 2026-12-13 |

One goal is not in PLAN.md yet: **playtest speed**. Most recent commits are playtest tweaks ("20% skinnier", "3 times bigger hedge", "30-second clock"). Tuning numbers should live in data files and a dev panel, so a tweak doesn't need a code edit.

## Target architecture

The target keeps today's best rule (rules apart from rendering) and adds a minigame layer between screens and the core. It also adds \`day/\` to the core: the calendar, curfew, rent, housing and crowd logic, all pure and tested. A new business then means a rules file, a scene drawn inside the shell, a manifest line, and some data.

```mermaid
flowchart TB
    subgraph Platform["Platform (serves every layer)"]
        flow[flow.ts<br/>scene changes]
        actions[actions.ts<br/>keys, touch, pad]
        life[lifecycle.ts<br/>pause, save, rotate]
        audio[AudioDirector<br/>music, sfx, mute]
    end
    subgraph Screens
        menus[Menus<br/>title, options, board]
        world[World<br/>mover, doors, clock]
        overlays[Overlays<br/>HUD, dialogue, ledger]
    end
    subgraph Minigames
        registry[registry.ts<br/>one manifest per game] --> shell[MinigameShell<br/>HUD, quit, banner, result] --> games[Game scenes<br/>8 jobs + side games]
    end
    subgraph Core
        day["day/ (new)<br/>clock, rent, crowds"]
        logic[logic/<br/>pure rules, tested]
        state[state/<br/>save + migrations]
        layout[layout.ts<br/>regions, anchors]
    end
    subgraph Content
        datadir[data/<br/>stops, dialogue, npcs, tuning]
        assets[assets<br/>atlases, maps, charts]
        ctest[content.test.ts<br/>checks ids and keys]
    end
    Screens --> Minigames --> Core --> Content
```

Only `state/` touches localStorage and only `net/` (inside state's layer) touches the Rails API. The PWA cache sits outside the code entirely: it precaches whatever the Content layer ships.

| Layer | May import | Must not import |
| --- | --- | --- |
| Content (`data/`, assets) | nothing | anything in `src/` except types |
| Core (`logic/`, `state/`, `layout.ts`) | Content | Phaser (except `layout.ts` helpers) |
| Minigames | Core, Content, `ui/` | Overworld, other games |
| Screens | Minigames registry, Core, Content, `ui/` | a game's internals |
| Platform | Phaser and browser APIs | game-specific code |

A lint rule (`no-restricted-imports` in a small ESLint config, or a Vitest test that scans imports) can enforce the table. ESLint would be a new dependency, so the test is the default.

## Subsystem plans

### Minigame contract and shell

Every stop and side game becomes one module that matches a small contract. A shared `MinigameShell` does the parts that are the same in all four games today. Those parts are the title panel, time bar, \[B\] QUIT and its keys, pause on tab hide, the end banner, and the hand-back to the Overworld.

```ts
// src/minigames/types.ts
export interface MinigameManifest {
    id: string;               // 'scoopStack'
    scene: string;            // Phaser scene key
    stopId?: StopId;          // the business it belongs to; side games have none
    title: string;            // 'SCOOP STACK'
    shiftMinutes: number;     // game-clock time one round uses up
    openHours?: [number, number]; // when the business takes shifts
}

// Built by src/logic/day/ from the weekday and today's customers. The game only reads it.
export interface ShiftConditions {
    difficulty: number;       // 1 = base tuning (Mon–Thu); higher on Fri–Sun
    customers: CustomerType[]; // e.g. ['local', 'newYorker', 'local']
}

export interface ShiftResult {
    gameId: string;
    earnedCents: number;      // pay plus tips
    score: number;            // for best scores
    customersServed: number;
}
```

- **Conditions in, money out.** A game gets `ShiftConditions` when it starts and maps them to its own knobs: Breakfast Rush shortens patience per New Yorker ticket, Scoop Stack speeds the slide. No game reads the calendar itself, so each one stays testable with any difficulty.
- **One result type.** `MinigameResult` and `SideGameResult` merge into `ShiftResult`. Stamps and `passed` go away; the day logic adds `earnedCents` to today's ledger and charges `shiftMinutes` to the clock.
- **One registry.** `src/minigames/registry.ts` lists every manifest. `main.ts` builds its scene list from it, and Overworld launches a game by id. Adding a game no longer edits either file.
- **The rules stay where they are.** `src/logic/<game>.ts` stays pure and tested; each rules file takes a tuning object and a difficulty. The shell adds only the parts that are not rules.
- **A template folder.** `npm run new:minigame -- doughToss` copies a stub rules file, test, scene and manifest. Phase 8 needs this 5 times.

### Scene flow

Scene changes go through one small `flow.ts`: `goTo('overworld', { result })`, `goTo('minigame', { id })`, `goTo('title')`. The 25 `scene.start` calls (in 13 files) become calls to it. This gives one place to add a fade, a loading step, save-on-exit, and analytics later. Overworld keeps the UI scene as an overlay; the end-of-day ledger and the housing choice are further overlays, so the map does not restart when they close.

### Layout and resolution

After Phase 9, nothing in a scene should name a raw pixel position like `new Button(this, 166, 124, …)` (13 such calls today). Instead:

- `src/layout.ts` gives named regions: `screen`, `safe` (inset for notches), `hudTop`, `hudBottom`, `dialog`.
- Helpers place things by anchor: `place(button, 'bottom-right', { margin: 8 })`.
- Minigame backgrounds are drawn at 480×270; the shell owns the HUD bands, so a game draws only its play area.

This turns the 240→480 move into a one-time cost. It also makes a later portrait layout or a 16:10 tablet a matter of new regions, not new coordinates.

### Content and data

- **One file or folder per kind of content:** `data/stops.ts`, `data/dialogue/`, `data/charts/`, `data/tuning/`, `data/npcs.ts`, and three new ones for the day loop: `data/housing.ts` (rent, commute minutes, home tile), `data/days.ts` (each weekday's difficulty and New Yorker share), `data/customers.ts` (each customer type's time and tip multipliers, and its sprite).
- **Checked by tests, not at runtime.** A `content.test.ts` checks that every dialogue id used on the map exists, every stop has a manifest or is a stub, every chart is sorted, every housing option has a home tile on the map, and every texture key in the data is in `public/assets/README.md`.
- **Tuning numbers move out of logic files** (for example `ORDER_UP` in `orderUp.ts`, the Scoop Stack 7 px tolerance). Logic functions take a tuning object and a difficulty as arguments, which also makes tests clearer.
- **A dev-only tuning panel** (`?dev=1`) lists each game's tuning values with +/– buttons, plus jumps like "skip to Friday" and "add $50". That shortens the playtest loop.

### Save and migrations

- `SAVE_VERSION` goes up whenever the shape changes. `migrations.ts` holds one function per step: `v1ToV2(save)`, `v2ToV3(save)`.
- `loadSave` runs every step from the stored version to the current one. Today a save with a different version returns `null`, which would erase progress.
- Each migration has a test that loads a frozen fixture of the old save.
- **v2 is the economy save.** New fields: `money` (cents), `day` (day number; the weekday follows from it), `minuteOfDay`, `housing` and `leaseEndsDay`, `rentPaidThroughDay`, a short `ledger` of recent days, and per-game `stats` (shifts, best score, money earned). `bests` replaces `bestScores` and `sideBests`.
- **What v1 → v2 does:** stamps are dropped, saved `tips` become starting `money`, best scores carry over, and the player starts on day one in the closest housing.
- **Save timing:** save at the start of each day and after each shift, as Stardew saves when you sleep. A mid-day reload resumes at the last shift.

### World and map

- Keep `build:map` as the source of truth while the map is small. Decide before the map grows past one screen of edits whether Tiled becomes the source instead (see Open questions).
- Overworld (541 lines) splits into `PlayerMover` (grid steps, path, joystick), `Interactions` (doors, NPCs, signs), and `WorldClock` (time, tint, closing time, curfew). The scene wires them together.
- **Home and commute.** Each housing option has a spawn point in the map's `interactables` layer: an in-town door, or the bus stop or parking spot at the map edge for out-of-town homes. Commute time is subtracted from the clock when you arrive and when you leave; there is no second map to walk.
- **Customers in the world.** Locals and New Yorkers walk the sidewalks and queue at doors, more of them on weekends. They come from `data/customers.ts`, so a new customer type is data plus a sprite.
- NPCs and doors come only from the `interactables` object layer plus `data/npcs.ts`, so new characters (like Jack) are data, not Overworld code.

### Input

One `actions.ts` maps devices to named actions: `confirm`, `back`, `move`, `pause`, `ledger`. Today each scene keeps its own key list (`QUIT_KEYS`, `ACTION_KEYS`). Scenes ask "was `back` pressed", and the joystick, keyboard and future gamepad all feed the same actions.

### Art pipeline

- Keep the texture-key contract. A PNG with the same key always wins over code art.
- Move every art asset into one texture atlas per scene group (overworld, each minigame) at build time. That means fewer requests and simpler PWA precaching.
- Code art in `src/art/` becomes a fallback for missing PNGs only. Once real art exists for a key, delete its code art so the two cannot drift.

### Audio

One `AudioDirector` owns music, sound effects, mute, and the unlock on first tap. Curtain Call keeps its own song clock for timing, but it plays through the director so mute and tab-hide behave the same everywhere.

### Leaderboard and network

- The leaderboard stays optional and opt-in. The client already times out after 5 s; keep that.
- **It ranks by something new.** The server's `players` table has `stamps` and `tips_cents` columns. Replace `stamps` with a money measure: total earned, weeks with rent paid, or best single day. That needs a Rails migration and a change to the ranking order.
- If it ever goes public, scores are self-reported (DECISIONS.md, Leaderboard #4). A light step up is to send each shift's result log (score, round length, seed) and have the server check it against the same `src/logic/` rules. Only do this if cheating becomes a real problem.

### PWA and lifecycle

`vite-plugin-pwa` precaches the atlases, fonts, maps and charts. One `lifecycle.ts` handles `visibilitychange` (pause, mute, save) and the portrait "rotate your phone" screen, so no scene handles them itself.

## Risks in the current code

The biggest risk is that Phase 9 resizes every scene by hand while saves have no migration path. Doing the layout and save work first makes Phase 9 smaller, not bigger.

| Risk | Why it matters | Fix | When |
| --- | --- | --- | --- |
| A save with another version number loads as `null` | The economy save (v2) would grey out Continue and wipe every player's progress | Migration chain with fixture tests | Before the day loop |
| Pixel coordinates tied to 240×160 | Phase 9 has to touch every scene; any later size change repeats that | Layout regions and anchors | Start of Phase 9 |
| Minigame boilerplate copied 4 times | 5 more games in Phase 8 means 9 copies of the HUD, quit and banner code to keep in step | `MinigameShell` + registry | Phase 9, with Breakfast Rush as the first game on it |
| Overworld is 541 lines and growing | The clock, curfew, commute and customer crowds will all land here | Split into mover, interactions, clock | Before the day loop |
| Two result types (`MinigameResult`, `SideGameResult`) | Each new kind of game adds another branch in Overworld and `progress.ts` | One result type plus manifest lookup | With the shell |
| Order Up! names spread over 7 files | Removing it in Phase 9 is easy to leave half done | Remove through the registry; content test catches leftovers | Phase 9 |
| `build:map` overwrites Tiled edits and `tiles.png` | Painted tiles or hand map edits can be lost | Choose one source of truth; make the script refuse to overwrite painted files, as `export:sprites` already does | Before real tile art |
| Self-reported leaderboard scores | Fine on a LAN; not fine if the URL is shared publicly | Server-side replay check, only if needed | If it goes public |
| No frame-rate or bundle-size check | Phase 7 asks for 60 fps on a mid-range phone; regressions go unnoticed | A dev FPS overlay and a bundle-size line in CI | Phase 7 |
| Rent and earnings out of balance | Too easy and rent means nothing; too hard and players quit in week one | A headless test: scripted players of a few skill levels run 4 game weeks through src/logic/ and report whether rent is just affordable | With the day loop |
| Calendar checks scattered through scenes | If each game checks for Saturday itself, the weekend rules drift apart | Only day/ reads the calendar; games get ShiftConditions | With the day loop |
| Leaderboard ranks by stamps | Stamps no longer exist after save v2 | Rails migration to a money measure | With save v2 |

## Roadmap

Do a short foundations milestone before the Phase 9 redraw, then follow PLAN.md's phase order with the new structure in place. Phase 9 comes before Phases 6–8 because every later screen should be built once, at 480×270, on the shell.

```mermaid
flowchart TB
    m1["1. Foundations (before Phase 9 art)<br/>save migrations + old-save fixtures; layout.ts regions; flow.ts, actions.ts"] -->|gate: a v1 save loads through migrations| m2
    m2["2. Phase 9 on the shell<br/>MinigameShell + registry at 480x270; Breakfast Rush first; port Scoop Stack, Curtain Call, Trim the GB; remove Order Up!"] -->|gate: Phase 9 done-when, every screen 480x270| m3
    m3["3. Day loop + rent (replaces PLAN Phase 6)<br/>split Overworld; clock, curfew, go home; save v2; weekly rent, lease end, housing choice"] -->|gate: a full week plays, rent due Sunday night| m4
    m4["4. Mobile + PWA (PLAN Phase 7)<br/>lifecycle.ts, AudioDirector; atlases, offline precache; FPS overlay, bundle check"] -->|gate: installs and plays offline at 60 fps| m5
    m5["5. Remaining stops (PLAN Phase 8)<br/>new:minigame template; Dough Toss, Popcorn Panic, 3 more; New Yorkers, Fri to Sun profiles"] -->|gate: 4 weeks balance in the bot playtest| done((done))
```

Each milestone ends the PLAN.md way: `npm test` and `npm run build` pass, a commit per step, and new choices logged in `DECISIONS.md` or the minigame's file in `docs/decisions/`. Milestone 1 changes no visuals, so it can be checked with tests alone; the old-save fixture is its gate.

## Open questions

Each of these changes the plan above. Each would cost more to change after Phase 8 than now.

- [ ] **What happens if you can't pay rent?** Forced move to cheaper, farther housing (proposed), a grace week with a late fee, or game over.
- [ ] **What is the long-term goal?** Survive a season, save up to buy your own place downtown, or open your own shop. This replaces the Monument Mountain ending that 8 stamps used to unlock.
- [ ] **How long is a day, and does a shift cost a fixed block of clock time?** Proposed: a 12–15 real-minute day, and one game hour per shift.
- [ ] **Anything to spend money on besides rent?** A bike or a car that cuts the commute, or upgrades that make a minigame easier, would give choices beyond "pay more or move."
- [ ] **Do businesses pay differently and keep their own hours?** If yes, picking a route through the day becomes part of the game.
- [ ] **Map source of truth.** Keep generating `downtown.json` from `src/map/downtown.ts`, or switch to editing in Tiled and treat the script as a one-time import?
- [ ] **Shell before or with Breakfast Rush?** Build `MinigameShell` first and move Scoop Stack onto it, or build Breakfast Rush on the shell from day one and move the others after?
- [ ] **Is the leaderboard going public, and what does it rank?** Public means hosting, HTTPS and probably the replay check. The ranking measure needs a choice either way.
- [ ] **Mechanics for Co-op, Town Hall and River Walk.** PLAN.md asks for proposals before building. Town Hall and River Walk aren't businesses, so they may become side games or rent-and-housing places instead of jobs.
- [ ] **Accessibility.** A reduced-motion option, larger text, or timing assists for the rhythm game are cheaper to plan into the shell than to add later.
