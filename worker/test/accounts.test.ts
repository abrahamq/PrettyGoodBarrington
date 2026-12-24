import { faker } from '@faker-js/faker';
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { LOCK_MS, MAX_FAILED_LOGINS, SESSION_MS, findBySession, logIn, logOut, signUp } from '../src/accounts.ts';
import { allBoards } from '../src/boards.ts';
import { clearDatabase, makeAccount, newPassword, playerName, seedPlayer } from './helpers.ts';

function later(from: Date, ms: number): Date {
    return new Date(from.getTime() + ms);
}

async function failLogins(username: string, times: number, now: Date): Promise<void> {
    for (let i = 0; i < times; i++) {
        await logIn(env.DB, { username, password: newPassword() }, now);
    }
}

beforeEach(clearDatabase);

describe('signUp', () => {
    it('makes a player with the tidied name and opens a session', async () => {
        const opened = await signUp(env.DB, { username: '  abe   q ', password: newPassword() }, null);

        expect(opened).toMatchObject({ ok: true, player: { name: 'ABE Q' } });
        expect(opened.ok && (await findBySession(env.DB, opened.token))).toMatchObject({ name: 'ABE Q' });
    });

    it('stores digests only: not the password, and not the session token', async () => {
        const password = newPassword();
        const { token, username } = await makeAccount(playerName(), password);

        const player = await env.DB.prepare('SELECT * FROM players WHERE name = ?').bind(username).first();
        const session = await env.DB.prepare('SELECT * FROM sessions').first();

        expect(JSON.stringify(player)).not.toContain(password);
        expect(JSON.stringify(session)).not.toContain(token);
        expect(session?.token_digest).toMatch(/^[0-9a-f]{64}$/);
    });

    it('refuses a taken name, in any case', async () => {
        const { username } = await makeAccount();

        expect(await signUp(env.DB, { username: username.toLowerCase(), password: newPassword() }, null)).toEqual({ ok: false, error: 'name_taken' });
    });

    it.each([
        ['A!', 'name_invalid'],
        ['SHITHEAD', 'name_not_allowed'],
        [undefined, 'name_invalid']
    ])('refuses the name %j with %s', async (username, error) => {
        expect(await signUp(env.DB, { username, password: newPassword() }, null)).toEqual({ ok: false, error });
    });

    it.each([
        ['too short', faker.string.alphanumeric(3)],
        ['too long', faker.string.alphanumeric(73)],
        ['missing', undefined]
    ])('refuses a password that is %s', async (_case, password) => {
        expect(await signUp(env.DB, { username: playerName(), password }, null)).toEqual({ ok: false, error: 'password_invalid' });
    });
});

describe('signUp with an old leaderboard token', () => {
    it('puts the password on the same row, and keeps its scores', async () => {
        const name = playerName();
        const password = newPassword();
        const { player, token } = await seedPlayer(name, 700);

        const opened = await signUp(env.DB, { username: name, password }, token);

        expect(opened).toMatchObject({ ok: true, player: { id: player.id } });
        expect((await allBoards(env.DB, player.id)).money.you?.value).toBe(700);
        expect(await logIn(env.DB, { username: name, password })).toMatchObject({ ok: true, player: { id: player.id } });
    });

    it('works one time only', async () => {
        const name = playerName();
        const { token } = await seedPlayer(name);
        await signUp(env.DB, { username: name, password: newPassword() }, token);

        expect(await signUp(env.DB, { username: name, password: newPassword() }, token)).toEqual({ ok: false, error: 'name_taken' });
    });

    it('does not let another token claim the name', async () => {
        const name = playerName();
        await seedPlayer(name);
        const other = await seedPlayer(playerName());

        expect(await signUp(env.DB, { username: name, password: newPassword() }, other.token)).toEqual({ ok: false, error: 'name_taken' });
        expect(await signUp(env.DB, { username: name, password: newPassword() }, faker.string.alphanumeric(32))).toEqual({ ok: false, error: 'name_taken' });
    });

    it('makes a new row when the token holder picks a different free name', async () => {
        const { player, token } = await seedPlayer(playerName());

        const opened = await signUp(env.DB, { username: playerName(), password: newPassword() }, token);

        expect(opened.ok && opened.player.id).not.toBe(player.id);
        expect(await signUp(env.DB, { username: player.name, password: newPassword() }, token)).toMatchObject({ ok: true, player: { id: player.id } });
    });

    it('does not let a session token of an account claim it again', async () => {
        const account = await makeAccount();

        expect(await signUp(env.DB, { username: account.username, password: newPassword() }, account.token)).toEqual({ ok: false, error: 'name_taken' });
    });
});

describe('logIn', () => {
    it('opens a new session for the right password, in any case of the name', async () => {
        const account = await makeAccount();

        const opened = await logIn(env.DB, { username: ` ${account.username.toLowerCase()} `, password: account.password });

        expect(opened).toMatchObject({ ok: true, player: { id: account.player.id } });
        expect(opened.ok && opened.token).not.toBe(account.token);
    });

    it('gives the same answer for a wrong password, an unknown name, and a row with no password', async () => {
        const account = await makeAccount();
        const old = await seedPlayer(playerName());
        const refused = { ok: false, error: 'bad_login' };

        expect(await logIn(env.DB, { username: account.username, password: newPassword() })).toEqual(refused);
        expect(await logIn(env.DB, { username: playerName(), password: newPassword() })).toEqual(refused);
        expect(await logIn(env.DB, { username: old.player.name, password: newPassword() })).toEqual(refused);
        expect(await logIn(env.DB, { username: account.username, password: undefined })).toEqual(refused);
    });

    it(`locks the name for 15 minutes after ${MAX_FAILED_LOGINS} wrong tries, even for the right password`, async () => {
        const account = await makeAccount();
        const now = new Date();
        await failLogins(account.username, MAX_FAILED_LOGINS, now);

        expect(await logIn(env.DB, { username: account.username, password: account.password }, later(now, LOCK_MS - 1000))).toEqual({ ok: false, error: 'too_many_tries' });
        expect(await logIn(env.DB, { username: account.username, password: account.password }, later(now, LOCK_MS + 1000))).toMatchObject({ ok: true });
    });

    it('checks the try that reaches the limit, and the right password there ends the count', async () => {
        const account = await makeAccount();
        const now = new Date();
        await failLogins(account.username, MAX_FAILED_LOGINS - 1, now);

        expect(await logIn(env.DB, { username: account.username, password: account.password }, now)).toMatchObject({ ok: true });
        expect(await logIn(env.DB, { username: account.username, password: account.password }, now)).toMatchObject({ ok: true });
    });

    it('lets at most 5 of many tries at the same moment reach the password check', async () => {
        const account = await makeAccount();
        const now = new Date();

        const results = await Promise.all(
            Array.from({ length: 12 }, () => logIn(env.DB, { username: account.username, password: newPassword() }, now))
        );

        expect(results.filter((result) => !result.ok && result.error === 'bad_login')).toHaveLength(MAX_FAILED_LOGINS);
        expect(results.filter((result) => !result.ok && result.error === 'too_many_tries')).toHaveLength(12 - MAX_FAILED_LOGINS);
    });

    it('does not count tries that arrive during the lock, and counts from 0 after it', async () => {
        const account = await makeAccount();
        const now = new Date();
        await failLogins(account.username, MAX_FAILED_LOGINS + 3, now);
        const after = later(now, LOCK_MS + 1000);

        await failLogins(account.username, MAX_FAILED_LOGINS - 1, after);

        expect(await logIn(env.DB, { username: account.username, password: account.password }, after)).toMatchObject({ ok: true });
    });

    it('counts a password of a wrong length as a wrong try', async () => {
        const account = await makeAccount();
        const now = new Date();
        for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
            await logIn(env.DB, { username: account.username, password: 'x' }, now);
        }

        expect(await logIn(env.DB, { username: account.username, password: account.password }, now)).toEqual({ ok: false, error: 'too_many_tries' });
    });

    it('does not lock before the last wrong try, and a good login starts the count again', async () => {
        const account = await makeAccount();
        const now = new Date();

        await failLogins(account.username, MAX_FAILED_LOGINS - 1, now);
        expect(await logIn(env.DB, { username: account.username, password: account.password }, now)).toMatchObject({ ok: true });
        await failLogins(account.username, MAX_FAILED_LOGINS - 1, now);

        expect(await logIn(env.DB, { username: account.username, password: account.password }, now)).toMatchObject({ ok: true });
    });
});

describe('sessions', () => {
    it('finds nobody for an unknown, missing, or old leaderboard token', async () => {
        await makeAccount();
        const old = await seedPlayer(playerName());

        expect(await findBySession(env.DB, faker.string.alphanumeric(43))).toBeNull();
        expect(await findBySession(env.DB, null)).toBeNull();
        expect(await findBySession(env.DB, old.token)).toBeNull();
    });

    it('ends after 30 days', async () => {
        const now = new Date();
        const { token } = await makeAccount(playerName(), newPassword(), now);

        expect(await findBySession(env.DB, token, later(now, SESSION_MS - 1000))).not.toBeNull();
        expect(await findBySession(env.DB, token, later(now, SESSION_MS + 1000))).toBeNull();
    });

    it('ends at log out, and leaves the other sessions of the account', async () => {
        const account = await makeAccount();
        const second = await logIn(env.DB, { username: account.username, password: account.password });

        await logOut(env.DB, account.token);

        expect(await findBySession(env.DB, account.token)).toBeNull();
        expect(second.ok && (await findBySession(env.DB, second.token))).not.toBeNull();
    });

    it('go away with the player row', async () => {
        const account = await makeAccount();

        await env.DB.prepare('DELETE FROM players WHERE name = ?').bind(account.username).run();

        expect(await env.DB.prepare('SELECT COUNT(*) AS count FROM sessions').first('count')).toBe(0);
    });
});
