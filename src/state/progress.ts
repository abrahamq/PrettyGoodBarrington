// Applies a finished minigame to the save: the best score only goes up, and a score of 0 (for example, from
// quitting) is not recorded. Minigames hand their result back to the Overworld as { stopId, passed, score }.
// Pay does not travel in a result: a minigame banks it when its shift ends (bankPay in session.ts), so a
// PLAY AGAIN keeps it and a quit earns nothing.
import { isSideGameId, type SideGameId } from '../data/sideGames.ts';
import { STOPS, type StopId } from '../data/stops.ts';
import { playerLevel } from '../logic/candyShop.ts';
import { scoopPlayerLevel } from '../logic/scoopShift.ts';
import type { Progress } from '../net/leaderboardClient.ts';
import type { SaveData } from './save.ts';
import { isRecord } from './storage.ts';

export interface MinigameResult {
    stopId: StopId;
    passed: boolean;
    score: number;
    // Scoop Stack only: the player's level at the end of the shift, kept for the next visit.
    scoopLevel?: number;
}

export function applyResult(save: SaveData, result: MinigameResult): SaveData {
    const best = save.bestScores[result.stopId] ?? 0;
    const bestScores = result.score > best ? { ...save.bestScores, [result.stopId]: result.score } : save.bestScores;

    return {
        ...save,
        bestScores,
        scoopLevel: result.scoopLevel === undefined ? save.scoopLevel : scoopPlayerLevel(result.scoopLevel)
    };
}

// A side game (src/data/sideGames.ts) hands back { sideGameId, passed, score }. Only its best score is kept,
// and a 0 is not recorded.
export interface SideGameResult {
    sideGameId: SideGameId;
    passed: boolean;
    score: number;
}

export function applySideGameResult(save: SaveData, result: SideGameResult): SaveData {
    const best = save.sideBests[result.sideGameId] ?? 0;

    return result.score > best ? { ...save, sideBests: { ...save.sideBests, [result.sideGameId]: result.score } } : save;
}

export function isSideGameResult(value: unknown): value is SideGameResult {
    return isRecord(value)
        && isSideGameId(value.sideGameId)
        && typeof value.passed === 'boolean'
        && typeof value.score === 'number';
}

// Coco's Candy Shop hands back { level, payCents, finished }. The level is kept for the next visit; the pay
// is here for the candy maker's line.
export interface CandyShopResult {
    level: number;
    payCents: number;
    // False when the player quit before the end of the shift.
    finished: boolean;
}

export function applyCandyShopResult(save: SaveData, result: CandyShopResult): SaveData {
    return { ...save, candyLevel: playerLevel(result.level) };
}

export function isCandyShopResult(value: unknown): value is CandyShopResult {
    return isRecord(value)
        && typeof value.level === 'number'
        && typeof value.payCents === 'number'
        && typeof value.finished === 'boolean';
}

// Steam hands back { payCents, finished }, for the noodle cook's line. Its level starts at 1 every shift, so
// nothing is kept.
export interface NoodleShopResult {
    payCents: number;
    // False when the player quit before the end of the shift.
    finished: boolean;
}

export function isNoodleShopResult(value: unknown): value is NoodleShopResult {
    return isRecord(value) && typeof value.payCents === 'number' && typeof value.finished === 'boolean';
}

export function addPay(save: SaveData, cents: number): SaveData {
    return cents > 0 ? { ...save, tips: save.tips + cents } : save;
}

export function leaderboardProgress(save: SaveData): Progress {
    return { tipsCents: save.tips };
}

export function isStopId(value: unknown): value is StopId {
    return STOPS.some((stop) => stop.id === value);
}

export function isMinigameResult(value: unknown): value is MinigameResult {
    return isRecord(value)
        && isStopId(value.stopId)
        && typeof value.passed === 'boolean'
        && typeof value.score === 'number'
        && (value.scoopLevel === undefined || typeof value.scoopLevel === 'number');
}
