// Side games: minigames that are not at one of the stops. The save keeps each one's
// best score. What they pay is in src/data/extrasPay.ts.
// `scene` is the Phaser scene key of the minigame. A finished round scoring `greatScore` or more gets the
// script's "great" ending (src/data/dialogue.ts).

export const SIDE_GAMES = {
    hedgeTrim: { name: 'Trim the GB', scene: 'HedgeTrim', greatScore: 1000 },
    // The score of a round where the water stayed just low enough (PIPE_BURST.lowWaterPx in src/data/pipeBurst.ts).
    pipeBurst: { name: 'Burst Pipe', scene: 'PipeBurst', greatScore: 581 },
    // The score of a full load in just under 30 seconds (packScore in src/logic/packTruck.ts).
    packTruck: { name: 'Pack the Truck', scene: 'PackTruck', greatScore: 855 }
} as const;

export type SideGameId = keyof typeof SIDE_GAMES;

export const SIDE_GAME_IDS = Object.keys(SIDE_GAMES) as SideGameId[];

export function isSideGameId(value: unknown): value is SideGameId {
    return SIDE_GAME_IDS.includes(value as SideGameId);
}
