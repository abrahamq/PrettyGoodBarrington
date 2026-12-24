// Talks to the account routes of the server in worker/: sign up, log in, log out, and the save that the account keeps.
// The password goes to the server only in these two calls, and the game never stores it.
import { isRecord } from '../state/storage.ts';
import { ApiClient, browserBaseUrl, type Result } from './api.ts';

export const PASSWORD_MIN_LENGTH = 4;
export const PASSWORD_MAX_LENGTH = 72;

export interface Session {
    username: string;
    token: string;
}

export interface StoredSave {
    save: unknown;
    updatedAt: string | null;
}

export type PasswordProblem = 'password_too_short' | 'password_too_long';

export function passwordProblem(password: string): PasswordProblem | null {
    if (password.length < PASSWORD_MIN_LENGTH) {
        return 'password_too_short';
    }
    return password.length > PASSWORD_MAX_LENGTH ? 'password_too_long' : null;
}

export class AccountClient extends ApiClient {
    // A leaderboard token from before accounts lets the player keep that name and its scores.
    signUp(username: string, password: string, oldLeaderboardToken: string | null): Promise<Result<Session>> {
        return this.request('POST', '/accounts', oldLeaderboardToken, { username, password }, readSession);
    }

    logIn(username: string, password: string): Promise<Result<Session>> {
        return this.request('POST', '/sessions', null, { username, password }, readSession);
    }

    logOut(token: string): Promise<Result<true>> {
        return this.request('DELETE', '/sessions/me', token, null, () => true);
    }

    // `save` is the stored save as the server holds it, or null when the account has none.
    loadSave(token: string): Promise<Result<StoredSave>> {
        return this.request('GET', '/saves/me', token, null, readStoredSave);
    }

    // `base` is the updatedAt that this device last saw. The server then refuses the save ('save_conflict') if
    // another device stored a newer one. Leave `base` out only when the player picked this save over the other.
    // `scores` go on the leaderboards.
    storeSave(token: string, save: object, base?: string | null, scores?: object): Promise<Result<{ updatedAt: string }>> {
        const body = { save, ...(base === undefined ? {} : { baseUpdatedAt: base }), ...(scores ? { scores } : {}) };
        return this.request('PUT', '/saves/me', token, body, (answer) =>
            isRecord(answer) && typeof answer.updatedAt === 'string' ? { updatedAt: answer.updatedAt } : null
        );
    }
}

export function accountClient(): AccountClient {
    return new AccountClient(browserBaseUrl());
}

function readStoredSave(body: unknown): StoredSave | null {
    if (!isRecord(body)) {
        return null;
    }
    return { save: body.save ?? null, updatedAt: typeof body.updatedAt === 'string' ? body.updatedAt : null };
}

function readSession(body: unknown): Session | null {
    if (!isRecord(body) || typeof body.token !== 'string' || typeof body.username !== 'string') {
        return null;
    }
    return { username: body.username, token: body.token };
}
