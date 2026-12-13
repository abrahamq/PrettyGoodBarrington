// Checks how the game talks to the account routes (with a fake fetch, so no server is needed), and the password rule.
import { describe, expect, it } from 'vitest';
import { AccountClient, passwordProblem } from '../src/net/accountClient.ts';
import type { FetchLike } from '../src/net/api.ts';

interface Recorded {
    url: string;
    method: string;
    authorization: string | null;
    body: unknown;
}

function fakeFetch(status: number, body: unknown): FetchLike & { calls: Recorded[] } {
    const calls: Recorded[] = [];
    const fetchFn = async (url: string, init?: RequestInit) => {
        calls.push({
            url,
            method: init?.method ?? 'GET',
            authorization: new Headers(init?.headers).get('Authorization'),
            body: init?.body ? JSON.parse(String(init.body)) : null
        });
        return new Response(body === null ? null : JSON.stringify(body), { status });
    };
    return Object.assign(fetchFn, { calls });
}

const session = { token: 'session-token', username: 'ABE' };

describe('passwordProblem', () => {
    it('accepts 8 to 72 characters', () => {
        expect(passwordProblem('x'.repeat(8))).toBeNull();
        expect(passwordProblem('x'.repeat(72))).toBeNull();
    });

    it('names a password that is too short or too long', () => {
        expect(passwordProblem('x'.repeat(7))).toBe('password_too_short');
        expect(passwordProblem('x'.repeat(73))).toBe('password_too_long');
    });
});

describe('AccountClient', () => {
    it('signs up with the username and password, and returns the session', async () => {
        const fetchFn = fakeFetch(201, { ...session, you: { rank: 1 } });

        const result = await new AccountClient('http://api', fetchFn).signUp('ABE', 'long password', null);

        expect(result).toEqual({ ok: true, value: session });
        expect(fetchFn.calls[0]).toEqual({
            url: 'http://api/accounts', method: 'POST', authorization: null, body: { username: 'ABE', password: 'long password' }
        });
    });

    it('sends an old leaderboard token with the sign-up, to keep that row', async () => {
        const fetchFn = fakeFetch(201, session);

        await new AccountClient('http://api', fetchFn).signUp('ABE', 'long password', 'old-token');

        expect(fetchFn.calls[0].authorization).toBe('Bearer old-token');
    });

    it('logs in', async () => {
        const fetchFn = fakeFetch(201, session);

        const result = await new AccountClient('http://api', fetchFn).logIn('ABE', 'long password');

        expect(result).toEqual({ ok: true, value: session });
        expect(fetchFn.calls[0]).toMatchObject({ url: 'http://api/sessions', method: 'POST' });
    });

    it.each([
        [401, { error: 'bad_login' }, 'bad_login'],
        [429, { error: 'too_many_tries' }, 'too_many_tries'],
        [429, null, 'busy'],
        [422, { error: 'name_taken' }, 'name_taken'],
        [422, { error: 'password_invalid' }, 'password_invalid']
    ] as const)('passes on the answer %i %j as %s', async (status, body, error) => {
        expect(await new AccountClient('http://api', fakeFetch(status, body)).logIn('ABE', 'long password')).toEqual({ ok: false, error });
    });

    it('reports a server problem when the answer has no session', async () => {
        expect(await new AccountClient('http://api', fakeFetch(201, { token: 5 })).logIn('ABE', 'long password')).toEqual({ ok: false, error: 'server' });
    });

    it('logs out with the session token, and takes an empty answer as done', async () => {
        const fetchFn = fakeFetch(204, null);

        const result = await new AccountClient('http://api', fetchFn).logOut('session-token');

        expect(result).toEqual({ ok: true, value: true });
        expect(fetchFn.calls[0]).toEqual({ url: 'http://api/sessions/me', method: 'DELETE', authorization: 'Bearer session-token', body: null });
    });

    it('loads the save of the account, or null when it has none', async () => {
        const save = { version: 1, tips: 250 };
        const load = (body: unknown) => new AccountClient('http://api', fakeFetch(200, body)).loadSave('session-token');

        expect(await load({ save, updatedAt: '2026-12-13T00:00:00.000Z' })).toEqual({ ok: true, value: { save, updatedAt: '2026-12-13T00:00:00.000Z' } });
        expect(await load({ save: null, updatedAt: null })).toEqual({ ok: true, value: { save: null, updatedAt: null } });
    });

    it('stores the save with the session token and the time of the save it replaces', async () => {
        const fetchFn = fakeFetch(200, { updatedAt: '2026-12-13T00:00:00.000Z' });
        const save = { version: 1, tips: 250 };
        const client = new AccountClient('http://api', fetchFn);

        const result = await client.storeSave('session-token', save, '2026-12-12T00:00:00.000Z');
        await client.storeSave('session-token', save, null);

        expect(result).toEqual({ ok: true, value: { updatedAt: '2026-12-13T00:00:00.000Z' } });
        expect(fetchFn.calls[0]).toEqual({
            url: 'http://api/saves/me', method: 'PUT', authorization: 'Bearer session-token',
            body: { save, baseUpdatedAt: '2026-12-12T00:00:00.000Z' }
        });
        expect(fetchFn.calls[1].body).toEqual({ save, baseUpdatedAt: null });
    });

    it('stores a save that the player picked with no time, so the server always takes it', async () => {
        const fetchFn = fakeFetch(200, { updatedAt: '2026-12-13T00:00:00.000Z' });

        await new AccountClient('http://api', fetchFn).storeSave('session-token', { version: 1 });

        expect(fetchFn.calls[0].body).toEqual({ save: { version: 1 } });
    });

    it('reports a newer save from another device as save_conflict', async () => {
        const result = await new AccountClient('http://api', fakeFetch(409, { error: 'save_conflict' })).storeSave('session-token', { version: 1 }, null);

        expect(result).toEqual({ ok: false, error: 'save_conflict' });
    });

    it('reports an ended session as unknown_player', async () => {
        const result = await new AccountClient('http://api', fakeFetch(401, { error: 'unknown_player' })).storeSave('old', { version: 1 });

        expect(result).toEqual({ ok: false, error: 'unknown_player' });
    });
});
