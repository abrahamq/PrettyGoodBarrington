// Checks the background upload of saves: one at a time, with a gap, newest save only, and no crash on failure.
import { describe, expect, it } from 'vitest';
import { newSave, type SaveData } from '../src/state/save.ts';
import { forgetAccount, loadAccount, saveAccount, type Account } from '../src/state/account.ts';
import { SaveUploader, uploadSave } from '../src/state/saveSync.ts';
import type { ApiError } from '../src/net/api.ts';
import { memoryStore } from './helpers/memoryStore.ts';

const GAP_MS = 1000;

// A clock that the test moves by hand. `wait` jumps the clock forward, as a real wait does.
function harness(send?: (save: SaveData) => Promise<void>) {
    const sent: { tips: number; at: number }[] = [];
    let time = 0;
    const uploader = new SaveUploader(
        send ?? (async (save) => {
            sent.push({ tips: save.tips, at: time });
        }),
        GAP_MS,
        () => time,
        async (ms) => {
            time += ms;
        }
    );

    return { uploader, sent, advance: (ms: number) => (time += ms) };
}

function saveWithTips(tips: number): SaveData {
    return { ...newSave(), tips };
}

async function settle(): Promise<void> {
    for (let i = 0; i < 20; i++) {
        await Promise.resolve();
    }
}

describe('SaveUploader', () => {
    it('sends the first save at once', async () => {
        const { uploader, sent } = harness();

        uploader.push(saveWithTips(100));
        await settle();

        expect(sent).toEqual([{ tips: 100, at: 0 }]);
    });

    it('keeps a gap between uploads, and then sends only the newest save', async () => {
        const { uploader, sent } = harness();

        uploader.push(saveWithTips(100));
        uploader.push(saveWithTips(200));
        uploader.push(saveWithTips(300));
        await settle();

        expect(sent).toEqual([{ tips: 100, at: 0 }, { tips: 300, at: GAP_MS }]);
    });

    it('sends at once again after a quiet time', async () => {
        const { uploader, sent, advance } = harness();
        uploader.push(saveWithTips(100));
        await settle();

        advance(GAP_MS * 3);
        uploader.push(saveWithTips(200));
        await settle();

        expect(sent[1]).toEqual({ tips: 200, at: GAP_MS * 3 });
    });

    it('drops a save that waits when cleared', async () => {
        const { uploader, sent } = harness();

        uploader.push(saveWithTips(100));
        uploader.push(saveWithTips(200));
        uploader.clear();
        await settle();

        expect(sent).toEqual([{ tips: 100, at: 0 }]);
    });

    it('keeps going after an upload fails', async () => {
        const tips: number[] = [];
        const { uploader, advance } = harness(async (save) => {
            tips.push(save.tips);
            if (save.tips === 100) {
                throw new Error('offline');
            }
        });

        uploader.push(saveWithTips(100));
        await settle();
        advance(GAP_MS);
        uploader.push(saveWithTips(200));
        await settle();

        expect(tips).toEqual([100, 200]);
    });
});

describe('uploadSave', () => {
    const account: Account = { username: 'ABE', token: 'session-token', saveUpdatedAt: '2026-12-13T10:00:00.000Z', saveConflict: false };
    const newer = '2026-12-13T11:00:00.000Z';

    function setup(answer: { updatedAt: string } | ApiError, stored: Account | null = account) {
        const store = memoryStore();
        const calls: { token: string; base: string | null | undefined }[] = [];
        if (stored) {
            saveAccount(stored, store);
        }

        const storeSave = async (token: string, _save: object, base?: string | null) => {
            calls.push({ token, base });
            return typeof answer === 'string' ? { ok: false as const, error: answer } : { ok: true as const, value: answer };
        };
        return { store, calls, storeSave };
    }

    it('sends the save with the time of the save it replaces, and remembers the new time', async () => {
        const { store, calls, storeSave } = setup({ updatedAt: newer });

        await uploadSave(newSave(), storeSave, store);

        expect(calls).toEqual([{ token: 'session-token', base: account.saveUpdatedAt }]);
        expect(loadAccount(store)).toEqual({ ...account, saveUpdatedAt: newer });
    });

    it('sends nothing for a guest', async () => {
        const { store, calls, storeSave } = setup({ updatedAt: newer }, null);

        await uploadSave(newSave(), storeSave, store);

        expect(calls).toEqual([]);
    });

    it('marks a conflict when another device has a newer save, and then stops sending', async () => {
        const { store, calls, storeSave } = setup('save_conflict');

        await uploadSave(newSave(), storeSave, store);
        await uploadSave(newSave(), storeSave, store);

        expect(loadAccount(store)).toEqual({ ...account, saveConflict: true });
        expect(calls).toHaveLength(1);
    });

    it('makes the device a guest again when the session is gone', async () => {
        const { store, storeSave } = setup('unknown_player');

        await uploadSave(newSave(), storeSave, store);

        expect(loadAccount(store)).toBeNull();
    });

    it.each(['offline', 'server', 'busy'] as const)('keeps the account as it was when the answer is %s', async (error) => {
        const { store, storeSave } = setup(error);

        await uploadSave(newSave(), storeSave, store);

        expect(loadAccount(store)).toEqual(account);
    });

    it('ignores the answer when the player logged out or changed account during the upload', async () => {
        const other: Account = { username: 'BEA', token: 'other-token', saveUpdatedAt: null, saveConflict: false };

        for (const [answer, during] of [['unknown_player', other], ['save_conflict', other], [{ updatedAt: newer }, null]] as const) {
            const store = memoryStore();
            saveAccount(account, store);

            await uploadSave(newSave(), async () => {
                if (during) {
                    saveAccount(during, store);
                } else {
                    forgetAccount(store);
                }
                return typeof answer === 'string' ? { ok: false, error: answer } : { ok: true, value: answer };
            }, store);

            expect(loadAccount(store)).toEqual(during);
        }
    });
});
