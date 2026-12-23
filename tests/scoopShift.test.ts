// Checks the Scoop Stack shift: order sizes by level, NY visitors, pay, leveling, and the flow from cone to cone.
import { describe, expect, it } from 'vitest';
import { SCOOP_SHIFT } from '../src/data/scoopShift.ts';
import {
    advanceShift, conePay, newScoopCustomer, newScoopShift, passedShift, scoopLevelAfter, scoopLevelInfo, scoopPlayerLevel,
    settleCone, shiftTimeLeftMs, unlockedFlavors, taxiMarks, tickShiftClock, type ScoopShiftState
} from '../src/logic/scoopShift.ts';
import type { ScoopStackState } from '../src/logic/scoopStack.ts';

const LOCAL = () => 0.99;
const NY = () => 0;

function finishCone(state: ScoopShiftState, status: 'won' | 'lost'): ScoopShiftState {
    const cone: ScoopStackState = { ...state.cone, status, lossReason: status === 'lost' ? 'spill' : null };
    return settleCone({ ...state, cone });
}

function nextCustomer(state: ScoopShiftState, random = LOCAL): ScoopShiftState {
    return advanceShift(state, SCOOP_SHIFT.resultMs, random);
}

describe('levels', () => {
    it('adds one scoop per level, from 3 up to 8 for an NY visitor at the top', () => {
        expect(SCOOP_SHIFT.levels.map((level) => level.scoops)).toEqual([3, 4, 5, 6, 7, 8]);
        expect(SCOOP_SHIFT.levels).toHaveLength(SCOOP_SHIFT.topPlayerLevel + 1);
    });

    it('keeps a saved level between 1 and 5', () => {
        expect(scoopPlayerLevel(0)).toBe(1);
        expect(scoopPlayerLevel(9)).toBe(5);
        expect(scoopPlayerLevel(3)).toBe(3);
    });
});

describe('flavor unlocks', () => {
    it('adds cookie dough at level 3, birthday cake at 4 and Oreo at 5', () => {
        const base = ['vanilla', 'darkChoc', 'strawberry', 'mintChip'];

        expect(unlockedFlavors(2)).toEqual(base);
        expect(unlockedFlavors(3)).toEqual([...base, 'cookieDough']);
        expect(unlockedFlavors(4)).toEqual([...base, 'cookieDough', 'birthdayCake']);
        expect(unlockedFlavors(5)).toEqual([...base, 'cookieDough', 'birthdayCake', 'oreo']);
    });

    it('orders only unlocked flavors, NY visitors too', () => {
        for (let i = 0; i < 20; i++) {
            const [, cone] = newScoopCustomer({ level: 2, good: 0, ruinedInARow: 0 }, () => (i % 2 === 0 ? 0 : 0.97));
            expect(cone.order.every((flavor) => unlockedFlavors(2).includes(flavor))).toBe(true);
            expect(cone.flavors).toEqual(unlockedFlavors(2));
        }
    });
});

describe('pay', () => {
    it('pays 50 cents a scoop for a good cone', () => {
        expect([3, 4, 5, 6, 7, 8].map((scoops) => conePay(scoops, 0, false, 'good'))).toEqual([150, 200, 250, 300, 350, 400]);
    });

    it('adds 10 cents per neat landing, or 25 cents from an NY visitor', () => {
        expect(conePay(4, 3, false, 'good')).toBe(200 + 30);
        expect(conePay(5, 5, true, 'good')).toBe(250 + 125);
    });

    it('pays nothing for a ruined cone, however neat', () => {
        expect(conePay(4, 3, true, 'ruined')).toBe(0);
    });
});

describe('customers', () => {
    it('gives a local an order at the player level, and 5 s of patience per scoop', () => {
        const [customer, cone] = newScoopCustomer({ level: 2, good: 0, ruinedInARow: 0 }, LOCAL);

        expect(customer).toEqual({ level: 2, nyVisitor: false });
        expect(cone.order).toHaveLength(scoopLevelInfo(2).scoops);
        expect(cone.timeLimitMs).toBe(4 * 5000);
    });

    it('gives an NY visitor one more scoop and only 4 s of patience per scoop', () => {
        const [customer, cone] = newScoopCustomer({ level: 5, good: 0, ruinedInARow: 0 }, NY);

        expect(customer).toEqual({ level: 6, nyVisitor: true });
        expect(cone.order).toHaveLength(8);
        expect(cone.timeLimitMs).toBe(8 * 4000);
    });

    it('sends NY visitors 1 time in 10, as at Coco\'s', () => {
        expect(SCOOP_SHIFT.nyVisitorChance).toBe(1 / 10);
    });

    it('ticks the patience strip down as a customer waits', () => {
        const shift = newScoopShift(1, NY);
        const limit = shift.cone.timeLimitMs ?? 0;

        expect(taxiMarks(shift)).toBe(10);
        expect(taxiMarks({ ...shift, cone: { ...shift.cone, elapsedMs: limit / 2 } })).toBe(5);
        expect(taxiMarks({ ...shift, cone: { ...shift.cone, elapsedMs: limit } })).toBe(0);
        expect(taxiMarks(newScoopShift(1, LOCAL))).toBe(10);
    });
});

describe('leveling', () => {
    const start = { level: 2, good: 0, ruinedInARow: 0 };

    it('moves up after 3 good cones, not necessarily in a row', () => {
        let progress = start;
        for (const outcome of ['good', 'ruined', 'good'] as const) {
            progress = scoopLevelAfter(progress, outcome).progress;
        }
        const third = scoopLevelAfter(progress, 'good');

        expect(third.change).toBe('up');
        expect(third.progress).toEqual({ level: 3, good: 0, ruinedInARow: 0 });
    });

    it('moves down after 2 ruined cones in a row', () => {
        const once = scoopLevelAfter(start, 'ruined');
        const twice = scoopLevelAfter(once.progress, 'ruined');

        expect(once.change).toBeNull();
        expect(twice.change).toBe('down');
        expect(twice.progress.level).toBe(1);
    });

    it('breaks the row with a good cone', () => {
        const progress = scoopLevelAfter(scoopLevelAfter(start, 'ruined').progress, 'good').progress;

        expect(scoopLevelAfter(progress, 'ruined').change).toBeNull();
    });

    it('stays between 1 and 5', () => {
        const top = { level: 5, good: 2, ruinedInARow: 0 };
        const bottom = { level: 1, good: 0, ruinedInARow: 1 };

        expect(scoopLevelAfter(top, 'good')).toEqual({ progress: { level: 5, good: 0, ruinedInARow: 0 }, change: null });
        expect(scoopLevelAfter(bottom, 'ruined')).toEqual({ progress: { level: 1, good: 0, ruinedInARow: 0 }, change: null });
    });
});

describe('a shift', () => {
    it('settles a good cone: pay, score, count, and the result phase', () => {
        const shift = finishCone({ ...newScoopShift(1, LOCAL) }, 'won');

        expect(shift.phase).toBe('result');
        expect(shift.served).toBe(1);
        expect(shift.payCents).toBe(150);
        expect(shift.counts).toEqual({ good: 1, ruined: 0 });
        expect(shift.lastResult).toMatchObject({ outcome: 'good', payCents: 150, neat: 0, levelChange: null });
    });

    it('pays the neat bonus for the cone just finished', () => {
        const start = newScoopShift(1, LOCAL);
        const shift = finishCone({ ...start, cone: { ...start.cone, neatLandings: 2 } }, 'won');

        expect(shift.payCents).toBe(150 + 20);
        expect(shift.lastResult?.neat).toBe(2);
    });

    it('does nothing while the cone is still being stacked', () => {
        const shift = newScoopShift(1, LOCAL);

        expect(settleCone(shift)).toBe(shift);
    });

    it('brings the next customer after the result, at the new level', () => {
        let shift = newScoopShift(1, LOCAL);
        for (let i = 0; i < 3; i++) {
            shift = nextCustomer(finishCone(shift, 'won'));
        }

        expect(shift.phase).toBe('cone');
        expect(shift.progress.level).toBe(2);
        expect(shift.cone.order).toHaveLength(4);
    });

    it('holds the result until its time is up', () => {
        const settled = finishCone(newScoopShift(1, LOCAL), 'won');

        expect(advanceShift(settled, SCOOP_SHIFT.resultMs - 1, LOCAL).phase).toBe('result');
    });

    it('keeps bringing customers until the clock runs out', () => {
        let shift = newScoopShift(1, LOCAL);
        for (let i = 0; i < 12; i++) {
            shift = nextCustomer(finishCone(shift, 'won'));
        }

        expect(shift.phase).toBe('cone');
        expect(shift.served).toBe(12);
    });

    it('starts with the good cones from earlier shifts, so a level can span shifts', () => {
        const start = newScoopShift(2, LOCAL, 2);
        expect(start.progress).toEqual({ level: 2, good: 2, ruinedInARow: 0 });
        expect(finishCone(start, 'won').progress).toEqual({ level: 3, good: 0, ruinedInARow: 0 });
    });

    it('ends after 2 minutes, even mid-cone, and the unfinished cone pays nothing', () => {
        const shift = tickShiftClock(tickShiftClock(newScoopShift(1, LOCAL), 119_000), 1_000);

        expect(SCOOP_SHIFT.shiftMs).toBe(120_000);
        expect(shift.phase).toBe('done');
        expect(shiftTimeLeftMs(shift)).toBe(0);
        expect([shift.served, shift.payCents]).toEqual([0, 0]);
    });

    it('passes with 6 or more good cones', () => {
        let shift = newScoopShift(1, LOCAL);
        for (let i = 0; i < 8; i++) {
            shift = nextCustomer(finishCone(shift, i < 6 ? 'won' : 'lost'));
        }
        const done = tickShiftClock(shift, SCOOP_SHIFT.shiftMs);

        expect(passedShift(done)).toBe(true);
        expect(passedShift({ ...done, counts: { good: 5, ruined: 3 } })).toBe(false);
    });
});
