import { faker } from '@faker-js/faker';
import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { issuePlayer } from '../src/players.ts';

const BASE = 'https://board.example';
const DEV_ORIGIN = 'http://192.168.18.44:8080';

let address: string;

function playerName(): string {
    return faker.string.alpha({ length: 8, casing: 'upper' });
}

interface Call {
    method?: string;
    body?: unknown;
    token?: string;
    headers?: Record<string, string>;
}

function call(path: string, { method = 'GET', body, token, headers = {} }: Call = {}): Promise<Response> {
    return exports.default.fetch(`${BASE}${path}`, {
        method,
        headers: {
            'CF-Connecting-IP': address,
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...headers
        },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
}

async function join(name: string, stamps = 0, tipsCents = 0): Promise<string> {
    const response = await call('/api/players', { method: 'POST', body: { name, stamps, tipsCents } });
    const { token } = await response.json<{ token: string }>();
    return token;
}

beforeEach(async () => {
    await env.DB.exec('DELETE FROM players');
    // Each spec gets its own address, so one spec's writes do not use up another's rate limit.
    address = faker.internet.ipv4();
});

describe('GET /up', () => {
    it('answers 200', async () => {
        expect((await call('/api/up')).status).toBe(200);
    });
});

describe('GET /leaderboard', () => {
    it('lists the top ten in order, with ranks', async () => {
        for (let i = 0; i < 12; i++) {
            await issuePlayer(env.DB, { name: `P${String(i).padStart(2, '0')}`, stamps: i % 9, tipsCents: i * 100 });
        }

        const response = await call('/api/leaderboard');
        const board = await response.json<{ players: { rank: number }[]; you: unknown }>();

        expect(response.status).toBe(200);
        expect(board.players).toHaveLength(10);
        expect(board.players[0]).toEqual({ rank: 1, name: 'P08', stamps: 8, tipsCents: 800 });
        expect(board.players.map((player) => player.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        expect(board.you).toBeNull();
    });

    it('includes your own row when you send your token', async () => {
        const name = playerName();
        const token = await join(name, 1, 250);

        const board = await (await call('/api/leaderboard', { token })).json<{ you: unknown }>();

        expect(board.you).toEqual({ rank: 1, name, stamps: 1, tipsCents: 250 });
    });

    it('leaves you out when the token is unknown', async () => {
        const response = await call('/api/leaderboard', { token: faker.string.alphanumeric(32) });

        expect(response.status).toBe(200);
        expect((await response.json<{ you: unknown }>()).you).toBeNull();
    });
});

describe('POST /players', () => {
    it('creates a player and returns the token', async () => {
        const response = await call('/api/players', { method: 'POST', body: { name: 'abe', stamps: 2, tipsCents: 1250 } });
        const joined = await response.json<{ token: string; you: unknown }>();

        expect(response.status).toBe(201);
        expect(joined.token).toBeTruthy();
        expect(joined.you).toEqual({ rank: 1, name: 'ABE', stamps: 2, tipsCents: 1250 });
    });

    it.each([
        ['a taken name', { name: 'TAKEN', stamps: 0, tipsCents: 0 }, 'name_taken'],
        ['a name with other characters', { name: 'A!', stamps: 0, tipsCents: 0 }, 'name_invalid'],
        ['a rude name', { name: 'SHITHEAD', stamps: 0, tipsCents: 0 }, 'name_not_allowed'],
        ['a score over the cap', { name: 'BOB', stamps: 99, tipsCents: 0 }, 'bad_score'],
        ['no name', { stamps: 0, tipsCents: 0 }, 'name_invalid']
    ])('answers 422 for %s', async (_case, body, error) => {
        await join('TAKEN');

        const response = await call('/api/players', { method: 'POST', body });

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({ error });
    });

    it('answers 422 for a body that is not JSON', async () => {
        const response = await exports.default.fetch(`${BASE}/api/players`, {
            method: 'POST',
            headers: { 'CF-Connecting-IP': address, 'Content-Type': 'application/json' },
            body: '{not json'
        });

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({ error: 'name_invalid' });
    });
});

describe('PATCH /players/me', () => {
    it('updates your row, and never lowers it', async () => {
        const name = playerName();
        const token = await join(name, 2, 500);

        const response = await call('/api/players/me', { method: 'PATCH', token, body: { stamps: 3, tipsCents: 100 } });

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ you: { rank: 1, name, stamps: 3, tipsCents: 500 } });
    });

    it('answers 422 for a bad score', async () => {
        const token = await join(playerName());

        const response = await call('/api/players/me', { method: 'PATCH', token, body: { stamps: 99, tipsCents: 0 } });

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({ error: 'bad_score' });
    });

    it.each([
        ['no token', undefined],
        ['an unknown token', faker.string.alphanumeric(32)]
    ])('answers 401 with %s', async (_case, token) => {
        const response = await call('/api/players/me', { method: 'PATCH', token, body: { stamps: 3, tipsCents: 0 } });

        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({ error: 'unknown_player' });
    });
});

describe('rate limit', () => {
    it('limits each address to 10 writes a minute, and leaves reads alone', async () => {
        for (let i = 0; i < 10; i++) {
            await join(`RATE${i}`);
        }

        const blocked = await call('/api/players', { method: 'POST', body: { name: playerName(), stamps: 0, tipsCents: 0 }, headers: { Origin: DEV_ORIGIN } });

        expect(blocked.status).toBe(429);
        expect(blocked.headers.get('Access-Control-Allow-Origin')).toBe(DEV_ORIGIN);
        expect((await call('/api/leaderboard')).status).toBe(200);
    });

    it('counts each address on its own', async () => {
        for (let i = 0; i < 10; i++) {
            await join(`RATE${i}`);
        }
        address = faker.internet.ipv4();

        const response = await call('/api/players', { method: 'POST', body: { name: playerName(), stamps: 0, tipsCents: 0 } });

        expect(response.status).toBe(201);
    });
});

describe('CORS', () => {
    function preflight(origin: string): Promise<Response> {
        return call('/api/players', {
            method: 'OPTIONS',
            headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type, authorization' }
        });
    }

    it.each([
        DEV_ORIGIN,
        'http://localhost:8080',
        'http://127.0.0.1:8080',
        'http://10.0.0.7:8080',
        'http://172.16.4.2:8080',
        'https://game.example'
    ])('lets %s call the API', async (origin) => {
        const response = await preflight(origin);

        expect(response.status).toBe(204);
        expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin);
        expect(response.headers.get('Access-Control-Allow-Methods')).toContain('PATCH');
        expect(response.headers.get('Access-Control-Allow-Headers')).toBe('content-type, authorization');
    });

    it.each([
        'https://example.com',
        'http://localhost:9090',
        'http://172.32.0.1:8080',
        'http://192.168.18.44:8080.evil.example'
    ])('does not let %s call the API', async (origin) => {
        expect((await preflight(origin)).headers.get('Access-Control-Allow-Origin')).toBeNull();
    });

    it('adds the origin to a normal answer too', async () => {
        const response = await call('/api/leaderboard', { headers: { Origin: DEV_ORIGIN } });

        expect(response.headers.get('Access-Control-Allow-Origin')).toBe(DEV_ORIGIN);
        expect(response.headers.get('Vary')).toBe('Origin');
    });
});

describe('unknown routes', () => {
    it('answers 404', async () => {
        expect((await call(`/api/${faker.word.noun()}`)).status).toBe(404);
        expect((await call('/api/players', { method: 'DELETE' })).status).toBe(404);
    });

    it('answers 404 for an API path with no /api prefix', async () => {
        expect((await call('/leaderboard')).status).toBe(404);
        expect((await call('/up')).status).toBe(404);
    });
});
