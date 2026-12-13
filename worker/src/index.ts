import { findBySession, logIn, logOut, signUp } from './accounts.ts';
import { preflight, withCors } from './cors.ts';
import { rankOf, recordProgress, toEntry, topPlayers, type Player } from './players.ts';
import { isValidSave, readSave, writeSave } from './saves.ts';

type Handler = (request: Request, env: Env) => Promise<Response>;

interface Route {
    handler: Handler;
    limited: boolean;
}

const BODY_MAX_LENGTH = 32 * 1024;

const ROUTES: Record<string, Route> = {
    'GET /api/up': { handler: up, limited: false },
    'GET /api/leaderboard': { handler: showLeaderboard, limited: false },
    'PATCH /api/players/me': { handler: updatePlayer, limited: true },
    'POST /api/accounts': { handler: createAccount, limited: true },
    'POST /api/sessions': { handler: createSession, limited: true },
    'DELETE /api/sessions/me': { handler: deleteSession, limited: false },
    'GET /api/saves/me': { handler: showSave, limited: false },
    // Limited inside the handler, for each player: one home can have several players behind one address.
    'PUT /api/saves/me': { handler: storeSave, limited: false }
};

export default {
    async fetch(request, env): Promise<Response> {
        if (request.method === 'OPTIONS') {
            return preflight(request, env);
        }
        return withCors(await route(request, env), request, env);
    }
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env): Promise<Response> {
    const found = ROUTES[`${request.method} ${new URL(request.url).pathname}`];
    if (!found) {
        return json({ error: 'not_found' }, 404);
    }
    if (found.limited && !(await env.WRITE_LIMITER.limit({ key: clientAddress(request) })).success) {
        return tooMany();
    }
    return found.handler(request, env);
}

async function up(): Promise<Response> {
    return json({ ok: true });
}

async function showLeaderboard(request: Request, env: Env): Promise<Response> {
    const [players, player] = await Promise.all([topPlayers(env.DB), findBySession(env.DB, bearerToken(request))]);
    const you = player ? toEntry(player, await rankOf(env.DB, player)) : null;

    return json({ players, you });
}

async function updatePlayer(request: Request, env: Env): Promise<Response> {
    const player = await findBySession(env.DB, bearerToken(request));
    if (!player) {
        return unknownPlayer();
    }

    const body = await readBody(request);
    const recorded = await recordProgress(env.DB, player, { stamps: body.stamps, tipsCents: body.tipsCents });
    if (!recorded.ok) {
        return json({ error: recorded.error }, 422);
    }

    return json({ you: toEntry(recorded.player, await rankOf(env.DB, recorded.player)) });
}

async function createAccount(request: Request, env: Env): Promise<Response> {
    const body = await readBody(request);
    const opened = await signUp(env.DB, { username: body.username, password: body.password }, bearerToken(request));
    if (!opened.ok) {
        return json({ error: opened.error }, 422);
    }

    return json(await session(env, opened.token, opened.player), 201);
}

async function createSession(request: Request, env: Env): Promise<Response> {
    const body = await readBody(request);
    const opened = await logIn(env.DB, { username: body.username, password: body.password });
    if (!opened.ok) {
        return opened.error === 'too_many_tries' ? json({ error: opened.error }, 429) : json({ error: opened.error }, 401);
    }

    return json(await session(env, opened.token, opened.player), 201);
}

async function deleteSession(request: Request, env: Env): Promise<Response> {
    await logOut(env.DB, bearerToken(request));
    return new Response(null, { status: 204 });
}

async function showSave(request: Request, env: Env): Promise<Response> {
    const player = await findBySession(env.DB, bearerToken(request));
    if (!player) {
        return unknownPlayer();
    }

    return json(await readSave(env.DB, player.id));
}

async function storeSave(request: Request, env: Env): Promise<Response> {
    const player = await findBySession(env.DB, bearerToken(request));
    if (!player) {
        return unknownPlayer();
    }
    if (!(await env.WRITE_LIMITER.limit({ key: `save:${player.id}` })).success) {
        return tooMany();
    }

    const body = await readBody(request);
    const base = body.baseUpdatedAt;
    if (!isValidSave(body.save) || !(base === undefined || base === null || typeof base === 'string')) {
        return json({ error: 'bad_save' }, 422);
    }

    const updatedAt = await writeSave(env.DB, player.id, body.save, base);
    return updatedAt ? json({ updatedAt }) : json({ error: 'save_conflict' }, 409);
}

async function session(env: Env, token: string, player: Player): Promise<{ token: string; username: string; you: unknown }> {
    return { token, username: player.name, you: toEntry(player, await rankOf(env.DB, player)) };
}

function json(body: unknown, status = 200): Response {
    return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function unknownPlayer(): Response {
    return json({ error: 'unknown_player' }, 401);
}

function tooMany(): Response {
    return new Response(null, { status: 429 });
}

function bearerToken(request: Request): string | null {
    return /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1] ?? null;
}

function clientAddress(request: Request): string {
    return request.headers.get('CF-Connecting-IP') ?? 'unknown';
}

async function readBody(request: Request): Promise<Record<string, unknown>> {
    // Checked before the body is read, so a huge body never sits in memory. A body with no length is not read.
    const length = Number(request.headers.get('Content-Length') ?? Number.NaN);
    if (!(length <= BODY_MAX_LENGTH)) {
        return {};
    }

    const text = await request.text().catch(() => '');
    if (text.length > BODY_MAX_LENGTH) {
        return {};
    }

    try {
        const body: unknown = JSON.parse(text);
        return typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
    } catch {
        return {};
    }
}
