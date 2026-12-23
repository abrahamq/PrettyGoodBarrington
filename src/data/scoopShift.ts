// Scoop Stack shift tuning numbers (SoCo Creamery), in one place so playtests can change them without touching
// the rules. The shift rules are in src/logic/scoopShift.ts; one cone's physics is in src/logic/scoopStack.ts.
// Modeled on Coco's Candy Shop (src/data/candyShop.ts). All numbers are drafts to tune in playtesting.

import type { Flavor } from '../logic/scoopStack.ts';

export interface ScoopLevel {
    // How many scoops an order at this level asks for.
    scoops: number;
}

export const SCOOP_SHIFT = {
    // Levels 1-6, in order. The player tops out at level 5; level 6 is for NY visitors only.
    // Each level adds a scoop, so bigger orders pay more because they have more scoops.
    levels: [
        { scoops: 3 },
        { scoops: 4 },
        { scoops: 5 },
        { scoops: 6 },
        { scoops: 7 },
        { scoops: 8 }
    ] as readonly ScoopLevel[],
    topPlayerLevel: 5,

    // New flavors join the board, and customers' orders, at these levels; the other four are always on.
    flavorUnlocks: { cookieDough: 3, birthdayCake: 4, oreo: 5 } as Partial<Record<Flavor, number>>,

    // A finished cone pays this much per scoop, plus a bonus for each neat landing (one within
    // SCOOP_STACK.neatTolerance of the scoop below). NY visitors pay a bigger neat bonus.
    centsPerScoop: 50,
    neatBonusCents: 10,
    nyNeatBonusCents: 25,

    // A shift lasts this long; customers keep coming until the clock runs out.
    shiftMs: 120_000,
    // As at Coco's: there are no days yet, so every shift is a Monday shift. When the day loop arrives
    // (PLAN.md Phase 13), 1 in 3 customers on Friday to Sunday is an NY visitor.
    nyVisitorChance: 1 / 10,

    // How long a customer waits per scoop ordered, shown as a strip whose marks tick away: teal for locals,
    // taxi tape for an NY visitor, who also orders one level up. Running out loses the cone.
    patienceMsPerScoop: 5000,
    nyPatienceMsPerScoop: 4000,
    taxiMarks: 10,

    goodConesToLevelUp: 3,
    ruinedInARowToLevelDown: 2,

    // A shift with at least this many finished cones is a good shift: the scooper says so afterward.
    goodConesToPass: 6,

    // How long each cone's result shows before the next customer.
    resultMs: 1600
} as const;
