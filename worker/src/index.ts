import { preflight, withCors } from './cors.ts';
import { findByToken, issuePlayer, rankOf, recordProgress, toEntry, topPlayers, type Scores } from './players.ts';

type Handler = (request: Request, env: Env) => Promise<Response>;

interface Route {
    handler: Handler;
    limited: boolean;
}

const ROUTES: Record<string, Route> = {
    'GET /api/up': { handler: up, limited: false },
    'GET /api/leaderboard': { handler: showLeaderboard, limited: false },
    'POST /api/players': { handler: createPlayer, limited: true },
    'PATCH /api/players/me': { handler: updatePlayer, limited: true }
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
        return new Response(null, { status: 429 });
    }
    return found.handler(request, env);
}

async function up(): Promise<Response> {
    return json({ ok: true });
}

async function showLeaderboard(request: Request, env: Env): Promise<Response> {
    const [players, player] = await Promise.all([topPlayers(env.DB), findByToken(env.DB, bearerToken(request))]);
    const you = player ? toEntry(player, await rankOf(env.DB, player)) : null;

    return json({ players, you });
}

async function createPlayer(request: Request, env: Env): Promise<Response> {
    const body = await readBody(request);
    const issued = await issuePlayer(env.DB, { name: body.name, stamps: body.stamps, tipsCents: body.tipsCents });
    if (!issued.ok) {
        return json({ error: issued.error }, 422);
    }

    return json({ token: issued.token, you: toEntry(issued.player, await rankOf(env.DB, issued.player)) }, 201);
}

async function updatePlayer(request: Request, env: Env): Promise<Response> {
    const player = await findByToken(env.DB, bearerToken(request));
    if (!player) {
        return json({ error: 'unknown_player' }, 401);
    }

    const body = await readBody(request);
    const recorded = await recordProgress(env.DB, player, { stamps: body.stamps, tipsCents: body.tipsCents });
    if (!recorded.ok) {
        return json({ error: recorded.error }, 422);
    }

    return json({ you: toEntry(recorded.player, await rankOf(env.DB, recorded.player)) });
}

function json(body: unknown, status = 200): Response {
    return Response.json(body, { status });
}

function bearerToken(request: Request): string | null {
    return /^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1] ?? null;
}

function clientAddress(request: Request): string {
    return request.headers.get('CF-Connecting-IP') ?? 'unknown';
}

async function readBody(request: Request): Promise<Partial<Scores> & { name?: unknown }> {
    const body: unknown = await request.json().catch(() => null);
    return typeof body === 'object' && body !== null ? body : {};
}
