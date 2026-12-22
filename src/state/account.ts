// Remembers who is logged in on this device: the username and the session token from the server.
// The password is never kept. It has its own localStorage key, apart from the save.
import { browserStore, isRecord, readJson, removeKey, writeJson, type KeyValueStore } from './storage.ts';

export const ACCOUNT_KEY = 'msq-account';

export interface Account {
    username: string;
    token: string;
    // When the server stored the account's save, as this device last saw it. null: the account had no save.
    saveUpdatedAt: string | null;
    // True when another device stored a newer save. Uploads stop until the player picks a save (Account scene).
    saveConflict: boolean;
}

export function loadAccount(store: KeyValueStore | null = browserStore()): Account | null {
    const stored = readJson(store, ACCOUNT_KEY);

    if (!isRecord(stored) || typeof stored.username !== 'string' || typeof stored.token !== 'string') {
        return null;
    }

    return {
        username: stored.username,
        token: stored.token,
        saveUpdatedAt: typeof stored.saveUpdatedAt === 'string' ? stored.saveUpdatedAt : null,
        saveConflict: stored.saveConflict === true
    };
}

export function saveAccount(account: Account, store: KeyValueStore | null = browserStore()): boolean {
    return writeJson(store, ACCOUNT_KEY, account);
}

export function forgetAccount(store: KeyValueStore | null = browserStore()): void {
    removeKey(store, ACCOUNT_KEY);
}
