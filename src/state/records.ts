// This player's scores for the leaderboards (src/data/leaderboards.ts), and whether a shift just broke the all-time record.
import type { Scene } from 'phaser';
import { BOARDS, type BoardId, type BoardInfo } from '../data/leaderboards.ts';
import { daysLasted } from '../logic/day.ts';
import { leaderboardClient } from '../net/leaderboardClient.ts';
import { loadAccount } from './account.ts';
import type { SaveData } from './save.ts';

export type Scores = Partial<Record<BoardId, number>>;

// The scores in a save. A board with no score yet is left out.
export function scoresOf(save: SaveData): Scores {
    const scores = BOARDS.map((board) => [board.id, scoreOn(board, save)] as const);

    return Object.fromEntries(scores.filter(([, score]) => score > 0));
}

function scoreOn({ id, minigame, sideGame }: BoardInfo, save: SaveData): number {
    if (id === 'money') {
        return Math.max(save.records.moneyCents, save.tips);
    }
    if (id === 'days') {
        return Math.max(save.records.days, daysLasted(save.dayMinutes));
    }
    if (id === 'mahaiwe') {
        return save.bestScores.mahaiwe ?? 0;
    }
    if (sideGame) {
        return save.sideBests[sideGame] ?? 0;
    }

    return (minigame && save.records.shiftPay[minigame]) ?? 0;
}

const WATCH_KEY = 'recordWatch';

interface RecordWatch {
    board: BoardId;
    // The score to beat. The world's part arrives from the server a moment after the shift starts; null until then.
    ownBest: number;
    worldBest: number | null;
}

// Called as a shift starts from the street. A round that PLAY AGAIN starts is still under the same watch, so the
// shopkeeper hears about a record from any round of the visit.
export function watchForRecord(scene: Scene, minigame: string, save: SaveData): void {
    const board = BOARDS.find((entry) => entry.minigame === minigame);
    if (!board) {
        return;
    }

    const watch: RecordWatch = { board: board.id, ownBest: scoresOf(save)[board.id] ?? 0, worldBest: null };
    scene.registry.set(WATCH_KEY, watch);
    void leaderboardClient().boards(loadAccount()?.token ?? null).then((result) => {
        if (result.ok) {
            watch.worldBest = result.value[board.id].top[0]?.value ?? 0;
        }
    });
}

// Called when the player is back on the street. False too when the server could not say what the record was.
export function brokeRecord(scene: Scene, save: SaveData): boolean {
    const watch = scene.registry.get(WATCH_KEY) as RecordWatch | undefined;
    scene.registry.remove(WATCH_KEY);

    return watch !== undefined && isRecord(watch, scoresOf(save)[watch.board] ?? 0);
}

export function isRecord({ ownBest, worldBest }: Pick<RecordWatch, 'ownBest' | 'worldBest'>, score: number): boolean {
    return worldBest !== null && score > Math.max(ownBest, worldBest);
}
