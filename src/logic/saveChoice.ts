// Decides what to do at log-in, when this device and the account can each have a save.
import type { SaveData } from '../state/save.ts';

// 'ask' means both exist and differ, so the player picks one.
export type SaveChoice = 'none' | 'useDevice' | 'useAccount' | 'ask';

export function chooseSave(device: SaveData | null, account: SaveData | null): SaveChoice {
    if (!device) {
        return account ? 'useAccount' : 'none';
    }
    if (!account) {
        return 'useDevice';
    }
    return sameSave(device, account) ? 'none' : 'ask';
}

function sameSave(a: SaveData, b: SaveData): boolean {
    return JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
}

// Key order can differ between a save from this device and one from the server.
function sorted(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(sorted);
    }
    if (typeof value === 'object' && value !== null) {
        const record = value as Record<string, unknown>;
        return Object.fromEntries(Object.keys(record).sort().map((key) => [key, sorted(record[key])]));
    }
    return value;
}
