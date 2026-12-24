// Checks the Steam noodle bar rules: pull timing, snapping, silky noodles, the pour, dropping toppings,
// serving and pay, patience, levels, and New Yorker odds.
import { describe, expect, it } from 'vitest';
import { INGREDIENTS, NOODLE_SHOP, type IngredientId } from '../src/data/noodleShop.ts';
import {
    dropIngredient, gradeName, hangTicket, isTight, newNoodleShop, newTicket, pourQuality, pullPeriodMs, pullThreshold, scoreBowl,
    slotAt, slotLeft, streamInBowl, stretchOf, tapPull, updateNoodleShop, wantedItems, withoutHurry, type Bowl, type NoodleShopState,
    type Ticket
} from '../src/logic/noodleShop.ts';

const STEP = 10;

function run(state: NoodleShopState, ms: number, holding = false): NoodleShopState {
    let next = state;
    for (let t = 0; t < ms; t += STEP) {
        next = updateNoodleShop(next, STEP, holding);
    }
    return next;
}

// A shift with a ticket up and the dough at its widest, ready for a good pull.
function atWidest(state: NoodleShopState): NoodleShopState {
    const cycle = Math.max(0, state.pull.lastCycle + 1);
    return { ...state, pull: { ...state.pull, phase: cycle * Math.PI * 2 + Math.PI } };
}

function withTicket(state: NoodleShopState, ticket: Partial<Ticket> = {}): NoodleShopState {
    const base: Ticket = {
        id: 1, meat: 'pork', toppings: ['egg', 'nori'], nyVisitor: false,
        patienceMs: NOODLE_SHOP.patienceMs, patienceLeftMs: NOODLE_SHOP.patienceMs, leaving: null, ageMs: 0
    };
    return { ...state, ticket: { ...base, ...ticket } };
}

function bowl(items: IngredientId[], pour: Bowl['pour'] = 'ok'): Bowl {
    return { x: 240, fill: 1, noodles: 128, pour, items };
}

// A shift in the toppings step, with the bowl held still at x.
function inToppings(x: number, ticket: Partial<Ticket> = {}): NoodleShopState {
    const state = withTicket(newNoodleShop(1), ticket);
    return { ...state, stage: 'top', bowl: { ...bowl([]), x } };
}

describe('pulling', () => {
    it('doubles the strands on a tap while the dough is tight', () => {
        const state = tapPull(atWidest(newNoodleShop(1)));
        expect(state.pull.strands).toBe(2);
        expect(state.events).toEqual([{ kind: 'goodPull', strands: 2 }]);
    });

    it('snaps back to 1 strand on a tap off the beat', () => {
        let state = tapPull(atWidest(newNoodleShop(1)));
        state = { ...state, pull: { ...state.pull, phase: Math.PI * 2 } };
        state = tapPull(state);
        expect(state.pull.strands).toBe(1);
        expect(state.pull.snapMs).toBe(NOODLE_SHOP.pull.snapMs);
        expect(state.events).toEqual([{ kind: 'snap' }]);
    });

    it('ignores a second tap in the same stretch', () => {
        const once = tapPull(atWidest(newNoodleShop(1)));
        expect(tapPull(once).pull.strands).toBe(2);
    });

    it('ignores taps while the dough lies snapped', () => {
        const snapped = tapPull(newNoodleShop(1));
        expect(tapPull(atWidest(snapped)).pull.strands).toBe(1);
    });

    it('speeds up and narrows the window with each pull and each level', () => {
        expect(pullPeriodMs(1, 1)).toBeLessThan(pullPeriodMs(0, 1));
        expect(pullPeriodMs(0, 2)).toBeLessThan(pullPeriodMs(0, 1));
        expect(pullThreshold(1, 1)).toBeGreaterThan(pullThreshold(0, 1));
        expect(pullThreshold(0, 2)).toBeGreaterThan(pullThreshold(0, 1));
        expect(pullThreshold(50, 6)).toBe(NOODLE_SHOP.pull.maxThreshold);
    });

    it('is tight only near the widest point of the stretch', () => {
        expect(stretchOf(0)).toBe(0);
        expect(stretchOf(Math.PI)).toBe(1);
        expect(isTight(atWidest(newNoodleShop(1)))).toBe(true);
        expect(isTight(newNoodleShop(1))).toBe(false);
    });

    it('names the noodles thick, medium, fine and silky', () => {
        expect(gradeName(1)).toBe('');
        expect([2, 8, 16, 32, 64, 128].map(gradeName)).toEqual(['THICK', 'THICK', 'MEDIUM', 'MEDIUM', 'FINE', 'SILKY']);
    });

    it('moves on to the pour by itself at 128 strands', () => {
        let state = newNoodleShop(1);
        for (let i = 0; i < 7; i++) {
            state = tapPull(atWidest(state));
        }
        expect(state.pull.strands).toBe(128);
        expect(state.events.map((event) => event.kind)).toContain('silky');
        expect(tapPull(atWidest(state)).pull.strands).toBe(128);

        state = run(state, NOODLE_SHOP.pull.autoPourMs + STEP);
        expect(state.stage).toBe('drop');
        expect(state.bowl.noodles).toBe(128);
        state = run(state, NOODLE_SHOP.bowl.dropMs + STEP);
        expect(state.stage).toBe('pour');
    });
});

describe('pouring', () => {
    function pouring(): NoodleShopState {
        const state = { ...withTicket(newNoodleShop(1)), stage: 'drop' as const, stageMs: 0, bowl: { ...bowl([]), fill: 0, pour: null } };
        return run(state, NOODLE_SHOP.bowl.dropMs + STEP);
    }

    it('starts with the jug in the middle, over the bowl', () => {
        const state = pouring();
        expect(state.pour?.jugX).toBeCloseTo((NOODLE_SHOP.pour.jugMinX + NOODLE_SHOP.pour.jugMaxX) / 2, 0);
        expect(state.bowl.x).toBeCloseTo(NOODLE_SHOP.bowl.restX, 0);
    });

    it('lets the jug drift left when nothing is held, and pushes it right while held', () => {
        const start = pouring();
        expect(run(start, 500).pour!.jugX).toBeLessThan(start.pour!.jugX);
        expect(run(start, 500, true).pour!.jugX).toBeGreaterThan(start.pour!.jugX);
    });

    it('drifts slowly at first', () => {
        const start = pouring();
        const early = start.pour!.jugX - run(start, 250).pour!.jugX;
        const later = run(start, 750).pour!.jugX - run(start, 1000).pour!.jugX;
        expect(early).toBeLessThan(later);
    });

    it('fills only while the stream lands in the bowl', () => {
        expect(streamInBowl(240, 240, 2)).toBe(true);
        expect(streamInBowl(240 + NOODLE_SHOP.bowl.rimHalfWidth, 240, 2)).toBe(false);
        // Level 1 is a little more forgiving near the rim.
        const edge = 240 + NOODLE_SHOP.bowl.rimHalfWidth - 9;
        expect(streamInBowl(edge, 240, 1)).toBe(true);
        expect(streamInBowl(edge, 240, 2)).toBe(false);
    });

    it('rates the pour by its share of time on target', () => {
        expect(pourQuality(900, 100)).toBe('clean');
        expect(pourQuality(500, 500)).toBe('ok');
        expect(pourQuality(300, 700)).toBe('messy');
    });

    it('moves on to the toppings once the bowl is full', () => {
        let state = pouring();
        // Keep the jug over the bowl by pinning it there each step.
        for (let t = 0; t < NOODLE_SHOP.pour.fillMs + 200 && state.stage === 'pour'; t += STEP) {
            state = { ...state, pour: { ...state.pour!, jugX: state.bowl.x, jugSpeed: 0 } };
            state = updateNoodleShop(state, STEP, false);
        }
        expect(state.stage).toBe('top');
        expect(state.bowl.pour).toBe('clean');
    });
});

describe('dropping toppings', () => {
    it('finds the slot under a tap', () => {
        const { slotY } = NOODLE_SHOP.toppings;
        expect(slotAt(slotLeft(3) + 5, slotY + 5)).toBe(3);
        expect(slotAt(slotLeft(3) + 5, slotY - 5)).toBe(-1);
    });

    it('lands an item when the bowl is under its slot', () => {
        const index = INGREDIENTS.indexOf('egg');
        const under = slotLeft(index) + NOODLE_SHOP.toppings.slotWidth / 2;
        let state = dropIngredient(inToppings(under), index);
        state = { ...state, bowl: { ...state.bowl, x: under } };
        // Hold the bowl still under the slot while it falls.
        for (let i = 0; i < 100 && state.falling.length; i++) {
            state = updateNoodleShop({ ...state, bowl: { ...state.bowl, x: under } }, STEP, false);
        }
        expect(state.bowl.items).toEqual(['egg']);
    });

    it('misses when the bowl is elsewhere, and the item can be dropped again', () => {
        const index = INGREDIENTS.indexOf('egg');
        let state = dropIngredient(inToppings(0), index);
        let missed = false;
        for (let i = 0; i < 100 && state.falling.length; i++) {
            state = updateNoodleShop({ ...state, bowl: { ...state.bowl, x: 0 } }, STEP, false);
            missed ||= state.events.some((event) => event.kind === 'missed');
        }
        expect(missed).toBe(true);
        expect(state.bowl.items).toEqual([]);
        expect(dropIngredient(state, index).falling).toHaveLength(1);
    });

    it('drops each ingredient once, and at most three at a time', () => {
        let state = inToppings(240);
        state = dropIngredient(state, 0);
        expect(dropIngredient(state, 0).events).toEqual([{ kind: 'alreadyIn', item: INGREDIENTS[0] }]);
        state = dropIngredient(dropIngredient(state, 1), 2);
        expect(dropIngredient(state, 3).falling).toHaveLength(3);
    });

    it('serves itself once three items are in', () => {
        let state = { ...inToppings(240), bowl: { ...bowl(['pork', 'egg', 'nori']), x: 240 } };
        state = run(state, NOODLE_SHOP.toppings.serveDelayMs + 50);
        expect(state.served).toBe(1);
        expect(state.stage).toBe('pull');
        expect(state.ticket?.leaving?.kind).toBe('served');
    });
});

describe('scoring', () => {
    const ticket = withTicket(newNoodleShop(1)).ticket!;

    it('pays base plus a tip for a perfect bowl', () => {
        expect(scoreBowl(ticket, bowl(['pork', 'egg', 'nori'], 'ok'), false)).toMatchObject({ right: 3, payCents: 150, tipCents: 50 });
    });

    it('adds to the tip for a clean pour and halves it for a messy one', () => {
        expect(scoreBowl(ticket, bowl(['pork', 'egg', 'nori'], 'clean'), false).tipCents).toBe(100);
        expect(scoreBowl(ticket, bowl(['pork', 'egg', 'nori'], 'messy'), false).tipCents).toBe(25);
    });

    it('doubles a New Yorker tip', () => {
        expect(scoreBowl({ ...ticket, nyVisitor: true }, bowl(['pork', 'egg', 'nori'], 'clean'), false).tipCents).toBe(200);
    });

    it('pays no tip when an item is wrong', () => {
        expect(scoreBowl(ticket, bowl(['pork', 'egg', 'corn']), false)).toMatchObject({ payCents: 150, tipCents: 0 });
        expect(scoreBowl(ticket, bowl(['beef', 'corn', 'chili']), false)).toMatchObject({ payCents: 150, tipCents: 0 });
    });

    it('pays out of time only when two of the three are in', () => {
        expect(scoreBowl(ticket, bowl(['pork', 'egg']), true)).toMatchObject({ payCents: 150, tipCents: 0 });
        expect(scoreBowl(ticket, bowl(['pork']), true)).toMatchObject({ payCents: 0, tipCents: 0 });
        expect(scoreBowl(ticket, bowl([]), true).payCents).toBe(0);
    });

    it('levels up after 3 perfect bowls that were not messy', () => {
        let state: NoodleShopState = newNoodleShop(1);
        for (let i = 0; i < 3; i++) {
            state = { ...withTicket(state), stage: 'top', bowl: bowl(['pork', 'egg', 'nori'], 'ok'), serveInMs: 0 };
            state = updateNoodleShop(state, STEP, false);
        }
        expect(state.level).toBe(2);
        expect(state.events).toContainEqual({ kind: 'levelUp', level: 2 });
        expect([state.perfects, state.perfectBowls], 'the shift still counts all 3').toEqual([0, 3]);
    });

    it('does not count a messy perfect bowl toward the level', () => {
        const state = { ...withTicket(newNoodleShop(1)), stage: 'top' as const, bowl: bowl(['pork', 'egg', 'nori'], 'messy'), serveInMs: 0 };
        expect(updateNoodleShop(state, STEP, false).perfects).toBe(0);
    });
});

describe('customers and the shift', () => {
    it('hangs a ticket of one meat and two different toppings', () => {
        for (let seed = 1; seed < 50; seed++) {
            const [ticket] = newTicket(1, 'weekday', seed);
            const [meat, a, b] = wantedItems(ticket);
            expect(['pork', 'beef', 'shrimp']).toContain(meat);
            expect(a).not.toBe(b);
        }
    });

    it('sends about 1 in 10 New Yorkers on a weekday and 1 in 5 on a weekend', () => {
        const share = (day: 'weekday' | 'weekend') => {
            let ny = 0;
            let seed = 7;
            for (let i = 0; i < 3000; i++) {
                const [ticket, next] = newTicket(i, day, seed);
                seed = next;
                ny += ticket.nyVisitor ? 1 : 0;
            }
            return ny / 3000;
        };
        expect(share('weekday')).toBeCloseTo(0.1, 1);
        expect(share('weekend')).toBeCloseTo(1 / 5, 1);
    });

    it('gives every customer the same patience, weekday or weekend', () => {
        const [weekday] = newTicket(1, 'weekday', 3);
        const [weekend] = newTicket(1, 'weekend', 3);
        expect(weekday.patienceMs).toBe(NOODLE_SHOP.patienceMs);
        expect(weekend.patienceMs).toBe(NOODLE_SHOP.patienceMs);
    });

    it('lets a customer leave unpaid if time runs out during the pull', () => {
        const state = run(withTicket(newNoodleShop(1), { patienceLeftMs: 20 }), 40);
        expect(state.ticket?.leaving?.kind).toBe('gone');
        expect(state.payCents).toBe(0);
    });

    it('serves the bowl as it is if time runs out after the drop', () => {
        const state = { ...withTicket(newNoodleShop(1), { patienceLeftMs: 20 }), stage: 'top' as const, bowl: bowl(['pork', 'egg']) };
        const after = run(state, 40);
        expect(after.served).toBe(1);
        expect(after.payCents).toBe(150);
    });

    it('ends after 2 minutes', () => {
        expect(run(newNoodleShop(1), NOODLE_SHOP.shiftMs + STEP).stage).toBe('done');
    });

    it('starts at the saved level with the saved perfect bowls', () => {
        const { level, perfects } = newNoodleShop(1, 'weekday', 4, 2);
        expect([level, perfects]).toEqual([4, 2]);
    });
});

describe('the first shift', () => {
    it('hangs a regular or a New Yorker right away, and New Yorkers wait less', () => {
        const local = hangTicket(newNoodleShop(1), false).ticket!;
        const newYorker = hangTicket(newNoodleShop(1), true).ticket!;
        expect([local.nyVisitor, local.patienceLeftMs]).toEqual([false, NOODLE_SHOP.patienceMs]);
        expect([newYorker.nyVisitor, newYorker.patienceLeftMs]).toEqual([true, NOODLE_SHOP.nyPatienceMs]);
        expect(NOODLE_SHOP.nyPatienceMs).toBeLessThan(NOODLE_SHOP.patienceMs);
    });

    it('does not run the clock or the patience down while there is no hurry', () => {
        const state = withoutHurry(run(hangTicket(newNoodleShop(1), false), 5000));
        expect(state.shiftLeftMs).toBe(NOODLE_SHOP.shiftMs);
        expect(state.ticket!.patienceLeftMs).toBe(NOODLE_SHOP.patienceMs);
    });
});
