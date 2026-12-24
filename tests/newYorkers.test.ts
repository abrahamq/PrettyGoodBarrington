// Checks that every shop gets the same share of New Yorkers: 1 in 10 Monday to Thursday, and 1 in 5 Friday to
// Sunday, or 1 in 3 at the shop's top level.
import { describe, expect, it } from 'vitest';
import { BREAKFAST } from '../src/data/breakfast.ts';
import { CANDY_SHOP } from '../src/data/candyShop.ts';
import type { DayKind } from '../src/data/newYorkers.ts';
import { NOODLE_SHOP } from '../src/data/noodleShop.ts';
import { SCOOP_SHIFT } from '../src/data/scoopShift.ts';
import { SUSHI_BAR } from '../src/data/sushiBar.ts';
import { newBreakfast } from '../src/logic/breakfast.ts';
import { advanceShift, newScoopShift, settleCone } from '../src/logic/scoopShift.ts';
import { newCandyShop, updateCandyShop } from '../src/logic/candyShop.ts';
import { dayKind } from '../src/logic/day.ts';
import { newTicket } from '../src/logic/noodleShop.ts';
import { random } from '../src/logic/random.ts';
import { newOrder } from '../src/logic/sushiBar.ts';

const ROUNDS = 6000;

function rolls(): () => number {
    let seed = 7;
    return () => {
        let value: number;
        [value, seed] = random(seed);
        return value;
    };
}

type Customers = (day: DayKind, level: number) => boolean[];

// Which customers are New Yorkers at each shop, with its top level. SoCo and Coco's skip the first customer, so the
// day must last all shift, and hold the level still.
const SHOPS: Record<string, { top: number; customers: Customers }> = {
    soco: {
        top: SCOOP_SHIFT.topPlayerLevel,
        customers: (day, level) => {
            const roll = rolls();
            const first = newScoopShift(level, roll, 0, day);
            let shift = first;
            return Array.from({ length: ROUNDS }, () => {
                shift = settleCone({ ...shift, cone: { ...shift.cone, status: 'won' } });
                shift = advanceShift({ ...shift, progress: first.progress }, SCOOP_SHIFT.resultMs, roll);
                return shift.customer.nyVisitor;
            });
        }
    },
    cocos: {
        top: CANDY_SHOP.topPlayerLevel,
        customers: (day, level) => {
            let shift = newCandyShop(level, 7, 0, day);
            return Array.from({ length: ROUNDS }, () => {
                shift = updateCandyShop({ ...shift, elapsedMs: 0, phase: 'result', phaseMs: CANDY_SHOP.resultMs }, 1);
                return shift.customer.nyVisitor;
            });
        }
    },
    steam: {
        top: NOODLE_SHOP.topLevel,
        customers: (day, level) => {
            let seed = 7;
            return Array.from({ length: ROUNDS }, (_unused, i) => {
                const [ticket, next] = newTicket(i, day, seed, level);
                seed = next;
                return ticket.nyVisitor;
            });
        }
    },
    gbeats: {
        top: BREAKFAST.levels.length,
        customers: (day, level) => Array.from({ length: ROUNDS / 2 }, (_unused, seed) =>
            newBreakfast(seed * 7919, { level, day }).tickets.map((ticket) => ticket.newYorker)).flat()
    },
    bizen: {
        top: SUSHI_BAR.levels.length,
        customers: (day, level) => {
            let seed = 7;
            return Array.from({ length: ROUNDS }, () => {
                const [order, next] = newOrder(seed, day, level);
                seed = next;
                return order.newYorker;
            });
        }
    }
};

describe('New Yorkers', () => {
    it('come more often from Friday to Sunday', () => {
        const week = Array.from({ length: 7 }, (_unused, i) => dayKind((i + 2) * 24 * 60 + 9 * 60));

        expect(week).toEqual(['weekday', 'weekday', 'weekday', 'weekday', 'weekend', 'weekend', 'weekend']);
    });

    for (const [shop, { top, customers }] of Object.entries(SHOPS)) {
        const share = (day: DayKind, level: number): number => {
            const seen = customers(day, level);
            return seen.filter(Boolean).length / seen.length;
        };

        it(`are 1 in 10 on weekdays at every level at ${shop}`, () => {
            for (let level = 1; level <= top; level++) {
                expect(Math.abs(share('weekday', level) - 1 / 10), `level ${level}`).toBeLessThan(0.02);
            }
        });

        it(`are 1 in 5 on weekends, and 1 in 3 at the top level, at ${shop}`, () => {
            for (let level = 1; level <= top; level++) {
                expect(Math.abs(share('weekend', level) - (level === top ? 1 / 3 : 1 / 5)), `level ${level}`).toBeLessThan(0.03);
            }
        });
    }
});
