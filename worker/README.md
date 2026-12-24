# Main Street Quest server (Cloudflare Worker)

A Cloudflare Worker in TypeScript, with a D1 (SQLite) database, that keeps the game's player accounts, their saves, and the leaderboard. When hosted, the same Worker also serves the game's files at https://prettygoodbarrington.app. A player signs up with a username and a password. There is no email, so there is no password reset. Log-in returns a session token, and the game keeps it in `localStorage`. There are 12 leaderboards (`src/boards.ts`): most money, one for each game, and the longest game. On each, the best score is first, then whoever got there first.

## Run it

You need Node 24.24.0, set in `worker/.nvmrc`. Wrangler needs Node 22.19 or later, and the game pins 22.12.0, so this folder has its own version.

1. `cd worker`
2. `nvm use` (run it in each new terminal; `nvm install` one time if nvm does not have this version)
3. `npm install` (one time only)
4. `npm run dev`

`npm run dev` builds the game into `dist/`, makes the local database in `worker/.wrangler/`, then starts the Worker at http://localhost:3030, open to your local network. The build runs one time, at the start: http://localhost:3030 shows the game as it was then, so run `npm run dev` again after a branch switch or an edit. For a page that follows each edit, use the game's dev server on port 8080. Port 3030 is where the game's dev server looks; the API is at http://localhost:3030/api.

To empty the local database, stop the Worker and delete `worker/.wrangler/`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Builds the game into `dist/`, applies the migrations to the local database, then starts the Worker on port 3030. |
| `npm test` | Runs the Vitest specs in `test/` one time, inside the Workers runtime with a real local D1. |
| `npm run test:watch` | Runs the specs again each time you save. |
| `npm run typecheck` | Makes `worker-configuration.d.ts` from `wrangler.jsonc`, then checks all types with `tsc`. |
| `npm run migrate` | Applies the migrations to the hosted database. |
| `npm run build:game` | Builds the game into `dist/` in the repo root, set to call `/api` on its own origin. |
| `npm run deploy` | Builds the game, then publishes the game's files and the Worker to Cloudflare. |
| `npm run migrate:preview` | Applies the migrations to the test database that all previews share. |
| `npm run preview` | Builds the game, then makes or updates a preview named after the git branch. |

## API

Every route is under `/api`. All bodies are JSON. Entries look like `{ "rank": 1, "name": "ABE", "value": 1250 }`. `value` is in cents for money and the shops, days for the longest game, and the game's own points for the rest.

| Request | Answer |
|---|---|
| `GET /api/leaderboard` | `{ "boards": { "money": { "top": [top 5 entries], "you": entry or null }, ... } }`. Send the session token to get `you`. |
| `POST /api/accounts` with `{ "username", "password" }` | 201 `{ "token", "username" }`. The token is a new session. 422 `{ "error" }` for a bad name or password. |
| `POST /api/sessions` with `{ "username", "password" }` | 201 `{ "token", "username" }`. 401 `bad_login` for a wrong name or password (the same answer for both). 429 `too_many_tries` while the name is locked. |
| `DELETE /api/sessions/me` | 204. Ends this session. |
| `GET /api/saves/me` | 200 `{ "save": object or null, "updatedAt" }`. |
| `PUT /api/saves/me` with `{ "save", "baseUpdatedAt", "scores" }` | 200 `{ "updatedAt" }`. `scores` is optional, such as `{ "money": 31000, "days": 14 }`; each one only goes up, and one that makes no sense is left out. 422 `bad_save` if the save is not an object with a whole-number `version`, or is over 16 KB. 409 `save_conflict` if the stored save is not the one from `baseUpdatedAt`. |
| `GET /api/up` | 200 when the Worker is running. |

Send the session token as `Authorization: Bearer <token>`. Every route with `me` in it, and no known session, answers 401 `unknown_player`.

Error codes: `name_taken`, `name_not_allowed`, `name_invalid`, `password_invalid`, `bad_login`, `too_many_tries`, `bad_save`, `save_conflict`, `unknown_player`.

Rules:

- **Names** are 3-10 letters, digits, and single spaces, stored in capitals, unique, and checked against a short list of rude words.
- **Passwords** are 4-72 characters. The database keeps a PBKDF2-SHA256 digest (100,000 rounds) and a random salt for each account, never the password.
- **Sessions** end after 30 days. The database keeps only the SHA-256 digest of each token.
- **Wrong passwords:** 5 wrong tries lock that name for 15 minutes, also for the right password. The count is taken before the password check, in one SQL statement, so tries that arrive together cannot pass the limit.
- **Scores:** each board has its largest value in `src/boards.ts`; for money it is $100,000.
- **Rate limits:** `POST` allows 10 requests per minute from each IP address. `PUT /api/saves/me` allows 10 per minute for each player. After that the answer is 429.
- **The save** is not read by the server. A new save version in the game needs no change here.
- **Two devices.** `baseUpdatedAt` is the `updatedAt` that the device last saw (`null` for no save). The write happens only if the stored save still has that time, so a device with an old save cannot replace a newer one. A request with no `baseUpdatedAt` always writes; the game sends that only when the player picked which save to keep.
- **Bodies** over 32 KB, or with no `Content-Length`, are not read.

**Rows from before accounts.** A row that has a leaderboard token and no password still shows on the board. The device that holds the token can send it as the Bearer token of `POST /api/accounts`, with the same name; that puts the password on the row and ends the old token. The game does this by itself.

## Layout

```
src/index.ts      the routes, the rate limit, and the JSON answers
src/accounts.ts   sign up, log in, log out, sessions, and the lock after wrong passwords
src/passwords.ts  password rules and PBKDF2 hashing
src/saves.ts      the save that each account keeps
src/tokens.ts     random tokens and their digests
src/boards.ts     the leaderboards: record scores, top 5, your rank
src/players.ts    a player's row
src/names.ts      name clean-up and name rules
src/cors.ts       which origins can call the API
migrations/       D1 migrations (SQL), applied in order
test/             Vitest specs
wrangler.jsonc    the Worker's settings: database, rate limit, variables
```

## Remove a player

The game reports its own scores, so someone could post fake numbers. A player can also ask you to delete their account, or forget their password (there is no reset). To remove a row from the hosted database, with its password, its save, and its sessions:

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
