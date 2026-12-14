import { faker } from '@faker-js/faker';
import { exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_FAILED_LOGINS } from '../src/accounts.ts';
import { clearDatabase, makeAccount, newPassword, playerName, seedPlayer } from './helpers.ts';

const BASE = 'https://board.example';
const DEV_ORIGIN = 'http://192.168.18.44:8080';

let address: string;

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

function signUp(username: string, password = newPassword(), token?: string): Promise<Response> {
    return call('/api/accounts', { method: 'POST', body: { username, password }, token });
}

function logIn(username: string, password: string): Promise<Response> {
    return call('/api/sessions', { method: 'POST', body: { username, password } });
}

// Each call gets its own address, so a spec with many writes does not use up the rate limit.
function fromNewAddress<T>(action: () => T): T {
    address = faker.internet.ipv4();
    return action();
}

beforeEach(async () => {
    await clearDatabase();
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
            await seedPlayer(`P${String(i).padStart(2, '0')}`, i % 9, i * 100);
        }

        const response = await call('/api/leaderboard');
        const board = await response.json<{ players: { rank: number }[]; you: unknown }>();

        expect(response.status).toBe(200);
        expect(board.players).toHaveLength(10);
        expect(board.players[0]).toEqual({ rank: 1, name: 'P08', stamps: 8, tipsCents: 800 });
        expect(board.players.map((player) => player.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        expect(board.you).toBeNull();
    });

    it('includes your own row when you send your session token', async () => {
        const { token, username } = await makeAccount();

        const board = await (await call('/api/leaderboard', { token })).json<{ you: unknown }>();

        expect(board.you).toEqual({ rank: 1, name: username, stamps: 0, tipsCents: 0 });
    });

    it('leaves you out when the token is unknown', async () => {
        const response = await call('/api/leaderboard', { token: faker.string.alphanumeric(32) });

        expect(response.status).toBe(200);
        expect((await response.json<{ you: unknown }>()).you).toBeNull();
    });
});

describe('POST /accounts', () => {
    it('makes an account and returns a session token that works', async () => {
        const response = await signUp('abe');
        const opened = await response.json<{ token: string; username: string; you: unknown }>();

        expect(response.status).toBe(201);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        expect(opened).toMatchObject({ username: 'ABE', you: { rank: 1, name: 'ABE', stamps: 0, tipsCents: 0 } });
        expect((await call('/api/saves/me', { token: opened.token })).status).toBe(200);
    });

    it('never sends the password back', async () => {
        const password = newPassword();

        const response = await signUp(playerName(), password);

        expect(await response.text()).not.toContain(password);
    });

    it.each([
        ['a taken name', { username: 'TAKEN', password: newPassword() }, 'name_taken'],
        ['a name with other characters', { username: 'A!', password: newPassword() }, 'name_invalid'],
        ['a rude name', { username: 'SHITHEAD', password: newPassword() }, 'name_not_allowed'],
        ['a short password', { username: 'BOB', password: faker.string.alphanumeric(4) }, 'password_invalid'],
        ['no password', { username: 'BOB' }, 'password_invalid'],
        ['no name', { password: newPassword() }, 'name_invalid']
    ])('answers 422 for %s', async (_case, body, error) => {
        await makeAccount('TAKEN');

        const response = await call('/api/accounts', { method: 'POST', body });

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({ error });
    });

    it.each([
        ['is not JSON', '{not json'],
        ['is too big', JSON.stringify({ username: 'BOB', password: newPassword(), filler: 'x'.repeat(40_000) })]
    ])('answers 422 for a body that %s', async (_case, body) => {
        const response = await exports.default.fetch(`${BASE}/api/accounts`, {
            method: 'POST',
            headers: { 'CF-Connecting-IP': address, 'Content-Type': 'application/json' },
            body
        });
        const signedUp = await call('/api/leaderboard');
        expect((await signedUp.json<{ players: unknown[] }>()).players).toEqual([]);

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({ error: 'name_invalid' });
    });

    it('lets the holder of an old leaderboard token put a password on that row', async () => {
        const name = playerName();
        const password = newPassword();
        const { token } = await seedPlayer(name, 4, 900);

        const response = await signUp(name, password, token);

        expect(response.status).toBe(201);
        expect(await response.json()).toMatchObject({ username: name, you: { stamps: 4, tipsCents: 900 } });
        expect((await logIn(name, password)).status).toBe(201);
    });

    it('does not take an old leaderboard token as a session', async () => {
        const { token } = await seedPlayer(playerName(), 1, 100);

        expect((await call('/api/saves/me', { token })).status).toBe(401);
        expect((await call('/api/players/me', { method: 'PATCH', token, body: { stamps: 2, tipsCents: 0 } })).status).toBe(401);
    });
});

describe('POST /sessions', () => {
    it('logs in and returns a new session token', async () => {
        const account = await makeAccount();

        const response = await logIn(account.username.toLowerCase(), account.password);
        const opened = await response.json<{ token: string; username: string }>();

        expect(response.status).toBe(201);
        expect(opened.username).toBe(account.username);
        expect(opened.token).not.toBe(account.token);
        expect((await call('/api/saves/me', { token: opened.token })).status).toBe(200);
    });

    it('answers 401 the same way for a wrong password and for an unknown name', async () => {
        const account = await makeAccount();

        const wrong = await logIn(account.username, newPassword());
        const unknown = await logIn(playerName(), newPassword());

        expect(wrong.status).toBe(401);
        expect(unknown.status).toBe(401);
        expect(await wrong.json()).toEqual({ error: 'bad_login' });
        expect(await unknown.json()).toEqual({ error: 'bad_login' });
    });

    it('answers 429 once the name is locked', async () => {
        const account = await makeAccount();
        for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
            await fromNewAddress(() => logIn(account.username, newPassword()));
        }

        const response = await fromNewAddress(() => logIn(account.username, account.password));

        expect(response.status).toBe(429);
        expect(await response.json()).toEqual({ error: 'too_many_tries' });
    });
});

describe('DELETE /sessions/me', () => {
    it('ends the session', async () => {
        const { token } = await makeAccount();

        const response = await call('/api/sessions/me', { method: 'DELETE', token });

        expect(response.status).toBe(204);
        expect((await call('/api/saves/me', { token })).status).toBe(401);
    });

    it('answers 204 with no token too', async () => {
        expect((await call('/api/sessions/me', { method: 'DELETE' })).status).toBe(204);
    });
});

describe('/saves/me', () => {
    it('stores a save and gives it back on another session of the account', async () => {
        const account = await makeAccount();
        const save = { version: 1, tips: faker.number.int({ max: 5000 }), character: faker.word.noun() };

        const stored = await call('/api/saves/me', { method: 'PUT', token: account.token, body: { save } });
        const second = await (await logIn(account.username, account.password)).json<{ token: string }>();
        const loaded = await call('/api/saves/me', { token: second.token });

        expect(stored.status).toBe(200);
        expect(await loaded.json()).toEqual({ save, updatedAt: (await stored.json<{ updatedAt: string }>()).updatedAt });
    });

    it('answers 409 to a device that did not see the newest save', async () => {
        const { token } = await makeAccount();
        const put = (body: unknown) => call('/api/saves/me', { method: 'PUT', token, body });
        const first = await (await put({ save: { version: 1, tips: 1 }, baseUpdatedAt: null })).json<{ updatedAt: string }>();
        await put({ save: { version: 1, tips: 2 }, baseUpdatedAt: first.updatedAt });

        const stale = await put({ save: { version: 1, tips: 3 }, baseUpdatedAt: first.updatedAt });

        expect(stale.status).toBe(409);
        expect(await stale.json()).toEqual({ error: 'save_conflict' });
        expect(await (await call('/api/saves/me', { token })).json()).toMatchObject({ save: { version: 1, tips: 2 } });
    });

    it('answers with no save for a new account', async () => {
        const { token } = await makeAccount();

        expect(await (await call('/api/saves/me', { token })).json()).toEqual({ save: null, updatedAt: null });
    });

    it.each([
        ['no version', { save: { tips: 5 } }],
        ['no save', {}],
        ['a base that is not text', { save: { version: 1 }, baseUpdatedAt: 5 }],
        ['a save that is too big', { save: { version: 1, filler: 'x'.repeat(17_000) } }]
    ])('answers 422 for %s, and keeps the stored save', async (_case, body) => {
        const { token } = await makeAccount();
        const save = { version: 1 };
        await call('/api/saves/me', { method: 'PUT', token, body: { save } });

        const response = await call('/api/saves/me', { method: 'PUT', token, body });

        expect(response.status).toBe(422);
        expect(await response.json()).toEqual({ error: 'bad_save' });
        expect(await (await call('/api/saves/me', { token })).json()).toMatchObject({ save });
    });

    it.each(['GET', 'PUT'])('answers 401 to %s with no session', async (method) => {
        const body = method === 'PUT' ? { save: { version: 1 } } : undefined;

        for (const token of [undefined, faker.string.alphanumeric(43)]) {
            const response = await call('/api/saves/me', { method, token, body });

            expect(response.status).toBe(401);
            expect(await response.json()).toEqual({ error: 'unknown_player' });
        }
    });

    it('limits each player to 10 saves a minute, whatever the address', async () => {
        const [one, other] = await Promise.all([makeAccount(), makeAccount()]);
        const put = (token: string) => fromNewAddress(() => call('/api/saves/me', { method: 'PUT', token, body: { save: { version: 1 } } }));
        for (let i = 0; i < 10; i++) {
            await put(one.token);
        }

        expect((await put(one.token)).status).toBe(429);
        expect((await put(other.token)).status).toBe(200);
    });
});

describe('PATCH /players/me', () => {
    it('updates your row, and never lowers it', async () => {
        const { token, username } = await makeAccount();
        await call('/api/players/me', { method: 'PATCH', token, body: { stamps: 2, tipsCents: 500 } });

        const response = await call('/api/players/me', { method: 'PATCH', token, body: { stamps: 3, tipsCents: 100 } });

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ you: { rank: 1, name: username, stamps: 3, tipsCents: 500 } });
    });

    it('answers 422 for a bad score', async () => {
        const { token } = await makeAccount();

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
    it('limits each address to 10 writes a minute across sign-up and log-in, and leaves reads alone', async () => {
        for (let i = 0; i < 5; i++) {
            await signUp(`RATE${i}`);
            await logIn(`RATE${i}`, newPassword());
        }

        const blocked = await call('/api/accounts', { method: 'POST', body: { username: playerName(), password: newPassword() }, headers: { Origin: DEV_ORIGIN } });

        expect(blocked.status).toBe(429);
        expect(blocked.headers.get('Access-Control-Allow-Origin')).toBe(DEV_ORIGIN);
        expect((await call('/api/leaderboard')).status).toBe(200);
    });

    it('counts each address on its own', async () => {
        for (let i = 0; i < 10; i++) {
            await signUp(`RATE${i}`);
        }

        const response = await fromNewAddress(() => signUp(playerName()));

        expect(response.status).toBe(201);
    });
});

describe('CORS', () => {
    function preflight(origin: string): Promise<Response> {
        return call('/api/accounts', {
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
        expect(response.headers.get('Access-Control-Allow-Methods')).toBe('GET, POST, PUT, PATCH, DELETE, OPTIONS');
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
        expect((await call('/api/players', { method: 'POST', body: { name: playerName(), stamps: 0, tipsCents: 0 } })).status).toBe(404);
    });

    it('answers 404 for an API path with no /api prefix', async () => {
        expect((await call('/leaderboard')).status).toBe(404);
        expect((await call('/up')).status).toBe(404);
        expect((await call('/accounts', { method: 'POST', body: { username: playerName(), password: newPassword() } })).status).toBe(404);
    });
});
