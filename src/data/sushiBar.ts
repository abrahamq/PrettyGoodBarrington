// The numbers and recipes for Bizen's sushi bar (rules in src/logic/sushiBar.ts, art in src/art/sushiBar.ts).
// To add a recipe, add it to RECIPES with the level it opens at.

// In the order of the trays, left to right.
export const FILLINGS = ['cucumber', 'avocado', 'crab', 'tuna', 'salmon', 'spicyMayo', 'roe'] as const;
export type FillingId = (typeof FILLINGS)[number];

export const RECIPES = [
    { id: 'california', name: 'CALIFORNIA', level: 1, fillings: ['cucumber', 'avocado', 'crab'] },
    { id: 'spicyTuna', name: 'SPICY TUNA', level: 1, fillings: ['cucumber', 'tuna', 'spicyMayo'] },
    { id: 'daddyDragon', name: 'DADDY DRAGON', level: 1, fillings: ['avocado', 'salmon', 'tuna'] },
    { id: 'yoYoMaMa', name: 'YO-YO-MA-MA', level: 3, fillings: ['avocado', 'tuna', 'roe'] },
    { id: 'godzilla', name: 'GODZILLA', level: 4, fillings: ['crab', 'salmon', 'tuna', 'roe'] },
    { id: 'alaskan', name: 'ALASKAN', level: 5, fillings: ['avocado', 'salmon', 'spicyMayo', 'roe'] }
] as const satisfies readonly { id: string; name: string; level: number; fillings: readonly FillingId[] }[];

export type Recipe = (typeof RECIPES)[number];

export const SUSHI_BAR = {
    // A shift is a fixed 2 minutes. The roll on the mat when time runs out can still be finished.
    shiftMs: 120_000,

    // The player's levels. `slices` is what the tickets ask for, `patienceMs` how long a customer waits (null:
    // forever), and `news` shows when the level is reached.
    levels: [
        { slices: [4], patienceMs: { regular: null, newYorker: 10_000 }, news: [] },
        { slices: [4, 6, 8], patienceMs: { regular: null, newYorker: 10_000 }, news: ['ORDERS COME IN 4, 6 OR 8 SLICES'] },
        { slices: [4, 6, 8], patienceMs: { regular: null, newYorker: 10_000 }, news: ['NEW RECIPE: YO-YO-MA-MA'] },
        { slices: [4, 6, 8], patienceMs: { regular: 15_000, newYorker: 10_000 }, news: ['NEW RECIPE: GODZILLA', 'EVERYONE IS IN A HURRY NOW'] },
        // The top level also brings more New Yorkers on the weekend (src/data/newYorkers.ts).
        { slices: [4, 6, 8], patienceMs: { regular: 15_000, newYorker: 10_000 }, news: ['NEW RECIPE: ALASKAN', 'MORE NEW YORKERS ON WEEKENDS'] }
    ],
    // Perfect rolls to reach the next level. They need not be in a row.
    perfectsToLevelUp: 6,
    // How often an order is for the newest recipe, on top of its turn among the others.
    newRecipeChance: 0.35,

    // The ticket flashes this long once the patience is gone, and the roll can still be served.
    walkOutFlashMs: 5000,
    flashes: 10,

    minFillings: 2,
    maxFillings: 4,

    // Rolling. Speeds are in mats per second: at 1, the mat goes all the way up in one second.
    // A flick can finish in a few frames, too short to measure, so a whole roll under `shortestMs` is too fast as well.
    roll: { shortestMs: 300, tooFast: 2.2, tooFastMs: 80, tooSlow: 0.12, tooSlowMs: 800, smoothingMs: 60 },
    // A slice this much wider or narrower than an even one makes the roll uneven.
    unevenShare: 0.35,
    // Cuts this close to an end or to another cut (as a share of the roll) don't count.
    cutGap: 0.02,

    badRollMs: 1800,
    plateMs: 1600,
    walkedOutMs: 1200,
    levelUpMs: 3000,

    // Pay in cents. Every size pays the same. A wrong filling means no tip; two mean no pay. New Yorkers tip double.
    // A 2-minute shift came to about $60 at twice these amounts, in Meghan's first playtest.
    rollCents: 125,
    tipCents: { perfect: 50, sloppy: 25 },
    newYorkerTipFactor: 2
} as const;
