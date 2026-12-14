// A leaderboard name and secret token from before accounts (Phase 10A). A device that still holds one can
// sign up with that name and keep its row; see src/scenes/Account.ts. Nothing writes a new one in the game.
import { browserStore, isRecord, readJson, removeKey, writeJson, type KeyValueStore } from './storage.ts';

export const IDENTITY_KEY = 'msq-leaderboard';

export interface LeaderboardIdentity {
    name: string;
    token: string;
}

export function loadIdentity(store: KeyValueStore | null = browserStore()): LeaderboardIdentity | null {
    const stored = readJson(store, IDENTITY_KEY);

    if (!isRecord(stored) || typeof stored.name !== 'string' || typeof stored.token !== 'string') {
        return null;
    }

    return { name: stored.name, token: stored.token };
}

export function saveIdentity(identity: LeaderboardIdentity, store: KeyValueStore | null = browserStore()): boolean {
    return writeJson(store, IDENTITY_KEY, identity);
}

export function forgetIdentity(store: KeyValueStore | null = browserStore()): void {
    removeKey(store, IDENTITY_KEY);
}
