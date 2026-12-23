// Steam noodle bar tuning numbers, in one place so playtests can change them without touching the rules.
// The rules are in src/logic/noodleShop.ts. The playable prototype these numbers come from is
// docs/mocks/SteamNoodles.html.
// Times are in ms, distances in game pixels, speeds in pixels per second. All numbers are drafts to tune.

export type MeatId = 'pork' | 'beef' | 'shrimp';
export type ToppingId = 'egg' | 'nori' | 'corn' | 'scallion' | 'chili';
export type IngredientId = MeatId | ToppingId;

export const MEATS: readonly MeatId[] = ['pork', 'beef', 'shrimp'];
export const TOPPINGS: readonly ToppingId[] = ['egg', 'nori', 'corn', 'scallion', 'chili'];

// The row of 8 ingredients over the bowl, left to right: the meats, then the toppings.
export const INGREDIENTS: readonly IngredientId[] = [...MEATS, ...TOPPINGS];

// Names as the ticket prints them.
export const INGREDIENT_NAMES: Record<IngredientId, string> = {
    pork: 'PORK',
    beef: 'GROUND BEEF',
    shrimp: 'SHRIMP',
    egg: 'EGG',
    nori: 'NORI',
    corn: 'SWEET CORN',
    scallion: 'SCALLIONS',
    chili: 'CHILI OIL'
};

export const NOODLE_SHOP = {
    // A shift is a fixed 2 minutes, like Scoop Stack.
    shiftMs: 120_000,

    // Customers. Every customer gets the same patience; weekday and weekend differ only in how many
    // New Yorkers come in. There are no days yet, so the scene always plays a weekday.
    patienceMs: 56_000,
    nyVisitorChance: { weekday: 1 / 10, weekend: 1 / 3 },
    firstTicketMs: 400,
    nextTicketMs: 1000,
    // How long a ticket takes to leave the rail.
    servedLeaveMs: 600,
    goneLeaveMs: 950,

    // Difficulty lives only in the pull timing and in how fast and jumpy the bowl is.
    // 3 perfect bowls (all three items right, and not a messy pour) move the level up, to a top of 6.
    perfectsToLevelUp: 3,
    // A shift with at least this many perfect bowls is a good shift, which counts toward opening the next shop.
    perfectsForGoodShift: 3,
    topLevel: 6,

    pull: {
        // One full stretch-and-fold at the start. Each good pull speeds the rhythm up; so does each level.
        periodMs: 1500,
        periodPerPull: 0.92,
        periodPerLevel: 0.94,
        // A tap is good when the stretch (0 = hands together, 1 = widest) is at least this much.
        // A lower threshold is a wider window.
        threshold: 0.72,
        thresholdPerPull: 0.012,
        thresholdPerLevel: 0.025,
        maxThreshold: 0.95,
        snapMs: 700,
        // 128 strands is silky. There's no Done button: reaching it moves on to the pour by itself.
        silkyStrands: 128,
        autoPourMs: 500
    },

    // Strand counts at or above each step, from the top. Below 2 there is no name yet.
    grades: [
        { strands: 128, name: 'SILKY' },
        { strands: 64, name: 'FINE' },
        { strands: 16, name: 'MEDIUM' },
        { strands: 2, name: 'THICK' }
    ],

    bowl: {
        restX: 240,
        // Where the bowl slides in from, off the right edge, when the noodles drop.
        enterX: 560,
        enterMs: 450,
        dropMs: 1000,
        // Half the bowl's width at its rim.
        rimHalfWidth: 56,
        rimY: 168,
        // The counter top the bowl sits on; a missed topping lands here.
        counterY: 214
    },

    pour: {
        // The jug rides a rail across the top. Holding pushes it right; letting go lets it drift left.
        // It starts in the middle, over the bowl, and drifts slowly at first so the player sees it move.
        jugMinX: 64,
        jugMaxX: 416,
        pushAccel: 380,
        driftAccel: 440,
        maxPushSpeed: 180,
        maxDriftSpeed: 200,
        driftEaseStart: 0.3,
        driftEaseMs: 1000,
        bounce: 0.25,
        // On-target pouring time that fills the bowl.
        fillMs: 5000,
        // The stream must land this far inside the rim. Level 1 is a little more forgiving.
        rimInset: 12,
        rimInsetLevel1: 6,
        // Share of pouring time on target: at least `clean` is a clean pour, under `messy` a messy one.
        clean: 0.85,
        messy: 0.4,
        // The bowl wanders the counter while you pour.
        laneMinX: 92,
        laneMaxX: 388,
        wanderSpeed: 42,
        retargetMinMs: 500,
        retargetMaxMs: 1400
    },

    toppings: {
        // While toppings drop, the bowl sweeps steadily end to end under the row, so every slot is reachable.
        sweepMinX: 64,
        sweepMaxX: 416,
        sweepSpeed: 110,
        // The row of 8 slots across the top.
        slotX: 42,
        slotStep: 50,
        slotY: 96,
        slotWidth: 44,
        slotHeight: 38,
        // Icons are 16x16 drawn at 2x.
        iconSize: 32,
        gravity: 420,
        // A falling item lands if its middle is this far inside the rim.
        landInset: 10,
        // The bowl serves itself this long after its third item lands.
        serveDelayMs: 450
    },

    // How much faster and jumpier the bowl gets per level above 1, and for a New Yorker.
    bowlSpeedPerLevel: { pour: 0.1, toppings: 0.08 },
    retargetPerLevel: 0.1,
    nyBowlSpeed: { pour: 1.3, toppings: 1.25 },

    // Pay in cents. Every served bowl pays the base. A perfect bowl adds a tip; a clean pour adds to it,
    // a messy pour halves it, and a New Yorker doubles it.
    baseCents: 150,
    perfectTipCents: 50,
    cleanPourTipCents: 50,
    messyTipFactor: 0.5,
    nyTipFactor: 2
} as const;
