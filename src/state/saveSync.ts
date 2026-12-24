// Saves the game on this device and, for a logged-in player, sends the save to the server too, with their scores for the
// leaderboards.
// The game never waits for the server: uploads run in the background, one at a time, and a failed one is dropped
// (the next save tries again). The Overworld saves at every step, so uploads keep a gap between them.
// If another device stored a newer save, the server refuses this one, and uploads stop until the player picks a save.
import { accountClient, type AccountClient } from '../net/accountClient.ts';
import { forgetAccount, loadAccount, saveAccount } from './account.ts';
import { scoresOf } from './records.ts';
import { writeSave, type SaveData } from './save.ts';
import { browserStore, type KeyValueStore } from './storage.ts';

export const UPLOAD_GAP_MS = 20_000;

export class SaveUploader {
    private pending: SaveData | null = null;
    private busy = false;
    private lastSentAt = -Infinity;
    private readonly send: (save: SaveData) => Promise<void>;
    private readonly gapMs: number;
    private readonly now: () => number;
    private readonly wait: (ms: number) => Promise<void>;

    constructor(
        send: (save: SaveData) => Promise<void>,
        gapMs = UPLOAD_GAP_MS,
        now: () => number = () => Date.now(),
        wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    ) {
        this.send = send;
        this.gapMs = gapMs;
        this.now = now;
        this.wait = wait;
    }

    // Only the newest save matters: it replaces one that still waits.
    push(save: SaveData): void {
        this.pending = save;
        if (!this.busy) {
            void this.run();
        }
    }

    clear(): void {
        this.pending = null;
    }

    private async run(): Promise<void> {
        this.busy = true;
        while (this.pending) {
            const waitMs = this.lastSentAt + this.gapMs - this.now();
            if (waitMs > 0) {
                await this.wait(waitMs);
                continue;
            }

            const save = this.pending;
            this.pending = null;
            this.lastSentAt = this.now();
            await this.send(save).catch(() => undefined);
        }
        this.busy = false;
    }
}

type StoreSave = AccountClient['storeSave'];

// Sends one save for the account that is logged in now. The answer counts only if the same session is still
// logged in when it arrives: the player can log out, or log in as someone else, while the request is under way.
export async function uploadSave(save: SaveData, storeSave: StoreSave, store: KeyValueStore | null = browserStore()): Promise<void> {
    const account = loadAccount(store);
    if (!account || account.saveConflict) {
        return;
    }

    const result = await storeSave(account.token, save, account.saveUpdatedAt, scoresOf(save));
    if (loadAccount(store)?.token !== account.token) {
        return;
    }

    if (result.ok) {
        saveAccount({ ...account, saveUpdatedAt: result.value.updatedAt }, store);
    } else if (result.error === 'save_conflict') {
        saveAccount({ ...account, saveConflict: true }, store);
    } else if (result.error === 'unknown_player') {
        // The server no longer knows this session (it ended, or the account is gone). The save stays on the device,
        // and the Title screen asks for a log-in the next time it opens.
        forgetAccount(store);
    }
}

const uploader = new SaveUploader((save) => uploadSave(save, (...sent) => accountClient().storeSave(...sent)));

export function saveGame(save: SaveData): void {
    writeSave(save);
    if (loadAccount()) {
        uploader.push(save);
    }
}

export function dropWaitingUpload(): void {
    uploader.clear();
}
