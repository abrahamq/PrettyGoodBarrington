// The numbers behind Burst Pipe, the handyman's side game: where the joints are, how fast they leak, and the levels.
// Positions are in game pixels and times are in ms. The rules are in src/logic/pipeBurst.ts.

export interface PipeLevel {
    // The gap between new leaks shrinks to this by the end of the round.
    lastGapMs: number;
    // A small leak left this long turns into a big one.
    burstAfterMs: number;
    // How fast a big leak raises the water, in pixels per second.
    bigRise: number;
    // The most leaks open at one time, by the end of the round.
    mostLeaks: number;
}

// A win moves the player up a level for the handyman's next visit; a loss repeats the level. The last one is the top.
export const PIPE_LEVELS: readonly PipeLevel[] = [
    { lastGapMs: 778, burstAfterMs: 1885, bigRise: 1.51, mostLeaks: 4 },
    { lastGapMs: 725, burstAfterMs: 1753, bigRise: 1.705, mostLeaks: 4 },
    { lastGapMs: 674, burstAfterMs: 1672, bigRise: 1.885, mostLeaks: 4 },
    { lastGapMs: 622, burstAfterMs: 1610, bigRise: 2.05, mostLeaks: 5 }
];

export const PIPE_BURST = {
    roundMs: 45_000,
    // The first leak comes after `startGapMs`; the gaps then shrink from `firstGapMs` to the level's `lastGapMs`.
    startGapMs: 700,
    firstGapMs: 1150,
    // Each gap is up to this share shorter or longer.
    gapSpread: 0.2,
    fewestLeaks: 2,
    // A joint rattles for this long before it leaks. It can already be fixed.
    rattleMs: 400,
    // From here on, some leaks start out big.
    bigFromMs: 18_000,
    bigOdds: 0.12,
    // No new leak in the last moment.
    quietEndMs: 1000,
    bigTaps: 3,
    // Pixels per second: a small leak raises the water, and it drains when nothing leaks.
    smallRise: 1,
    drain: 1.2,
    // How far the water can rise from the floor before it reaches the fuse box.
    floodPx: 62,
    // A win with the water never above this pays the most.
    lowWaterPx: 26,
    // How far from a joint a tap still counts, and the extra reach of a leaking one.
    reachPx: 30,
    leakReachPx: 6
} as const;

export const PIPE_ROOM = {
    floorY: 252,
    ceiling: 5,
    cols: [118, 196, 274, 352, 430],
    rows: [62, 104, 146],
    // The upright pipe on the left that feeds the three rows.
    mainX: 78
} as const;
