// Checks how the logged-in username and session token are kept in localStorage, apart from the save.
import { describe, expect, it } from 'vitest';
import { ACCOUNT_KEY, forgetAccount, loadAccount, saveAccount } from '../src/state/account.ts';
import { SAVE_KEY, newSave, resetSave, writeSave } from '../src/state/save.ts';
import { memoryStore } from './helpers/memoryStore.ts';

const account = { username: 'ABE', token: 'session-token', saveUpdatedAt: '2026-12-13T10:00:00.000Z', saveConflict: false };

describe('account', () => {
    it('is empty until the player logs in', () => {
        expect(loadAccount(memoryStore())).toBeNull();
    });

    it('loads back the saved username and token, and nothing else', () => {
        const store = memoryStore();
        saveAccount(account, store);

        expect(loadAccount(store)).toEqual(account);
        expect(JSON.parse(store.data.get(ACCOUNT_KEY)!)).toEqual(account);
    });

    it('reads an account with no save time as one with no save on the server and no conflict', () => {
        const store = memoryStore();
        store.data.set(ACCOUNT_KEY, JSON.stringify({ username: 'ABE', token: 'session-token' }));

        expect(loadAccount(store)).toEqual({ ...account, saveUpdatedAt: null });
    });

    it('ignores broken or incomplete data', () => {
        const store = memoryStore();

        store.data.set(ACCOUNT_KEY, '{not json');
        expect(loadAccount(store)).toBeNull();
        store.data.set(ACCOUNT_KEY, JSON.stringify({ username: 'ABE' }));
        expect(loadAccount(store)).toBeNull();
    });

    it('is gone after log out, and the save stays', () => {
        const store = memoryStore();
        saveAccount(account, store);
        writeSave(newSave(), store);

        forgetAccount(store);

        expect(loadAccount(store)).toBeNull();
        expect(store.data.has(SAVE_KEY)).toBe(true);
    });

    it('stays when the save is reset', () => {
        const store = memoryStore();
        saveAccount(account, store);

        resetSave(store);

        expect(loadAccount(store)).not.toBeNull();
    });
});
