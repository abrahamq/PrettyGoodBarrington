// Scoop Stack shift tuning numbers (SoCo Creamery), in one place so playtests can change them without touching
// the rules. The shift rules are in src/logic/scoopShift.ts; one cone's physics is in src/logic/scoopStack.ts.
// Modeled on Coco's Candy Shop (src/data/candyShop.ts). All numbers are drafts to tune in playtesting.

export interface ScoopLevel {
    // How many scoops an order at this level asks for.
    scoops: number;
    // What each scoop of a finished cone pays, in cents. A cone pays scoops x this.
    centsPerScoop: number;
}

export const SCOOP_SHIFT = {
    // Levels 1-6, in order. The player tops out at level 5; level 6 is for NY visitors only.
    // Each level adds a scoop and 10 cents a scoop, so a cone pays a little more per scoop as well as more in all:
    // level 1 $1.50, 2 $2.40, 3 $3.50, 4 $4.80, 5 $6.30, and an NY visitor at level 5 orders 8 scoops for $8.00.
    levels: [
        { scoops: 3, centsPerScoop: 50 },
        { scoops: 4, centsPerScoop: 60 },
        { scoops: 5, centsPerScoop: 70 },
        { scoops: 6, centsPerScoop: 80 },
        { scoops: 7, centsPerScoop: 90 },
        { scoops: 8, centsPerScoop: 100 }
    ] as readonly ScoopLevel[],
    topPlayerLevel: 5,

    // As at Coco's: there are no days yet, so every shift is a Monday shift. When the day loop arrives
    // (PLAN.md Phase 13), Friday to Sunday shifts have 10 customers and 1 in 3 is an NY visitor.
    shiftCustomers: 8,
    nyVisitorChance: 1 / 10,

    // Locals wait as long as it takes. An NY visitor orders one level up and waits this long per scoop ordered,
    // shown as a taxi-tape strip whose black marks tick away.
    nyPatienceMsPerScoop: 3000,
    taxiMarks: 10,

    goodConesToLevelUp: 3,
    ruinedInARowToLevelDown: 2,

    // A shift with at least this many finished cones stamps the passport.
    goodConesToStamp: 4,

    // How long each cone's result shows before the next customer.
    resultMs: 1600
} as const;
