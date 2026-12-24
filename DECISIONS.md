# Decisions

Choices that `docs/PLAN.md` does not cover. Each entry says what we chose and why.

## Minigames

Each minigame has its own file. Add a new minigame decision to that file, not here.

- [Scoop Stack](docs/decisions/scoop-stack.md)
- [Breakfast Rush](docs/decisions/breakfast-rush.md)
- [Curtain Call](docs/decisions/curtain-call.md)
- [Trim the GB](docs/decisions/trim-the-gb.md)
- [Coco's Candy Shop](docs/decisions/cocos-candy-shop.md)
- [Steam noodle bar](docs/decisions/steam-noodle-bar.md)
- [Bizen sushi bar](docs/decisions/bizen-sushi-bar.md)
- [Burst Pipe](docs/decisions/burst-pipe.md)
- [Pack the Truck](docs/decisions/pack-the-truck.md)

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
10. **Clock.** `dayMinutes` counts game minutes since midnight of day 0 (a Saturday); a new game starts on Monday at 9:00 AM since 2026-12-23 (it was Saturday at 2:00 PM), at Meghan's request. A saved game keeps its day and time. The tint fades over 30 game minutes at 6:00 AM (night to day), 5:00 PM (day to golden hour), and 7:30 PM (golden hour to night). The save is written after every step and every 5 game minutes.
11. **Minigame placeholders.** Until phases 3-5, the Scoop Stack, Order Up!, and Curtain Call scene keys run a placeholder with WIN, LOSE, and QUIT. A loss still records the best score; a stamp is never taken away.
12. **Passport button.** Until Phase 6, `[P] PASSPORT` shows a dialogue with the stamp count.
13. **On-screen d-pad.** Off by default, turned on in Options, stored as `dpad` in `msq-settings`. It adds an A button for talking. It hides while dialogue is open. Replaced by the joystick (2026-11-05).
14. **Small choices.** Escape goes back to the Title menu (a desktop shortcut). The player's facing is kept in memory across a minigame, not in the save. NPCs draw above decor, so shopkeepers show in front of their door art.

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

## Pull request previews (2026-12-14)

1. **Cloudflare Workers Previews.** You asked for an environment for each branch. `wrangler preview` makes a named copy of the Worker with the game's files and the API on one address, so it matches the live setup. The feature is in open beta.
2. **One preview for each pull request, named `pr-<number>`.** `.github/workflows/preview.yml` makes or updates it on each push, edits one comment with the address, and deletes the preview when the pull request closes.
3. **One shared test database.** `main-street-quest-preview`, in eastern North America. A preview cannot write to the live board. A database for each pull request was more setup than this game needs.
4. **Addresses on `workers.dev`.** `preview_urls` is `true`. The live site's own `workers.dev` address stays off. These addresses are public and send `noindex`. A preview on the game's own domain needs a wildcard DNS name and has no `noindex`, so it is not used.
5. **Its own rate limit counter.** The preview's `WRITE_LIMITER` uses namespace `1002`, so test writes do not use up the live site's limit (namespace `1001`).
6. **No previews for forks.** GitHub gives a fork's pull request no secrets.
7. **A second small config file.** `wrangler d1 migrations apply` does not read the `previews` block, so `worker/wrangler.preview-db.jsonc` names the test database for `npm run migrate:preview`. The id is in two files.

## Clock in 10-minute steps (issue #32, 2026-12-17)

1. **Only the HUD steps.** `clockText` rounds the time down to `CLOCK_STEP_MINUTES` (10), so the clock reads 2:00, 2:10, 2:20, ... and changes every 20 real seconds (every 10 since the clock sped up, issue #45). Underneath, `dayMinutes` still counts every game minute at the same speed, so the sky tint still fades smoothly, the save still happens every 5 game minutes, and old saves load as they are.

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

## A level belongs to the character (2026-12-23)

1. **Level progress carries over between shifts and days in every game with levels,** at Meghan's request: a level is a trait of the character. The save keeps the level and the progress toward the next one: Coco's `candyLevel` and `candyPerfects`, SoCo's `scoopLevel` and `scoopGood`, Steam's `noodleLevel` and `noodlePerfects`. Before, the progress went back to 0 after each shift, and Steam started at level 1 every time.
2. **Bad streaks do not carry over.** Two upset customers or ruined cones in a row still move the player down a level, but that count starts over each shift.
3. **A quit keeps the progress,** as it already kept the level. A new game starts at level 1. An old save keeps its levels and starts with no progress, and at level 1 at Steam.

## Bedtime (2026-12-23, decided with Meghan)

The times and the share of the pay are in `src/data/day.ts`; the rules are in `src/logic/day.ts`.

1. **The green door ends the day,** at any hour, after a GO TO BED question. The player steps in, the window upstairs lights up, someone crosses it, and it goes dark. A tap or a key skips it. The next day starts at 9:00 AM: a dark card names the weekday, the door opens, and the player walks out. A tap or a key skips that too. The door then does nothing until the player has stepped away from it, so the question does not open by accident (2026-12-24).
2. **At 10:00 PM a "zzz..." bubble shows over the player.** It types itself out once and goes away. On the first night only, a message then tells them to go home.
3. **At 11:00 PM on the street the player passes out.** They lose 25% of what they earned since they woke up, and wake up at home at 9:00 AM like any other day.
4. **A minigame can only start if it ends by 10:30 PM,** so a shift never makes the player pass out. The shopkeeper, the usher or Jack turns them away, and Breakfast Rush drops PLAY AGAIN. It goes by the time the HUD shows: a 2-hour shift can start for as long as the clock says 8:30.
5. **The end-of-day screen comes between the dark window and the morning** (`src/scenes/DayEnd.ts`, numbers from `src/state/night.ts`). It lists SoCo, Coco's, Steam and GB Eats, then the GB bush and the Mahaiwe, with the shifts and pay of each, then the days until rent and the total. A shop that has not hired the player says LOCKED. A quit counts as a shift, because it costs the same time. After passing out, the loss has its own line.
6. **The save moves to the next morning before the screen shows,** so closing the page there loses nothing.

## The player's apartment (2026-12-23, decided with Meghan)

1. **Home is upstairs in Steam's building.** The green door on the left leads to it, and its window is the top left one. There is no room inside.
2. **Steam's ground floor is one picture** (`STEAM_FRONT` in `src/map/tileset.ts`): green door, shop window in the middle, Steam's door, with 4 pixels of wall on each side of both doors. The doors do not line up with the tiles, so each one opens from the two tiles under it, and `Interactable.centerX` says where its middle is.
3. **A new game starts at the green door.** A saved game keeps its place.

## Shops that start locked (2026-12-23, decided with Meghan)

1. **SoCo is the first job.** Two good shifts at SoCo open Coco's, two at Coco's open Steam, and two at Steam open GB Eats. They need not be in a row. The Mahaiwe and Jack's bush are open from the start. The order is in `src/data/unlocks.ts` and the rules are in `src/logic/unlocks.ts`.
2. **A good shift** is 6 good cones at SoCo (the game's own pass mark), 5 perfect bags at Coco's, or 3 perfect bowls at Steam, counted over the whole shift. Quitting never counts.
3. **Shopkeepers react to where the player has worked.** Their "no" changes after the first finished shift at a new shop. When a shop opens, its shopkeeper says a "hired" line once, then how to play, and uses the normal lines after that. Nothing on the street says that a shop has opened: finding who will hire you is part of the game.
4. **How to play repeats until a shift is finished there,** so saying NOT NOW does not lose the instructions. Coco's and Steam used to say it on every visit.
5. **A save from before this keeps every shop open.** Only a new game starts with locked shops.

## No player name in the corner (2026-12-23, issue #46)

1. **The logged-in name no longer shows at the top left of every screen.** You asked for this. The `PlayerName` scene is deleted. The Title menu's `ACCOUNT: NAME` row and the Account screen still show who is logged in.
2. **The street name stays.** The issue says "the name at the top left". The Overworld also shows the street name there; this change reads the issue as the player's name and leaves the street label alone.

## Scoop Stack flavor unlocks (2026-12-23)

1. **Three new flavors unlock with the level.** Cookie dough (white with light and dark brown spots) at level 3, birthday cake (tanner than vanilla, rainbow sprinkles) at 4, Oreo (white with black crumbs) at 5. Meghan first asked for 3, 5 and 7, then chose 3, 4 and 5 because the levels stop at 5.
2. **NY visitors order from the player's flavors.** They still want one more scoop, but not a flavor the player hasn't unlocked.
3. **A taller, wider board, still top right.** Seven rows and BIRTHDAY CAKE needed room, so the board grew down and to the left (x 344-476, y 14-160, with the day's clock at its top). Meghan wanted it kept at the top right rather than moved below the sliding scoop's path, so the sliding scoop passes over its left edge. It is the same size at every level, and locked rows are blank: no swatch, no name and no hint, so new flavors just appear. Locked rows show a dimmed swatch and LEVEL n in chalk grey.

## Time passes in a minigame (2026-12-23, issue #45)

1. **Each minigame takes a flat amount of game time,** at Meghan's request (`src/data/shiftTimes.ts`): Trim the GB 30 minutes; Coco's and Curtain Call 1 hour; Scoop Stack and Steam 2 hours; Breakfast Rush 3 hours. It does not depend on how long the round lasts in real time, so time on a start or end screen is free.
2. **A win, a loss, an early finish and a quit all cost the same.** PLAY AGAIN in Breakfast Rush is another shift, so it costs another 3 hours.
3. **The clock stands still during a minigame and moves when it ends.** The Overworld calls `startShift` when it starts a minigame or a side game, and `endShift` when it comes back (`src/state/session.ts`). If the page closes in the middle of a minigame, that shift adds no time.
4. **On the street, 1 real second is 1 game minute** (`REAL_MS_PER_GAME_MINUTE` in `src/logic/clock.ts`), the speed in `docs/PLAN.md` Phase 11. It was half as fast before. The HUD still moves in 10-minute steps, now every 10 real seconds.

## The game clock in every minigame (2026-12-23, issue #43)

1. **Every minigame shows the game clock, from the save in play.** Coco's said MONDAY on every shift, and the other minigames showed no day or time. Now `addGameClock` (`src/ui/GameClock.ts`) writes one line, for example `SAT  2:40PM`, and reads `dayMinutes` from the save every frame. It uses `clockText`, the same function as the street HUD, so the two always agree.
2. **The clock is the first line inside each minigame's top right panel, above everything else in it.** You asked for the top right, inside the panel, at the top. Coco's (TIME and PAY), Curtain Call (SCORE) and Trim the GB (NEAT and AIM) each grew one line; the Trim the GB panel is also 14 pixels wider so the line fits. The Scoop Stack chalkboard and the STEAM sign are art, so each is one line taller (16 and 12 pixels). Breakfast Rush has a ticket in the top right corner, so its clock is the first line of the title panel at the top left. A first version drew its own panel at the bottom right, above [B] QUIT.
3. **Coco's title panel says MAIN ST only.** Its NY visitor odds still do not follow the weekday (1 in 10 every day); that is a rule change, not a display change, and it stays for the day loop.
4. **A shift's own countdown stays where it was.** TIME 2:00 is the shift clock; the line with the weekday is the game clock.
5. **`tests/gameClock.test.ts` reads each minigame's source:** each must call `addGameClock` once and must not write a weekday name of its own.

## Joystick on the right (2026-12-13)

1. **The joystick and the A button swap sides.** The joystick sits at the bottom right and the A button at the bottom left (issue #29). This replaces the sides in "Joystick" item 1. Sizes and rules stay the same (`src/ui/TouchControls.ts`).

## Once-a-day extras (2026-12-23, decided with Meghan)

1. **The Mahaiwe and Jack's bush can each be played one time a day.** The try comes back the next morning. A win, a loss and a quit all use it up. After that, the usher or Jack says to come back tomorrow.
2. **The try is used up when the round starts,** so closing the page in the middle does not give it back. The save's `today` counts it (`isOnceADay` in `src/data/shiftTimes.ts`).
3. **Pay** (`src/data/extrasPay.ts`): a win at the Mahaiwe pays $10. A finished trim pays by aim: $10 at 90% or higher, $7 at 70%, $5 at 50%, and $3 below that. A loss or a quit pays nothing.

## Weekly rent (2026-12-23, issue #3, story by Meghan)

The numbers are in `src/data/housing.ts`, the rules in `src/logic/rent.ts`, and `src/state/progress.ts` applies them to the save.

1. **Rent is $500 a week, due on Sunday night.** Meghan set the amount from her playtests: a full day of mixed shifts pays more than the $71 a day it takes.
2. **The first rent is due at the end of the first week.** A new game starts on Monday at 9:00 AM.
3. **The landlord never appears or speaks.** A new game opens with a card (MONDAY, 9:00 AM) and the player walking out of the green door (`src/scenes/morning.ts`). Then a letter arrives (`src/ui/Letter.ts`), with the player's username in the greeting. The clock waits until the player has read it. The game does not explain why a kid pays rent; that is the joke.
4. **No rent on the HUD.** The end-of-day screen counts down to rent day.
5. **The end-of-day screen takes the rent on Sunday night,** and the game adds 1 to `weeksPaid`. If the clock passes more than one due date at once, each week is paid in order.
6. **A player without the rent is evicted, right away.** They start over on Monday at 9:00 AM with $0 and get the letter again. Levels, unlocked shops and best scores stay. No money is taken at an eviction.
7. **Rent is checked at the end of the day only,** and a player always goes to bed or passes out before midnight.
8. **Save version stays 1.** New fields: `rentDueMinutes`, `weeksPaid` and `letterRead`. A save from before rent also gets the letter, and at least 5 days before its first rent.
9. **Not built:** the rise to $550 or the move to Housatonic after week 4, and the leaderboard's "weeks paid" column. The server keeps the highest amount sent, so rent does not lower a row.

## Weekday only in minigames, and the first Friday (2026-12-23, issue #71, decided with Meghan)

1. **Minigames show the day of the week and no time.** `addWeekday` (`src/ui/WeekdayLabel.ts`) replaces `addGameClock`, in the same place in each panel. This replaces items 1 and 5 of "The game clock in every minigame". The street HUD keeps the time, and each shift keeps its own countdown.
2. **On the first Friday, each shop owner talks about the New Yorkers first,** then says their usual lines (`FIRST_FRIDAY_LINES` in `src/data/dialogue.ts`). It lasts all day, at open, locked and "coming soon" shops. An eviction starts a new first week, so the lines come back.

## The same New Yorker odds in every shop (2026-12-23, decided with Meghan)

1. **1 in 10 customers Monday to Thursday; Friday to Sunday, 1 in 3 at a shop's top level and 1 in 5 below it.** This holds at SoCo (top level 5), Coco's (6), Steam (6) and GB Eats (5). Meghan set the 1 in 10 and the 1 in 3; the 1 in 5 comes from her first GB Eats plan. The numbers are in `src/data/newYorkers.ts`, and `dayKind` (`src/logic/day.ts`) reads the day from the save.
2. **Before,** SoCo, Coco's and Steam always used 1 in 10, and level 5 at GB Eats also raised weekdays to 1 in 5.

## The handyman drags you home (2026-12-24, story by Meghan)

1. **At 11:00 PM on the street the player falls asleep** (`src/scenes/fallingAsleep.ts`): their eyes droop, they sway, tip over, and "Z"s float up. A tap or a key skips it. The closed eyes are drawn over the player's own sprite, at the pixels in `PLAYER_EYES` (`src/art/people.ts`); a redrawn face needs new numbers there.
2. **The first time, the end-of-day screen takes nothing.** The next morning a letter comes from the handyman, then a bill shows 0.25 x the day's pay = the fee, and the player sees it leave their money, on the bill and on the HUD. The save keeps the bill (`handymanBill`) until the letter is read, so closing the page does not skip it.
3. **Every later time, the fee comes off the total on the end-of-day screen,** and the morning has no message. This replaces the two "You passed out" messages.
4. **If the first time is a Sunday, the rent is paid first,** and the fee takes at most what is left. So a hidden fee never evicts anyone. An eviction drops the bill, and the letter still comes the next time.

## Shorter days (2026-12-24, at Meghan's request)

A day took about 14 real minutes, so players could get bored before the week was over. Now it takes about 5 to 7. The day still runs from 9:00 AM to 11:00 PM, and every shift is as long as before in real time. These replace the older numbers in this file.

1. **Shop shifts take more game time:** Scoop Stack and Coco's 3 hours, Steam 5, Breakfast Rush 6. That is up to 4 shifts a day, and one shift at each of the four shops (17 hours) does not fit. Curtain Call, Trim the GB and Burst Pipe keep their times.
2. **On the street, 1 real second is 3 game minutes.** The HUD moves about every 3 real seconds.
3. **The clock stands still during dialogue,** as it already did for the landlord's letter. Reading costs no game time.
4. **Breakfast Rush pays $2 a plate, down from $3.** Tips and New Yorker pay are worked out from it, so a perfect plate is $3, or $6 for a New Yorker. At $3 it paid far more per game hour than the other shops.
5. **Rent is $200 a week for the first two weeks, then $250** (it was $500, then $250 from the start), because fewer shifts fit in a week. On the third Monday a second letter from the landlord says so. If the handyman's first letter comes the same morning, his is first. An eviction starts again at $200, with both letters. New save field: `riseLetterRead`. This replaces the rise to $550 after week 4. This is an estimate: a playtest on a new save should confirm it.

## Bizen opens last (2026-12-24, decided with Meghan)

1. **The order is now SoCo, Coco's, Steam, GB Eats, Bizen.** Two shifts at GB Eats with at least 6 tipped plates each open it. The sushi chef has a different "no" after each shop before his.
2. **His first-Friday line** is now "Those New Yorkers, they love their sushi."
3. **The end-of-day screen lists five shops, so it is now almost as big as the screen.** Its rows spread out to fill the space, with room for a sixth shop. The [A] NEXT DAY and [A] START OVER buttons are gone: a tap or key press goes on.
4. **Save version stays 1.** New fields: `sushiLevel` and `sushiPerfects`. A save from before shops could be locked has Bizen open too. Shifts at GB Eats from before this were not counted, so they do not help to open it.

## Previews have every shop open (2026-12-24, at Meghan's request)

1. **On a pull request's preview site, starting or continuing a game opens every shop** (`src/logic/preview.ts`), so a change can be tried on a phone. It goes by the preview's address (`pr-86-....workers.dev`). The real site is not affected.
2. **To check the locked lines,** use the dev server, where shops start locked as usual.
3. **`?day=sat` at the end of a preview's address starts or continues the game on a Saturday,** or on any other day, for people who are only in town on some days. Rent moves along with it.

## Weekend vehicles (2026-12-24, decided with Meghan)

1. **On Saturdays and Sundays the junk truck replaces the blue car,** and a red car faces the other way in front of Coco's. The days are in `src/data/schedules.ts`.
2. **The truck parks one tile east of the blue car's spot,** so its load stays clear of the usher at the Mahaiwe.
3. **The driver stands on the near sidewalk, below the cab door,** on the same days. Meghan drew his final sprite (`npc-junkman.png`).
4. **He starts Pack the Truck** (`docs/decisions/pack-the-truck.md`).

## One line for the side jobs on the receipt (2026-12-24, at Meghan's request)

1. **The GB bush (Monday, Wednesday, Friday), Burst Pipe (Tuesday, Thursday) and the junk truck (Saturday, Sunday) share one line on the end-of-day screen,** because each is played once a day and no two are out on the same day. The line shows the day's own job (`SIDE_JOBS` in `src/state/night.ts`). The junk truck's icon is a small road cone.
2. **Baba Louie's has its own line with the shops, after Bizen,** every day. It was under EXTRAS, and only on a day with a shift there.

## Pause button (2026-12-24)

1. **The pause button is a small tab hanging below the street name box.** Meghan picked it from four mockups. A tap on the tab, or the P key, opens the pause menu (`src/scenes/Pause.ts`). The tab is 30 by 23 pixels, and its tap area reaches a little past it for thumbs. It hides while a letter or a bill covers the screen; the P key still works then.
2. **The pause menu has RESUME and QUIT TO TITLE.** Escape, Backspace or P also resumes. QUIT TO TITLE saves first, the same as Escape on the street.
3. **Everything on the street stands still:** the clock, the walkers and the dialogue. The Pause scene pauses the Overworld and UI scenes.
4. **Minigames have no pause.** Each one keeps its [B] QUIT button. Curtain Call follows the audio clock, so a pause there needs its own design.

## One good shift opens the next shop (2026-12-24, decided with Meghan)

1. **One good shift, not two, opens the next shop.** This replaces the counts in the older entries. What makes a shift good has not changed.
2. **After a shift, the shopkeeper points to the next shop,** in Meghan's words (`NEXT_SHOP_LINES` in `src/data/dialogue.ts`). A shift that was not good enough gets its own line, where Coco's, Steam and Baba Louie's used to say "Nice shift!" regardless.
3. **The shopkeepers say this after every finished shift until the next shop hires the player,** then go back to their normal lines. Bizen is last, so its lines have not changed.
4. **Previews still open every shop, but no longer skip the "hired" lines,** so all of this can be read there.

## Twelve automatic leaderboards (2026-12-24, designed with Meghan)

1. **Order:** most money at one time, then each game (SoCo, Coco's, Steam, Baba Louie's, GB Eats, Bizen, Mahaiwe, GB bush, burst pipe, junk truck), then the longest game. An arrow on each side goes through them, and each shows the top 5. The list is in `src/data/leaderboards.ts`. Each title strip has the place's own color, with its icon from the end-of-day screen on both sides; money and the longest game have a coin and a calendar.
2. **No SUBMIT.** Scores go to the server with each save (`scoresOf` in `src/state/records.ts`), so a logged-in player is always on the boards. The server keeps the best of each in a new table, `bests` (migration 0004), and money sent to the old board moves there.
3. **The shops go by the most pay from one shift.** The Mahaiwe and the side jobs go by their own points, because their pay stops at $10 and everyone would tie.
4. **The longest game is in days lasted.** The day of an eviction counts, so losing on the first Sunday is 7 days.
5. **An eviction opens the longest-game board** ("YOU LASTED 7 DAYS"), then the new Monday starts.
6. **The sandwich board outside SoCo opens the leaderboards,** and the local talks about it.
7. **A shift that beats everyone's best** makes the shopkeeper, or whoever gave the job, say "Wow! That is an all time record.", then point to the board next to SoCo, before the usual lines. The game asks the server for the record as the shift starts; with no answer, nobody says it.
8. **The $1,000 limit is gone.** New save field: `records`. Shop boards start empty, because the old best scores there counted cones and plates. The columns `tips_cents` and `submitted_at` stay in D1, unused, so that older previews on the shared test database keep working.
