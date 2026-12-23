// Checks the Coco's Candy Shop rules: orders, scoring a bag, pay, levels, the bag limit, and a whole shift.
import { describe, expect, it } from 'vitest';
import { CANDIES, CANDY_SHOP, type CandyId } from '../src/data/candyShop.ts';
import {
    bubbleOpacity, isBagFull, levelAfter, makeOrder, moveCursor, newCandyShop, newCustomer, outcomeFor, payFor, playerLevel, scoreBag,
    tapJar, timeLeftMs, updateCandyShop, type CandyShopState, type LevelProgress, type Outcome
} from '../src/logic/candyShop.ts';
import { random, shuffle } from '../src/logic/random.ts';

const SEEDS = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const jarOf = (candy: CandyId): number => CANDIES.findIndex((item) => item.id === candy);
const progress = (level: number, perfects = 0, upsetsInARow = 0): LevelProgress => ({ level, perfects, upsetsInARow });

function countsOf(order: CandyId[]): Map<CandyId, number> {
    const counts = new Map<CandyId, number>();
    for (const kind of order) {
        counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
    return counts;
}

// Steps the shift in 50 ms frames until it reaches `phase`.
function runUntil(state: CandyShopState, phase: CandyShopState['phase']): CandyShopState {
    let next = state;
    for (let i = 0; i < 2000 && next.phase !== phase; i++) {
        next = updateCandyShop(next, 50);
    }
    expect(next.phase).toBe(phase);
    return next;
}

// Fills the bag with the order (a perfect bag), or with a candy nobody ordered (an upset bag).
function fillBag(state: CandyShopState, how: 'perfect' | 'upset'): CandyShopState {
    const unordered = CANDIES.findIndex((item) => !state.customer.order.includes(item.id));
    let next = state;
    for (const candy of state.customer.order) {
        next = tapJar(next, how === 'perfect' ? jarOf(candy) : unordered);
    }
    return next;
}

describe('random', () => {
    it('gives the same numbers for the same seed, each in [0, 1)', () => {
        const [a, seedA] = random(42);
        const [b, seedB] = random(42);

        expect([a, seedA]).toEqual([b, seedB]);
        expect(a).toBeGreaterThanOrEqual(0);
        expect(a).toBeLessThan(1);
    });

    it('shuffles without losing or adding items', () => {
        const [shuffled] = shuffle([1, 2, 3, 4, 5], 9);

        expect([...shuffled].sort()).toEqual([1, 2, 3, 4, 5]);
    });
});

describe('makeOrder', () => {
    it('asks for the right number of candies at every level', () => {
        CANDY_SHOP.levels.forEach((info, index) => {
            for (const seed of SEEDS) {
                expect(makeOrder(index + 1, seed)[0]).toHaveLength(info.candies);
            }
        });
    });

    it('never doubles a candy below level 3', () => {
        for (const level of [1, 2]) {
            for (const seed of SEEDS) {
                const [order] = makeOrder(level, seed);
                expect(new Set(order).size).toBe(order.length);
            }
        }
    });

    it('allows doubles from level 3, but never more than 3 of one candy', () => {
        let sawDouble = false;

        for (const level of [3, 4, 5, 6, 7]) {
            for (const seed of SEEDS) {
                const counts = countsOf(makeOrder(level, seed)[0]);
                expect(Math.max(...counts.values())).toBeLessThanOrEqual(CANDY_SHOP.maxOfOneCandy);
                sawDouble ||= Math.max(...counts.values()) > 1;
            }
        }
        expect(sawDouble).toBe(true);
    });

    it('groups matching candies side by side', () => {
        for (const seed of SEEDS) {
            const [order] = makeOrder(6, seed);
            const runs = order.filter((kind, i) => i === 0 || order[i - 1] !== kind);
            expect(new Set(runs).size).toBe(runs.length);
        }
    });

    it('keeps the pop-up time at 4 s at every level', () => {
        expect(CANDY_SHOP.levels.map((info) => info.showMs)).toEqual([4000, 4000, 4000, 4000, 4000, 4000, 4000]);
    });

    it('makes the same order from the same seed', () => {
        expect(makeOrder(5, 1234)).toEqual(makeOrder(5, 1234));
    });
});

describe('scoreBag and outcomeFor', () => {
    it('counts matches by candy, whatever order they went in', () => {
        expect(scoreBag(['maple', 'gumball', 'toffee'], ['toffee', 'maple', 'gumball'])).toBe(1);
        expect(scoreBag(['gumball', 'maple', 'maple', 'toffee'], ['gumball', 'gumball', 'maple', 'toffee'])).toBe(0.75);
        expect(scoreBag(['licorice', 'licorice', 'licorice'], ['gumball', 'maple', 'toffee'])).toBe(0);
    });

    it('is upset under 50% right, ok from 50% to 99%, and perfect at 100%', () => {
        expect(outcomeFor(0.49)).toBe('upset');
        expect(outcomeFor(0.5)).toBe('ok');
        expect(outcomeFor(0.99)).toBe('ok');
        expect(outcomeFor(1)).toBe('perfect');
    });
});

describe('payFor', () => {
    it('pays $0.50 x the order level, x1.5 for a perfect bag, and nothing when upset', () => {
        expect(payFor(1, 'perfect')).toBe(75);
        expect(payFor(4, 'perfect')).toBe(300);
        expect(payFor(2, 'ok')).toBe(100);
        expect(payFor(6, 'upset')).toBe(0);
    });

    it('pays an NY visitor at their own level, one above the player', () => {
        expect(payFor(7, 'perfect')).toBe(525);
        expect(payFor(7, 'ok')).toBe(350);
    });
});

describe('levelAfter', () => {
    it('moves up after 5 perfect bags, even with others between them, and resets the counts', () => {
        let state = progress(2);
        const bags: Outcome[] = ['perfect', 'ok', 'perfect', 'upset', 'perfect', 'perfect'];
        for (const outcome of bags) {
            state = levelAfter(state, outcome).progress;
        }
        expect(state).toEqual(progress(2, 4, 0));

        const after = levelAfter(state, 'perfect');
        expect(after).toEqual({ progress: progress(3), change: 'up' });
    });

    it('moves down after 2 upset customers in a row', () => {
        const once = levelAfter(progress(3, 2), 'upset');
        expect(once).toEqual({ progress: progress(3, 2, 1), change: null });
        expect(levelAfter(once.progress, 'upset')).toEqual({ progress: progress(2), change: 'down' });
    });

    it('breaks the upset row with an accepted bag', () => {
        const once = levelAfter(progress(3, 0, 1), 'ok').progress;
        expect(once.upsetsInARow).toBe(0);
        expect(levelAfter(once, 'upset').change).toBeNull();
    });

    it('tops out at level 6 and bottoms out at level 1', () => {
        expect(levelAfter(progress(6, 4), 'perfect')).toEqual({ progress: progress(6), change: null });
        expect(levelAfter(progress(1, 0, 1), 'upset')).toEqual({ progress: progress(1), change: null });
    });

    it('keeps a saved level in range', () => {
        expect([playerLevel(0), playerLevel(3), playerLevel(9)]).toEqual([1, 3, 6]);
    });
});

describe('customers', () => {
    it('makes about 1 in 10 customers an NY visitor, ordering one level above the player', () => {
        // One customer after another from a single seed, as a shift draws them.
        const customers = [];
        let seed = 1;
        for (let i = 0; i < 2000; i++) {
            const [customer, next] = newCustomer(progress(3), seed);
            customers.push(customer);
            seed = next;
        }
        const visitors = customers.filter((customer) => customer.nyVisitor);

        expect(visitors.length / customers.length).toBeGreaterThan(0.07);
        expect(visitors.length / customers.length).toBeLessThan(0.13);
        for (const customer of customers) {
            expect(customer.level).toBe(customer.nyVisitor ? 4 : 3);
            expect(customer.order).toHaveLength(CANDY_SHOP.levels[customer.level - 1].candies);
        }
    });

    it('saves level 7, 10 candies, for an NY visitor when the player is at level 6', () => {
        const visitor = SEEDS.map((seed) => newCustomer(progress(6), seed)[0]).find((customer) => customer.nyVisitor);

        expect(visitor?.level).toBe(7);
        expect(visitor?.order).toHaveLength(10);
    });
});

describe('a round', () => {
    it('walks in, shows the order, then waits for the bag', () => {
        const start = newCandyShop(1, 5);
        const showMs = CANDY_SHOP.levels[start.customer.level - 1].showMs;

        expect(start.phase).toBe('walkIn');
        expect(updateCandyShop(start, CANDY_SHOP.walkInMs).phase).toBe('order');
        expect(updateCandyShop(start, CANDY_SHOP.walkInMs + showMs).phase).toBe('fill');
        expect(updateCandyShop(start, CANDY_SHOP.shiftMs - 1).phase).toBe('fill');
    });

    it('fades the bubble out over the last 0.4 s of the pop-up time', () => {
        const order = runUntil(newCandyShop(1, 5), 'order');
        const showMs = CANDY_SHOP.levels[order.customer.level - 1].showMs;

        expect(bubbleOpacity(order)).toBe(1);
        expect(bubbleOpacity({ ...order, phaseMs: showMs - 200 })).toBeCloseTo(0.5);
        expect(bubbleOpacity({ ...order, phaseMs: showMs })).toBe(0);
    });

    it('hides the bubble when a jar is tapped while it shows, and counts that tap', () => {
        const order = runUntil(newCandyShop(1, 5), 'order');
        const tapped = tapJar(order, 3);

        expect(tapped.phase).toBe('fill');
        expect(tapped.phaseMs).toBe(0);
        expect(bubbleOpacity(tapped)).toBe(0);
        expect(tapped.bag.map((item) => item.jar)).toEqual([3]);
    });

    it('ignores jar taps while the customer walks in', () => {
        const walkIn = newCandyShop(1, 5);

        expect(tapJar(walkIn, 0)).toBe(walkIn);
    });

    it('never holds more candies than the order', () => {
        let fill = runUntil(newCandyShop(1, 5), 'fill');
        for (let i = 0; i < 10; i++) {
            fill = tapJar(fill, i);
        }

        expect(fill.bag).toHaveLength(fill.customer.order.length);
        expect(isBagFull(fill)).toBe(true);
    });

    it('hands the bag over by itself once the last candy lands, and scores it', () => {
        const full = fillBag(runUntil(newCandyShop(2, 5), 'fill'), 'perfect');
        const waitMs = CANDY_SHOP.throwMs + CANDY_SHOP.handOverDelayMs;

        expect(updateCandyShop(full, waitMs - 1).phase).toBe('fill');

        const result = updateCandyShop(full, waitMs);
        expect(result.phase).toBe('result');
        expect(result.lastResult).toMatchObject({ outcome: 'perfect', fraction: 1, payCents: payFor(full.customer.level, 'perfect') });
        expect(result.served).toBe(1);
        expect(result.counts.perfect).toBe(1);
    });

    it('sends an upset customer away with no pay', () => {
        const full = fillBag(runUntil(newCandyShop(2, 5), 'fill'), 'upset');
        const result = runUntil(full, 'result');

        expect(result.lastResult?.outcome).toBe('upset');
        expect(result.lastResult?.payCents).toBe(0);
        expect(result.payCents).toBe(0);
    });
});

describe('a shift', () => {
    function serveNext(state: CandyShopState, how: 'perfect' | 'upset'): CandyShopState {
        let next = state;
        for (let i = 0; i < 2000 && next.phase !== 'fill' && next.phase !== 'done'; i++) {
            next = updateCandyShop(next, 50);
        }
        return next.phase === 'done' ? next : updateCandyShop(runUntil(fillBag(next, how), 'result'), CANDY_SHOP.resultMs);
    }

    function playShift(level: number, seed: number, how: 'perfect' | 'upset'): CandyShopState {
        let state = newCandyShop(level, seed);
        while (state.phase !== 'done') {
            state = serveNext(state, how);
        }
        return state;
    }

    const timeUp = (state: CandyShopState): CandyShopState => ({ ...state, elapsedMs: CANDY_SHOP.shiftMs });

    it('keeps sending customers until 1 minute is up, then ends', () => {
        const done = playShift(1, 77, 'perfect');

        expect(CANDY_SHOP.shiftMs).toBe(60_000);
        expect(done.elapsedMs).toBeGreaterThanOrEqual(CANDY_SHOP.shiftMs);
        expect(timeLeftMs(done)).toBe(0);
        expect(done.served).toBeGreaterThan(5);
        expect(done.counts.perfect).toBe(done.served);
        expect(updateCandyShop(done, 10_000)).toBe(done);
    });

    it('ends when time runs out while the customer waits for a bag, and pays nothing for it', () => {
        const fill = runUntil(newCandyShop(1, 5), 'fill');
        const halfFull = tapJar(fill, jarOf(fill.customer.order[0]));
        const done = updateCandyShop(timeUp(halfFull), 50);

        expect(done.phase).toBe('done');
        expect(done.served).toBe(0);
        expect(done.payCents).toBe(0);
        expect(done.bag).toEqual([]);
        expect(tapJar(done, 0)).toBe(done);
    });

    it.each(['walkIn', 'order'] as const)('ends when time runs out during %s', (phase) => {
        const state = runUntil(newCandyShop(1, 5), phase);

        expect(updateCandyShop(timeUp(state), 50).phase).toBe('done');
    });

    it('still scores a bag that was full before time ran out, then ends', () => {
        const full = fillBag(timeUp(runUntil(newCandyShop(1, 5), 'fill')), 'perfect');
        const result = runUntil(full, 'result');

        expect(result.lastResult?.outcome).toBe('perfect');
        expect(result.payCents).toBe(payFor(full.customer.level, 'perfect'));
        expect(updateCandyShop(result, CANDY_SHOP.resultMs).phase).toBe('done');
    });

    it('starts with the perfect bags from earlier shifts, so a level can span shifts', () => {
        const start = newCandyShop(2, 5, 4);
        expect(start.progress).toEqual(progress(2, 4));

        const result = runUntil(fillBag(runUntil(start, 'fill'), 'perfect'), 'result');
        expect(result.progress).toEqual(progress(3));
    });

    it('levels up during a perfect shift and adds up every bag\'s pay', () => {
        let state = newCandyShop(1, 77);
        const paid: number[] = [];
        while (state.phase !== 'done') {
            const before = state.served;
            state = serveNext(state, 'perfect');
            if (state.served > before) {
                paid.push(state.lastResult?.payCents ?? 0);
            }
        }

        expect(state.progress.level).toBeGreaterThan(1);
        expect(state.payCents).toBe(paid.reduce((sum, cents) => sum + cents, 0));
    });

    it('drops a level after 2 upset customers in a row', () => {
        const done = playShift(4, 77, 'upset');

        expect(done.progress.level).toBe(1);
        expect(done.payCents).toBe(0);
    });
});

describe('moveCursor', () => {
    it('moves across a shelf and between the two shelves, stopping at the edges', () => {
        expect(moveCursor(0, 'right')).toBe(1);
        expect(moveCursor(4, 'right')).toBe(4);
        expect(moveCursor(5, 'left')).toBe(5);
        expect(moveCursor(2, 'down')).toBe(7);
        expect(moveCursor(7, 'up')).toBe(2);
        expect(moveCursor(7, 'down')).toBe(7);
    });
});
