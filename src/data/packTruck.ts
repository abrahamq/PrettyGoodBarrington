// The numbers behind Pack the Truck, the junk guy's side game: the shape of each piece of junk, the levels, and where
// things stand on the screen. Positions are in game pixels and times are in ms. The rules are in src/logic/packTruck.ts.

// The squares each piece takes up, as [row, col] from its top left, the way it is painted in
// public/assets/sprites/junk-<kind>.png. One square is PACK.cell pixels.
export const JUNK = {
    couch: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]],
    chair: [[0, 0], [1, 0], [1, 1]],
    dresser: [[0, 0], [0, 1], [1, 0], [1, 1]],
    gnome: [[0, 0], [1, 0]],
    clock: [[0, 0], [1, 0], [2, 0]],
    ladder: [[0, 0], [1, 0], [2, 0], [3, 0]],
    lamp: [[0, 0], [0, 1], [0, 2], [1, 1]],
    dolls: [[0, 0], [1, 0], [1, 1], [2, 1]],
    vacuum: [[0, 0], [1, 0], [2, 0], [2, 1]],
    table: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2]],
    stove: [[0, 1], [1, 1], [2, 0], [2, 1]],
    sphere: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]],
    cone: [[0, 0]]
} as const;

export type JunkKind = keyof typeof JUNK;

export const JUNK_KINDS = Object.keys(JUNK) as JunkKind[];

export interface PackLevel {
    // The bed of the truck, in squares.
    cols: number;
    rows: number;
    // Squares left over in the top row when everything is packed.
    spare: number;
    timeMs: number;
    // Always in the load.
    always: readonly JunkKind[];
    // The rest of the junk that can be in the load.
    kinds: readonly JunkKind[];
}

const EASY: readonly JunkKind[] = ['couch', 'chair', 'dresser', 'gnome', 'clock', 'ladder', 'cone'];

// A win moves the player up a level for the next visit; a loss repeats the level. The last one is the top.
export const PACK_LEVELS: readonly PackLevel[] = [
    { cols: 6, rows: 4, spare: 3, timeMs: 75_000, always: ['dolls'], kinds: EASY },
    { cols: 7, rows: 4, spare: 2, timeMs: 80_000, always: ['dolls'], kinds: [...EASY, 'lamp', 'vacuum'] },
    { cols: 8, rows: 5, spare: 3, timeMs: 90_000, always: ['dolls'], kinds: [...EASY, 'lamp', 'vacuum', 'table'] },
    { cols: 9, rows: 5, spare: 1, timeMs: 105_000, always: ['dolls', 'sphere'], kinds: [...EASY, 'lamp', 'vacuum', 'table', 'stove'] }
];

export const PACK = {
    cell: 18,
    // Pieces that wait on the sidewalk at one time.
    slots: 3,
    // Two cones at most, and one of anything else.
    mostCones: 2,
    // How many rows a piece may stick out above the rail while the truck stands still.
    highestOver: 4,
    // A full load in less than this pays the most, and in less than `quickMs` the second most (src/data/extrasPay.ts).
    fastMs: 30_000,
    quickMs: 60_000
} as const;

export const PACK_STREET = {
    // The bed's right wall and floor.
    bedRight: 401,
    floorY: 212,
    // The bottom of the sidewalk, where the junk stands, and the middle of each waiting spot.
    walkY: 214,
    slotX: [52, 124, 196],
    // Where the painted truck goes.
    truckX: 225,
    truckY: 100
} as const;
