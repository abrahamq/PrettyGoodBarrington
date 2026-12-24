# Main Street Quest

A retro top-down game set in downtown Great Barrington, MA. You walk Main Street and Railroad Street, talk to shopkeepers, and work short shifts in minigames to earn money. Rent is due every Sunday night; a player who can't pay is evicted and starts over. It runs in a phone browser and on desktop. It uses Phaser 4, Vite, and TypeScript.

## Setup

You need [nvm](https://github.com/nvm-sh/nvm). This project uses Node 22.12.0, set in `.nvmrc`. It does not change your global Node version.

1. `nvm install` installs Node 22.12.0. You do this one time only.
2. `nvm use` switches the current terminal to Node 22.12.0. Do this in each new terminal.
3. `npm install`
4. `npm run dev`
5. Open http://localhost:8080.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the dev server at http://localhost:8080. The page reloads when you save a file. |
| `npm run dev -- --host` | Same, but also opens the server to your local network, so a phone can connect. |
| `npm test` | Runs the Vitest specs in `tests/` one time. |
| `npm run test:watch` | Runs the specs again each time you save. |
| `npm run typecheck` | Checks all types with `tsc`. Vite and Vitest do not check types, so run this (or `build`) to find type errors. |
| `npm run build` | Checks types, then builds the game into `dist/`. |
| `npm run preview` | Serves `dist/`, so you can check the production build. |
| `cd worker && npm run dev` | Starts the leaderboard server (a Cloudflare Worker, in `worker/`) at http://localhost:3030, open to your local network. It needs Node 24.24.0; see [Leaderboard server](#leaderboard-server). |
| `cd worker && npm test` | Runs the Worker's specs in `worker/test/`. |
| `npm run build:map` | Makes `public/maps/downtown.json` and `public/maps/tiles.png` again from `src/map/`. This overwrites edits made in Tiled. |
| `npm run build:favicon` | Draws the page icon again from `scripts/build-favicon.ts` and writes `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, and `icon-512.png` to `public/`. |
| `npm run wt -- <name>` | Makes a worktree at `.worktrees/<name>` on a new branch `<name>`, from your current commit. |
| `npm run wt:rm -- <name>` | Removes that worktree. Git refuses if it has uncommitted changes. The branch is deleted only if it is merged. |
| `npm run wt:ls` | Lists all worktrees. |

## Work in a worktree

A worktree is a second checkout of the repo on its own branch, so you can work on two things at once.

1. `npm run wt -- my-feature`
2. `cd .worktrees/my-feature`
3. `npm run dev`. If port 8080 is in use, Vite takes the next free port and prints it.

You do not run `npm install` in a worktree. Node looks for `node_modules` in each parent folder, so it finds the main one. If a branch adds a package, run `npm install` in that worktree; it then gets its own `node_modules`.

Claude Code can make worktrees too: `claude -w my-feature` puts one in `.claude/worktrees/my-feature` on the branch `worktree-my-feature`. `.claude/settings.json` sets `worktree.baseRef` to `"head"`, so it starts from your local commit, not from `origin/main`.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Put the game on the home screen | INSTALL APP on the title menu | Tap INSTALL APP on the title menu, then follow the prompt or the steps |
| Pick a player (after New Game) | Left/Right, then Space, Enter, Z, or A. Escape, Backspace, X, or B goes back | Tap a boy, then tap him again or tap `[A] GO` |
| Walk | Arrow keys or WASD | Tap a tile to walk there, or turn on the D-PAD in Options |
| Talk, read a sign, next page | Space, Enter, or Z (face the person first) | Tap the person or sign; tap anywhere for the next page |
| Enter a shop | Walk into its door | Tap the shopkeeper in the doorway |
| Pick a flavor (Scoop Stack) | Up/Down or W/S, or 1-4 | Tap the flavor on the board |
| Drop a scoop (Scoop Stack) | Space, Enter, Z, or A | Tap anywhere else, or tap `[A] DROP` |
| Cook and serve (Breakfast Rush) | Mouse: drag food where it goes, or click it and click where it goes; click the carton, bacon pack, sausage tray, or a toaster lever | The same with a finger: drag, or tap then tap; drag a finished plate into the dark serve pass |
| Make sushi (Bizen) | Click fillings or press 1-7; click the recipe book or press R; drag the mat up with the mouse; drag down across the roll to slice it | Tap the fillings and the book; drag the mat up; swipe down across the roll |
| Hit a note (Curtain Call) | Left, Down, Up, Right, or D, F, J, K | Tap the lane (outer lanes reach the screen edges) |
| Run, jump, toss a crust (Doggone Pizza) | Left and Right or A and D; Space, Up, W, or Z; X or E. Down or S drops from a shelf | The four buttons at the bottom of the screen |
| Trim the hedge (Trim the GB, from Jack) | Drag the mouse along the edges of the letters; or steer the clippers with Arrow keys or WASD | Drag a finger along the edges of the letters |
| Fix a leak (Burst Pipe, from the handyman on Tuesdays and Thursdays) | Click the leak; or move the frame with Arrow keys or WASD and press Space, Enter, or Z | Tap the leak |
| Pack junk (Pack the Truck, from the junk guy at weekends) | Drag a piece into the truck; click it to turn it, or press R or Space while dragging | Drag a piece into the truck; tap it to turn it, or tap with a second finger while dragging |
| Calibrate rhythm timing | Options > CALIBRATE: tap Space on each click, Left/Right to nudge | Tap on each click, then USE; or -10 / +10 |
| Leave a minigame | Escape, Backspace, X, or B | Tap `[B] QUIT` |
| Change the leaderboard | Left/Right, or A/D | Tap an arrow |
| Pick a leaderboard name | Type it, then Enter; or Arrow keys and Enter on the letters; Backspace deletes | Tap the letters, then OK |
| Back to the title menu | Escape | (none yet) |

## Edit the map

The map is made by code in `src/map/downtown.ts` (layout) and `src/map/tileset.ts` (tile art). After a change, run `npm run build:map`, then reload the game. You can also open `public/maps/downtown.json` in [Tiled](https://www.mapeditor.org/), but `build:map` overwrites edits made there.

## Play on your phone during development

1. Connect the phone and the computer to the same Wi-Fi network.
2. Run `npm run dev -- --host`.
3. On the phone, open the `Network` URL that Vite prints, for example `http://192.168.18.44:8080/`.

## Leaderboard server

The LEADERBOARD screen shows the top 5 players on each board: most money, each game, and the longest game. Scores go to the server by themselves with each save. It needs a leaderboard server. The game works fully without one; the screen then says CAN'T REACH THE BOARD.

The server is a Cloudflare Worker in TypeScript with a D1 database, in `worker/`. It costs nothing to host at this game's size.

1. `cd worker`
2. `nvm use` (Node 24.24.0, set in `worker/.nvmrc`; run `nvm install` one time if nvm does not have it)
3. `npm install` (one time only)
4. `npm run dev`, in its own terminal, next to the game's `npm run dev`.

The game looks for the server on the same host as the page, on port **3030**. So a phone that opens `http://192.168.18.44:8080/` uses `http://192.168.18.44:3030/api`. A build for hosting (`npm run build`) uses `/api` on its own origin. To use a server somewhere else, set `VITE_LEADERBOARD_URL` when you build, for example `VITE_LEADERBOARD_URL=https://board.example.com npm run build`. `worker/README.md` has the API, how to remove a player, and how to host the Worker.

## Project layout

```
src/
  main.ts         game config and scene list
  palette.ts      the 17 colors; use these, not hex codes
  data/           stops, dialogue, rhythm charts
  state/          saving to localStorage
  net/            the leaderboard API client and its messages
  logic/          game rules with no Phaser: grid paths, clock, text pages (unit-tested)
  map/            the downtown map, its tileset, and the Tiled reader
  scenes/         Phaser scenes, minigames in scenes/minigames/
  ui/             Panel, Button, DialogueBox, and so on
  art/            placeholder art drawn at startup from the mockup shapes
public/
  assets/         images, audio, fonts (README lists every texture key and size)
  maps/           downtown.json (Tiled format)
worker/           the leaderboard API (a Cloudflare Worker in TypeScript, with D1); see worker/README.md
scripts/          build-map.ts (run by Node; writes the map files), build-favicon.ts (writes the page icon), worktree.sh (npm run wt)
tests/            Vitest specs (*.test.ts)
tsconfig.json     TypeScript settings (strict)
docs/PLAN.md      the build plan, phase by phase
docs/mocks/       screen mockups (.dc.html); their SVGs use game pixels
DECISIONS.md      choices the plan does not cover
docs/decisions/   the same, one file for each minigame
```

## Hosting

The game is live at https://prettygoodbarrington.app. One Cloudflare Worker serves the game's files and the leaderboard API (under `/api`). A push to `main` publishes it: `.github/workflows/deploy-cloudflare.yml` runs the game's tests and the Worker's tests, applies new database migrations, builds the game, and uploads both. It needs the repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; `worker/README.md` says how to make the token.

Each pull request also gets its own preview copy, with a test database; a comment on the pull request gives the address. See `worker/README.md`.

To publish by hand:

1. `cd worker`
2. `nvm use`
3. `npm run deploy`

A second copy is on GitHub Pages at https://abrahamq.github.io/PrettyGoodBarrington/. `.github/workflows/deploy.yml` runs the tests, builds the game, and publishes that copy on each push to `main`. Its build gets the API's address from the repo variable `LEADERBOARD_URL`.

## Troubleshooting

**Blank page, and the console shows `__SERVER_FORWARD_CONSOLE__ is not defined`.** An old dev server from before the Vite 8 upgrade still runs on port 8080. Stop it with Ctrl+C in its terminal. If you cannot find that terminal, run `lsof -nP -iTCP:8080 -sTCP:LISTEN` to get its PID, then `kill <PID>`. Then run `npm run dev` again.

**LEADERBOARD says CAN'T REACH THE BOARD.** The leaderboard server is not running, or not on port 3030. Run `npm run dev` in `worker/`. To see what uses the port, run `lsof -nP -iTCP:3030 -sTCP:LISTEN`. The message can take 5 seconds to appear, because some firewalls drop the request instead of refusing it.
