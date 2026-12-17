// Coco's Candy Shop tuning numbers, in one place so playtests can change them without touching the rules.
// The rules are in src/logic/candyShop.ts; the design is in docs/superpowers/specs/2026-12-13-cocos-candy-shop-design.md.
// All numbers are drafts to tune in playtesting.

export type CandyId =
    | 'gumball' | 'sunrise' | 'lollipop' | 'truffle' | 'gummy'
    | 'toffee' | 'jellybean' | 'gummycluster' | 'maple' | 'licorice';

// The 10 jars in shelf order: the top shelf left to right, then the bottom shelf. Jars never move, so players
// learn where each candy lives. The three gummies never sit side by side or one above another.
export const CANDIES: readonly { id: CandyId; name: string }[] = [
    { id: 'gumball', name: 'Blueberry gumball' },
    { id: 'sunrise', name: 'Sunrise gummies' },
    { id: 'lollipop', name: 'Swirl lollipop' },
    { id: 'truffle', name: 'Cocoa truffle' },
    { id: 'gummy', name: 'Gummy bear' },
    { id: 'toffee', name: 'Butter toffee' },
    { id: 'jellybean', name: 'Grape jelly bean' },
    { id: 'gummycluster', name: 'Gummy cluster' },
    { id: 'maple', name: 'Maple leaf' },
    { id: 'licorice', name: 'Cherry licorice' }
];

export interface CandyLevel {
    // How many candies an order at this level asks for.
    candies: number;
    // How long the order bubble stays up, including its fade.
    showMs: number;
    // Whether an order may ask for the same candy more than once.
    doubles: boolean;
}

export const CANDY_SHOP = {
    jarsPerShelf: 5,
    // Levels 1-7, in order. The player tops out at level 6; level 7 is for NY visitors only.
    levels: [
        { candies: 3, showMs: 4000, doubles: false },
        { candies: 4, showMs: 3500, doubles: false },
        { candies: 5, showMs: 3000, doubles: true },
        { candies: 6, showMs: 2600, doubles: true },
        { candies: 7, showMs: 2200, doubles: true },
        { candies: 8, showMs: 1800, doubles: true },
        { candies: 10, showMs: 1600, doubles: true }
    ] as readonly CandyLevel[],
    topPlayerLevel: 6,
    // With doubles, an order holds at most this many of one candy.
    maxOfOneCandy: 3,

    // There are no days yet, so every shift is a Monday shift. When the day loop arrives (PLAN.md Phase 13),
    // Friday to Sunday shifts have 10 customers and 1 in 3 is an NY visitor.
    shiftCustomers: 8,
    nyVisitorChance: 1 / 10,

    // A customer who takes the bag pays basePayCents x the level of their order x the tip.
    basePayCents: 300,
    perfectTip: 1.5,
    // A bag with at least this share right is accepted; under it the customer leaves upset and pays nothing.
    okFraction: 0.5,

    perfectsToLevelUp: 5,
    upsetsInARowToLevelDown: 2,

    // The round's timings.
    walkInMs: 900,
    fadeMs: 400,
    // A thrown candy's flight into the bag.
    throwMs: 350,
    // The pause after the last candy lands, before the bag goes to the customer.
    handOverDelayMs: 150,
    resultMs: 2500
} as const;
