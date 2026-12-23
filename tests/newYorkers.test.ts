// Checks that every shop gets the same share of New Yorkers: 1 in 10 Monday to Thursday, 1 in 3 Friday to Sunday.
import { describe, expect, it } from 'vitest';
import { BREAKFAST } from '../src/data/breakfast.ts';
import { CANDY_SHOP } from '../src/data/candyShop.ts';
import type { DayKind } from '../src/data/newYorkers.ts';
import { SCOOP_SHIFT } from '../src/data/scoopShift.ts';
import { newBreakfast } from '../src/logic/breakfast.ts';
import { advanceShift, newScoopShift, settleCone } from '../src/logic/scoopShift.ts';
import { newCandyShop, updateCandyShop } from '../src/logic/candyShop.ts';
import { dayKind } from '../src/logic/day.ts';
import { newTicket } from '../src/logic/noodleShop.ts';
import { random } from '../src/logic/random.ts';

const ROUNDS = 6000;

function rolls(): () => number {
    let seed = 7;
    return () => {
        let value: number;
        [value, seed] = random(seed);
        return value;
    };
}

// Each shop's share of New Yorkers. SoCo's and Coco's count the customers after the first, so the day must last all shift.
const SHOPS: Record<string, (day: DayKind) => boolean[]> = {
    soco: (day) => {
        const roll = rolls();
        let shift = newScoopShift(1, roll, 0, day);
        return Array.from({ length: ROUNDS }, () => {
            shift = advanceShift(settleCone({ ...shift, cone: { ...shift.cone, status: 'won' } }), SCOOP_SHIFT.resultMs, roll);
            return shift.customer.nyVisitor;
        });
    },
    cocos: (day) => {
        let shift = newCandyShop(1, 7, 0, day);
        return Array.from({ length: ROUNDS }, () => {
            shift = updateCandyShop({ ...shift, elapsedMs: 0, phase: 'result', phaseMs: CANDY_SHOP.resultMs }, 1);
            return shift.customer.nyVisitor;
        });
    },
    steam: (day) => {
        let seed = 7;
        return Array.from({ length: ROUNDS }, (_unused, i) => {
            const [ticket, next] = newTicket(i, day, seed);
            seed = next;
            return ticket.nyVisitor;
        });
    },
    ...Object.fromEntries(BREAKFAST.levels.map((_unused, i) => [`gbeats level ${i + 1}`, (day: DayKind) =>
        Array.from({ length: ROUNDS / 2 }, (_same, seed) => newBreakfast(seed * 7919, { level: i + 1, day }).tickets.map((ticket) => ticket.newYorker)).flat()]))
};

describe('New Yorkers', () => {
    it('come more often from Friday to Sunday', () => {
        const week = Array.from({ length: 7 }, (_unused, i) => dayKind((i + 2) * 24 * 60 + 9 * 60));

        expect(week).toEqual(['weekday', 'weekday', 'weekday', 'weekday', 'weekend', 'weekend', 'weekend']);
    });

    for (const [shop, customers] of Object.entries(SHOPS)) {
        it(`are 1 in 10 on weekdays and 1 in 3 on weekends at ${shop}`, () => {
            const share = (day: DayKind) => {
                const seen = customers(day);
                return seen.filter(Boolean).length / seen.length;
            };

            expect(Math.abs(share('weekday') - 1 / 10)).toBeLessThan(0.02);
            expect(Math.abs(share('weekend') - 1 / 3)).toBeLessThan(0.03);
        });
    }
});
