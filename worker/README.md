# Main Street Quest leaderboard (Cloudflare Worker)

A Cloudflare Worker in TypeScript, with a D1 (SQLite) database, that keeps the game's leaderboard. Players pick a name; there is no login. The first submit returns a secret token, and the game keeps it in `localStorage` to update the same row later. Ranking: most stamps first, then most tips, then whoever got there first.

## Run it

You need Node 24.24.0, set in `worker/.nvmrc`. Wrangler needs Node 22.19 or later, and the game pins 22.12.0, so this folder has its own version.

1. `cd worker`
2. `nvm use` (run it in each new terminal; `nvm install` one time if nvm does not have this version)
3. `npm install` (one time only)
4. `npm run dev`

`npm run dev` makes the local database in `worker/.wrangler/`, then starts the Worker at http://localhost:3030, open to your local network. Port 3030 is where the game looks by default.

To empty the local database, stop the Worker and delete `worker/.wrangler/`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Applies the migrations to the local database, then starts the Worker on port 3030. |
| `npm test` | Runs the Vitest specs in `test/` one time, inside the Workers runtime with a real local D1. |
| `npm run test:watch` | Runs the specs again each time you save. |
| `npm run typecheck` | Makes `worker-configuration.d.ts` from `wrangler.jsonc`, then checks all types with `tsc`. |
| `npm run migrate` | Applies the migrations to the hosted database. |
| `npm run deploy` | Publishes the Worker to Cloudflare. |

## API

All bodies are JSON. Entries look like `{ "rank": 1, "name": "ABE", "stamps": 3, "tipsCents": 1250 }`.

| Request | Answer |
|---|---|
| `GET /leaderboard` | `{ "players": [top 10 entries], "you": entry or null }`. Send `Authorization: Bearer <token>` to get `you`. |
| `POST /players` with `{ "name", "stamps", "tipsCents" }` | 201 `{ "token", "you" }`. The token is shown only this once. 422 `{ "error" }` for a bad name or score. |
| `PATCH /players/me` with `{ "stamps", "tipsCents" }` and the Bearer token | 200 `{ "you" }`. Scores only go up. 401 without a known token. |
| `GET /up` | 200 when the Worker is running. |

Error codes: `name_taken`, `name_not_allowed`, `name_invalid`, `bad_score`, `unknown_player`.

Rules: names are 3-10 letters, digits, and single spaces, stored in capitals, unique, and checked against a short list of rude words. Stamps are 0-8; tips are 0-100,000 cents. `POST` and `PATCH` allow 10 requests per minute from each IP address, and answer 429 after that.

## Layout

```
src/index.ts     the routes, the rate limit, and the JSON answers
src/players.ts   the players table: join, find by token, record progress, top 10, rank
src/names.ts     name clean-up and name rules
src/cors.ts      which origins can call the API
migrations/      D1 migrations (SQL), applied in order
test/            Vitest specs
wrangler.jsonc   the Worker's settings: database, rate limit, variables
```

## Remove a player

The game reports its own scores, so someone could post fake numbers. To remove a row from the hosted database:

```sh
npx wrangler d1 execute DB --remote --command "DELETE FROM players WHERE name = 'SOME NAME'"
```

Use `--local` in place of `--remote` for the local database.

## Host it

The Worker is live at https://main-street-quest-leaderboard.main-street-quest-leaderboard.workers.dev, on a free Cloudflare account. Its D1 database is `main-street-quest`, in eastern North America. The hosted game at https://abrahamq.github.io is the only origin that can call it.

To publish a change:

1. `npx wrangler login` (one time only on each computer)
2. `npm run migrate` (only when `migrations/` has a new file)
3. `npm run deploy`

The game's GitHub Pages build reads the Worker's URL from the repo variable `LEADERBOARD_URL` (Settings > Secrets and variables > Actions > Variables) and passes it to Vite as `VITE_LEADERBOARD_URL`. If the URL changes, change that variable, then run the deploy workflow again.

Settings in `wrangler.jsonc`:

- `database_id` is the hosted database. Local runs and tests ignore it.
- `ALLOWED_ORIGINS` is the game's origin (comma-separated for more than one).
- `DEV_ORIGINS` stays `"false"`. `npm run dev` turns it on for local runs only.

To host a second copy from zero, run `npx wrangler d1 create <name>`, put the id that it prints in `wrangler.jsonc`, then do the three steps above.

The Workers Free plan allows 100,000 requests per day. D1 on that plan allows 5 million rows read and 100,000 rows written per day, and 5 GB. Over a limit, requests fail until 00:00 UTC, and the game says CAN'T REACH THE BOARD. No bill arrives.
