# Main Street Quest leaderboard (Cloudflare Worker)

A Cloudflare Worker in TypeScript, with a D1 (SQLite) database, that keeps the game's leaderboard. When hosted, the same Worker also serves the game's files at https://prettygoodbarrington.app. Players pick a name; there is no login. The first submit returns a secret token, and the game keeps it in `localStorage` to update the same row later. Ranking: most stamps first, then most tips, then whoever got there first.

## Run it

You need Node 24.24.0, set in `worker/.nvmrc`. Wrangler needs Node 22.19 or later, and the game pins 22.12.0, so this folder has its own version.

1. `cd worker`
2. `nvm use` (run it in each new terminal; `nvm install` one time if nvm does not have this version)
3. `npm install` (one time only)
4. `npm run dev`

`npm run dev` makes the local database in `worker/.wrangler/`, then starts the Worker at http://localhost:3030, open to your local network. Port 3030 is where the game's dev server looks; the API is at http://localhost:3030/api.

To empty the local database, stop the Worker and delete `worker/.wrangler/`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Applies the migrations to the local database, then starts the Worker on port 3030. |
| `npm test` | Runs the Vitest specs in `test/` one time, inside the Workers runtime with a real local D1. |
| `npm run test:watch` | Runs the specs again each time you save. |
| `npm run typecheck` | Makes `worker-configuration.d.ts` from `wrangler.jsonc`, then checks all types with `tsc`. |
| `npm run migrate` | Applies the migrations to the hosted database. |
| `npm run build:game` | Builds the game into `dist/` in the repo root, set to call `/api` on its own origin. |
| `npm run deploy` | Builds the game, then publishes the game's files and the Worker to Cloudflare. |
| `npm run migrate:preview` | Applies the migrations to the test database that all previews share. |
| `npm run preview` | Builds the game, then makes or updates a preview named after the git branch. |

## API

Every route is under `/api`. All bodies are JSON. Entries look like `{ "rank": 1, "name": "ABE", "stamps": 3, "tipsCents": 1250 }`.

| Request | Answer |
|---|---|
| `GET /api/leaderboard` | `{ "players": [top 10 entries], "you": entry or null }`. Send `Authorization: Bearer <token>` to get `you`. |
| `POST /api/players` with `{ "name", "stamps", "tipsCents" }` | 201 `{ "token", "you" }`. The token is shown only this once. 422 `{ "error" }` for a bad name or score. |
| `PATCH /api/players/me` with `{ "stamps", "tipsCents" }` and the Bearer token | 200 `{ "you" }`. Scores only go up. 401 without a known token. |
| `GET /api/up` | 200 when the Worker is running. |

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

One Worker serves the whole site at https://prettygoodbarrington.app, on a free Cloudflare account:

- Paths under `/api/` run the code in `src/`.
- Every other path is a file of the built game, from `dist/` in the repo root. Cloudflare does not count or bill requests for these files.

The game and the API share one origin, so the hosted game needs no CORS and no address setting. The D1 database is `main-street-quest`, in eastern North America.

A push to `main` publishes the game and the API: `.github/workflows/deploy-cloudflare.yml` runs the tests, then `npm run migrate`, then `npm run deploy`.

The workflow needs two repo secrets (GitHub: Settings > Secrets and variables > Actions):

- `CLOUDFLARE_ACCOUNT_ID`: the account's id. It is the long code in the Cloudflare dashboard's address.
- `CLOUDFLARE_API_TOKEN`: a token from the Cloudflare dashboard (Manage Account > Account API Tokens > Create Token). Start from the **Edit Cloudflare Workers** template, add **Account > D1 > Edit** for the migrations, and limit it to this account and the `prettygoodbarrington.app` zone. Without this secret, the workflow runs the tests and skips the publish steps.

To publish by hand:

1. `npx wrangler login` (one time only on each computer)
2. `npm run migrate` (only when `migrations/` has a new file)
3. `npm run deploy`. It builds the game, then uploads the game's files and the Worker.

Settings in `wrangler.jsonc`:

- `assets.directory` is the built game. `assets.run_worker_first` sends only `/api/*` to the code.
- `routes` attaches the domain. Cloudflare makes the DNS records and the certificate.
- `workers_dev` is `false`, so the Worker has no `workers.dev` address.
- `database_id` is the hosted database. Local runs and tests ignore it.
- `ALLOWED_ORIGINS` lists other origins that can call the API (comma-separated). It holds the GitHub Pages copy of the game.
- `DEV_ORIGINS` stays `"false"`. `npm run dev` turns it on for local runs only.

## Previews

Each pull request from a branch of this repo gets its own copy of the site. `.github/workflows/preview.yml` runs the tests, builds the game, runs `wrangler preview --name pr-<number>`, and comments the address on the pull request. The address looks like `https://pr-16-main-street-quest-leaderboard.main-street-quest-leaderboard.workers.dev`. A new push updates the same preview, and the workflow deletes it when the pull request closes.

- All previews share one test database, `main-street-quest-preview`. The live board is not touched.
- A preview address is public, but it sends `X-Robots-Tag: noindex`, so search engines skip it.
- A pull request from a fork gets no preview, because GitHub gives it no secrets.
- A pull request with a new file in `migrations/` applies it to the shared test database at once.

To make a preview by hand from your own branch: `npm run migrate:preview`, then `npm run preview`. The name is the git branch. To remove it: `npx wrangler preview delete`.

The `previews` block in `wrangler.jsonc` holds a preview's settings. A preview takes nothing from the top-level settings, so the bindings are listed there again. `wrangler.preview-db.jsonc` names the test database a second time, because `wrangler d1 migrations apply` does not read the `previews` block. `preview_urls` gives previews their `workers.dev` addresses.

The Workers Free plan allows 100,000 requests per day. D1 on that plan allows 5 million rows read and 100,000 rows written per day, and 5 GB. Over a limit, requests fail until 00:00 UTC, and the game says CAN'T REACH THE BOARD. No bill arrives.
