// Checks the game's side of the leaderboard: name rules, where the API lives, and how the client
// talks to it (with a fake fetch, so no server is needed) and reports failures.
import { describe, expect, it } from 'vitest';
import { BOARDS } from '../src/data/leaderboards.ts';
import {
    LeaderboardClient, leaderboardBaseUrl, nameProblem, tidyName, type FetchLike
} from '../src/net/leaderboardClient.ts';

function fakeFetch(status: number, body: unknown): FetchLike & { calls: { url: string; init?: RequestInit }[] } {
    const calls: { url: string; init?: RequestInit }[] = [];
    const fetchFn = async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    };
    return Object.assign(fetchFn, { calls });
}

describe('names', () => {
    it('tidies a name the way the server does', () => {
        expect(tidyName('  abe   q ')).toBe('ABE Q');
    });

    it('explains what is wrong with a name, or returns null when it is fine', () => {
        expect(nameProblem('AB')).toBe('too_short');
        expect(nameProblem('ABCDEFGHIJK')).toBe('too_long');
        expect(nameProblem('ABE!')).toBe('bad_characters');
        expect(nameProblem('ABE Q')).toBeNull();
    });
});

describe('leaderboardBaseUrl', () => {
    const hosted = { protocol: 'https:', hostname: 'game.example', origin: 'https://game.example' };
    const onWifi = { protocol: 'http:', hostname: '192.168.18.44', origin: 'http://192.168.18.44:8080' };

    it('uses the configured address when there is one', () => {
        expect(leaderboardBaseUrl(hosted, 'https://api.example/api/', false)).toBe('https://api.example/api');
        expect(leaderboardBaseUrl(onWifi, 'https://api.example/api', true)).toBe('https://api.example/api');
    });

    it('uses /api on its own origin when it is built for hosting', () => {
        expect(leaderboardBaseUrl(hosted, undefined, false)).toBe('https://game.example/api');
        expect(leaderboardBaseUrl(hosted, '  ', false)).toBe('https://game.example/api');
    });

    it('uses port 3030 on the same host as the dev server, so phones on Wi-Fi work', () => {
        expect(leaderboardBaseUrl(onWifi, undefined, true)).toBe('http://192.168.18.44:3030/api');
    });
});

describe('LeaderboardClient', () => {
    const entry = { rank: 1, name: 'ABE', value: 1250 };
    const boards = Object.fromEntries(BOARDS.map(({ id }) => [id, { top: [entry], you: null }]));

    it('loads every board, sending the token when there is one', async () => {
        const fetchFn = fakeFetch(200, { boards });
        const result = await new LeaderboardClient('http://api', fetchFn).boards('secret');

        expect(result).toEqual({ ok: true, value: boards });
        expect(fetchFn.calls[0].url).toBe('http://api/leaderboard');
        expect(new Headers(fetchFn.calls[0].init?.headers).get('Authorization')).toBe('Bearer secret');
    });

    it('names the failures: an answer it cannot read, too many tries, and server trouble', async () => {
        const load = (status: number, body: unknown) => new LeaderboardClient('http://api', fakeFetch(status, body)).boards(null);

        expect(await load(200, { players: [] })).toEqual({ ok: false, error: 'server' });
        expect(await load(200, { boards: { ...boards, days: { top: [{ rank: 1 }], you: null } } })).toEqual({ ok: false, error: 'server' });
        expect(await load(429, {})).toEqual({ ok: false, error: 'busy' });
        expect(await load(500, {})).toEqual({ ok: false, error: 'server' });
    });

    it('reports offline when the request fails or takes too long', async () => {
        const failing: FetchLike = async () => {
            throw new TypeError('Failed to fetch');
        };
        const hanging: FetchLike = (_url, init) =>
            new Promise((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));

        expect(await new LeaderboardClient('http://api', failing).boards(null)).toEqual({ ok: false, error: 'offline' });
        expect(await new LeaderboardClient('http://api', hanging, 20).boards(null)).toEqual({ ok: false, error: 'offline' });
    });
});
