// Coco's Candy Shop rules. No Phaser here: each function takes a state and returns a new one, and the scene
// only draws the state and passes on taps. The numbers are in src/data/candyShop.ts.
//
// A shift lasts 1 minute. Each customer walks in, shows an order of candies in a bubble, and the bubble fades
// (a tap on a jar hides it early).
// The player fills a bag from memory: each tap on a jar throws one candy in, every tap is final, and the bag
// holds no more than the order. When it's full it goes to the customer by itself, and the bag is scored:
// under half right, the customer leaves upset and pays nothing; half or more, they take it; all right is a
// perfect bag with a bigger tip. Then the next customer walks in. When the shift clock reaches zero the shift
// ends at once: a bag that is not full yet pays nothing, and a full one is still scored.
//
// The player's level (1-6) sets how big orders are. 5 perfect bags move it up; 2 upset
// customers in a row move it down. An NY visitor orders one level above the player.
// Money is counted in cents. The scene adds a finished shift's pay to the player's money (bankPay in session.ts).
import { CANDIES, CANDY_SHOP, type CandyId, type CandyLevel } from '../data/candyShop.ts';
import { newYorkerChance, type DayKind } from '../data/newYorkers.ts';
import { random, randomIndex, shuffle } from './random.ts';

export type Outcome = 'upset' | 'ok' | 'perfect';
export type Phase = 'walkIn' | 'order' | 'fill' | 'result' | 'done';
export type LevelChange = 'up' | 'down' | null;

export interface Customer {
    // The level of this customer's order: the player's level, or one higher for an NY visitor.
    level: number;
    nyVisitor: boolean;
    // Matching candies sit side by side.
    order: CandyId[];
}

export interface BagCandy {
    candy: CandyId;
    // Which jar it came from (0-9, shelf order), so the scene can draw the throw from there.
    jar: number;
    // When it was thrown, on the shift's clock (elapsedMs).
    thrownAtMs: number;
}

// The player's level and the two counts that move it.
export interface LevelProgress {
    level: number;
    // Perfect bags at this level; they need not be in a row.
    perfects: number;
    upsetsInARow: number;
}

export interface BagResult {
    outcome: Outcome;
    fraction: number;
    payCents: number;
    wanted: CandyId[];
    got: CandyId[];
    levelChange: LevelChange;
}

export interface CandyShopState {
    day: DayKind;
    phase: Phase;
    // Time spent in the current phase.
    phaseMs: number;
    elapsedMs: number;
    seed: number;
    customer: Customer;
    bag: BagCandy[];
    progress: LevelProgress;
    // Customers whose bag has been scored this shift.
    served: number;
    payCents: number;
    counts: Record<Outcome, number>;
    // The bag just handed over, shown during the result phase.
    lastResult: BagResult | null;
}

export function levelInfo(level: number): CandyLevel {
    return CANDY_SHOP.levels[level - 1];
}

// Clamps a saved or chosen level to the player's range, 1 to 6.
export function playerLevel(level: number): number {
    return Math.min(CANDY_SHOP.topPlayerLevel, Math.max(1, Math.round(level)));
}

// An order for a customer at `level`. Below level 3 every candy is different. With doubles, a candy may
// appear up to 3 times. Matching candies are grouped side by side, as the bubble shows them.
export function makeOrder(level: number, seed: number): [CandyId[], number] {
    const { candies, doubles } = levelInfo(level);
    const kinds = CANDIES.map((candy) => candy.id);

    if (!doubles) {
        const [shuffled, next] = shuffle(kinds, seed);
        return [shuffled.slice(0, candies), next];
    }

    const counts = new Map<CandyId, number>();
    let next = seed;
    let left = candies;

    while (left > 0) {
        let index: number;
        [index, next] = randomIndex(next, kinds.length);
        const kind = kinds[index];
        const count = counts.get(kind) ?? 0;

        if (count < CANDY_SHOP.maxOfOneCandy) {
            counts.set(kind, count + 1);
            left--;
        }
    }

    let groups: CandyId[];
    [groups, next] = shuffle([...counts.keys()], next);

    return [groups.flatMap((kind) => new Array<CandyId>(counts.get(kind) ?? 0).fill(kind)), next];
}

// The next customer: an NY visitor by the odds of the day and level, ordering one level above the player.
export function newCustomer(progress: LevelProgress, seed: number, day: DayKind = 'weekday'): [Customer, number] {
    const [roll, afterRoll] = random(seed);
    const nyVisitor = roll < newYorkerChance(day, progress.level === CANDY_SHOP.topPlayerLevel);
    const level = nyVisitor ? progress.level + 1 : progress.level;
    const [order, next] = makeOrder(level, afterRoll);

    return [{ level, nyVisitor, order }, next];
}

// The share of the order that is in the bag. For each candy, count the smaller of how many are in the bag
// and how many were ordered; add those up and divide by the size of the order. Order doesn't matter.
export function scoreBag(got: readonly CandyId[], wanted: readonly CandyId[]): number {
    const left = new Map<CandyId, number>();
    for (const kind of wanted) {
        left.set(kind, (left.get(kind) ?? 0) + 1);
    }

    let matched = 0;
    for (const kind of got) {
        const count = left.get(kind) ?? 0;
        if (count > 0) {
            left.set(kind, count - 1);
            matched++;
        }
    }

    return matched / wanted.length;
}

export function outcomeFor(fraction: number): Outcome {
    if (fraction >= 1) {
        return 'perfect';
    }
    return fraction >= CANDY_SHOP.okFraction ? 'ok' : 'upset';
}

// What a customer pays for their bag, in cents: $0.50 x the level of their order, x1.5 for a perfect bag.
export function payFor(customerLevel: number, outcome: Outcome): number {
    if (outcome === 'upset') {
        return 0;
    }
    const tip = outcome === 'perfect' ? CANDY_SHOP.perfectTip : 1;
    return Math.round(CANDY_SHOP.basePayCents * customerLevel * tip);
}

// The level after one bag. 5 perfect bags (not necessarily in a row) move the player up; 2 upset customers
// in a row move them down, and an accepted bag breaks the row. Both counts reset when the level changes.
// The level stays between 1 and 6, and the counts still reset at either end.
export function levelAfter(progress: LevelProgress, outcome: Outcome): { progress: LevelProgress; change: LevelChange } {
    const perfects = progress.perfects + (outcome === 'perfect' ? 1 : 0);
    const upsetsInARow = outcome === 'upset' ? progress.upsetsInARow + 1 : 0;

    if (perfects >= CANDY_SHOP.perfectsToLevelUp) {
        const level = Math.min(CANDY_SHOP.topPlayerLevel, progress.level + 1);
        return { progress: { level, perfects: 0, upsetsInARow: 0 }, change: level > progress.level ? 'up' : null };
    }
    if (upsetsInARow >= CANDY_SHOP.upsetsInARowToLevelDown) {
        const level = Math.max(1, progress.level - 1);
        return { progress: { level, perfects: 0, upsetsInARow: 0 }, change: level < progress.level ? 'down' : null };
    }

    return { progress: { level: progress.level, perfects, upsetsInARow }, change: null };
}

// Clamps a saved count of perfect bags toward the next level, 0 to 4.
export function savedPerfects(perfects: number): number {
    return Math.min(CANDY_SHOP.perfectsToLevelUp - 1, Math.max(0, Math.round(perfects)));
}

// A new shift. `level` is the player's saved level, and `perfects` their perfect bags so far toward the next one,
// so leveling up can span shifts. Upset customers in a row start over each shift.
export function newCandyShop(level: number, seed: number, perfects = 0, day: DayKind = 'weekday'): CandyShopState {
    const progress: LevelProgress = { level: playerLevel(level), perfects: savedPerfects(perfects), upsetsInARow: 0 };
    const [customer, next] = newCustomer(progress, seed, day);

    return {
        day,
        phase: 'walkIn',
        phaseMs: 0,
        elapsedMs: 0,
        seed: next,
        customer,
        bag: [],
        progress,
        served: 0,
        payCents: 0,
        counts: { upset: 0, ok: 0, perfect: 0 },
        lastResult: null
    };
}

export function isBagFull(state: CandyShopState): boolean {
    return state.bag.length >= state.customer.order.length;
}

// Throws one candy from jar `jar` (0-9, shelf order) into the bag, never past the size of the order. Every tap
// is final. A tap while the order bubble shows hides it and counts as the first candy.
export function tapJar(state: CandyShopState, jar: number): CandyShopState {
    const filling: CandyShopState = state.phase === 'order' ? { ...state, phase: 'fill', phaseMs: 0 } : state;
    if (filling.phase !== 'fill' || isBagFull(filling) || jar < 0 || jar >= CANDIES.length) {
        return state;
    }

    const candy: BagCandy = { candy: CANDIES[jar].id, jar, thrownAtMs: filling.elapsedMs };
    return { ...filling, bag: [...filling.bag, candy] };
}

// Moves the shift on by `deltaMs`. Each phase runs on a timer except filling the bag, which waits for the
// player; once the bag is full and the last candy has landed, the bag is handed over and scored.
export function updateCandyShop(state: CandyShopState, deltaMs: number): CandyShopState {
    if (state.phase === 'done') {
        return state;
    }

    let next: CandyShopState = { ...state, elapsedMs: state.elapsedMs + deltaMs, phaseMs: state.phaseMs + deltaMs };

    // A long frame can finish more than one phase.
    for (let moved = advance(next); moved !== null; moved = advance(next)) {
        next = moved;
    }

    return next;
}

// The next phase, if the current one is over, with the extra time carried into it; otherwise null.
function advance(state: CandyShopState): CandyShopState | null {
    if (cutOff(state)) {
        return { ...state, phase: 'done', phaseMs: 0, bag: [] };
    }

    switch (state.phase) {
        case 'walkIn':
            return over(state, CANDY_SHOP.walkInMs, 'order');
        case 'order':
            return over(state, levelInfo(state.customer.level).showMs, 'fill');
        case 'fill':
            return handOver(state);
        case 'result':
            if (state.phaseMs < CANDY_SHOP.resultMs) {
                return null;
            }
            return nextCustomer(state, state.phaseMs - CANDY_SHOP.resultMs);
        case 'done':
            return null;
    }
}

// Time is up and the customer has no full bag on its way to them.
function cutOff(state: CandyShopState): boolean {
    const waiting = state.phase === 'walkIn' || state.phase === 'order' || (state.phase === 'fill' && !isBagFull(state));
    return waiting && timeLeftMs(state) <= 0;
}

function over(state: CandyShopState, lengthMs: number, then: Phase): CandyShopState | null {
    return state.phaseMs < lengthMs ? null : { ...state, phase: then, phaseMs: state.phaseMs - lengthMs };
}

function handOver(state: CandyShopState): CandyShopState | null {
    const last = state.bag.at(-1);
    if (!isBagFull(state) || !last) {
        return null;
    }

    const handOverAt = last.thrownAtMs + CANDY_SHOP.throwMs + CANDY_SHOP.handOverDelayMs;
    if (state.elapsedMs < handOverAt) {
        return null;
    }

    const got = state.bag.map((item) => item.candy);
    const wanted = state.customer.order;
    const fraction = scoreBag(got, wanted);
    const outcome = outcomeFor(fraction);
    const payCents = payFor(state.customer.level, outcome);
    const { progress, change } = levelAfter(state.progress, outcome);

    return {
        ...state,
        phase: 'result',
        phaseMs: state.elapsedMs - handOverAt,
        progress,
        served: state.served + 1,
        payCents: state.payCents + payCents,
        counts: { ...state.counts, [outcome]: state.counts[outcome] + 1 },
        lastResult: { outcome, fraction, payCents, wanted, got, levelChange: change }
    };
}

// Time left in the shift, in ms (0 once it's up).
export function timeLeftMs(state: CandyShopState): number {
    return Math.max(0, CANDY_SHOP.shiftMs - state.elapsedMs);
}

// After a result, the next customer walks in, or the shift ends if its minute is up.
function nextCustomer(state: CandyShopState, carryMs: number): CandyShopState {
    if (timeLeftMs(state) <= 0) {
        return { ...state, phase: 'done', phaseMs: carryMs };
    }

    const [customer, seed] = newCustomer(state.progress, state.seed, state.day);
    return { ...state, phase: 'walkIn', phaseMs: carryMs, seed, customer, bag: [] };
}

// How visible the order bubble is: fully shown, then fading out over the last 0.4 s of the pop-up time.
export function bubbleOpacity(state: CandyShopState): number {
    if (state.phase !== 'order') {
        return 0;
    }
    const leftMs = levelInfo(state.customer.level).showMs - state.phaseMs;
    return Math.max(0, Math.min(1, leftMs / CANDY_SHOP.fadeMs));
}

export type CursorMove = 'left' | 'right' | 'up' | 'down';

// The keyboard cursor over the jars: 2 shelves of 5, in shelf order. It stops at the edges instead of wrapping.
export function moveCursor(jar: number, move: CursorMove): number {
    const perShelf = CANDY_SHOP.jarsPerShelf;
    const shelf = Math.floor(jar / perShelf);
    const column = jar % perShelf;

    switch (move) {
        case 'left':
            return shelf * perShelf + Math.max(0, column - 1);
        case 'right':
            return shelf * perShelf + Math.min(perShelf - 1, column + 1);
        case 'up':
            return column;
        case 'down':
            return perShelf + column;
    }
}
