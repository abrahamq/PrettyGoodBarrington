// The leaderboards, in the order that the arrows go through them: money, each game, then the longest game. The server
// keeps the same ids, with a limit for each (worker/src/boards.ts).
import type { MinigameKey } from './shiftTimes.ts';
import type { SideGameId } from './sideGames.ts';

// 'dollars' is a number of cents, shown as money.
export type BoardUnit = 'dollars' | 'points' | 'days';

// How many places each board shows.
export const TOP_PLACES = 5;

const SHOP_BOARDS = [
    { id: 'soco', title: 'SOCO', minigame: 'ScoopStack' },
    { id: 'cocos', title: "COCO'S", minigame: 'CandyShop' },
    { id: 'steam', title: 'STEAM', minigame: 'NoodleShop' },
    { id: 'baba', title: "BABA LOUIE'S", minigame: 'DoggonePizza' },
    { id: 'gbeats', title: 'GB EATS', minigame: 'BreakfastRush' },
    { id: 'bizen', title: 'BIZEN', minigame: 'SushiBar' }
] as const;

// These pay $10 at most, so everyone would tie for first in dollars. They go by their own scores.
const POINT_BOARDS = [
    { id: 'mahaiwe', title: 'MAHAIWE', minigame: 'CurtainCall' },
    { id: 'bush', title: 'GB BUSH', minigame: 'HedgeTrim', sideGame: 'hedgeTrim' },
    { id: 'pipe', title: 'BURST PIPE', minigame: 'PipeBurst', sideGame: 'pipeBurst' },
    { id: 'truck', title: 'JUNK TRUCK', minigame: 'PackTruck', sideGame: 'packTruck' }
] as const;

export type BoardId = 'money' | (typeof SHOP_BOARDS)[number]['id'] | (typeof POINT_BOARDS)[number]['id'] | 'days';

export interface BoardInfo {
    id: BoardId;
    title: string;
    unit: BoardUnit;
    // The minigame that it is about.
    minigame?: MinigameKey;
    // Set for a side job, whose best score is in the save's `sideBests`.
    sideGame?: SideGameId;
}

export const BOARDS: readonly BoardInfo[] = [
    { id: 'money', title: 'MOST MONEY', unit: 'dollars' },
    ...SHOP_BOARDS.map((board) => ({ ...board, unit: 'dollars' as const })),
    ...POINT_BOARDS.map((board) => ({ ...board, unit: 'points' as const })),
    { id: 'days', title: 'LONGEST GAME', unit: 'days' }
];
