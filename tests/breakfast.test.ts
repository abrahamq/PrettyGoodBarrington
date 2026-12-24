// Checks the Breakfast Rush rules: cook stages, picking up and dropping, the toaster, plates, scoring and pay,
// New Yorker walk-outs, the shift clock, and hit testing.
import { describe, expect, it } from 'vitest';
import { BREAKFAST } from '../src/data/breakfast.ts';
import {
    EMPTY_PLATE, canDrop, drop, matchTicket, eggStage, flashOn, friesStage, meatStage, newBreakfast, payFor, pickUp,
    putBack, scorePlate, shiftPay, sizzleFrame, slotLevel, smokeFor, start, tap, taxiMarks, toastLevel, update,
    type BreakfastState, type Held, type Plate, type Target, type Ticket
} from '../src/logic/breakfast.ts';
import { dropCandidates, grow, pickTarget, plateHitBox, pressCandidates } from '../src/logic/breakfastTargets.ts';

const t = (target: Target) => target;

// A shift with three known tickets, a New Yorker third.
const running = (seed = 1): BreakfastState => ({
    ...start(newBreakfast(seed, { level: 3 })),
    tickets: [
        ticket({ number: 21, where: 'TABLE 4', meat: { kind: 'sausage', stage: 'browned' } }),
        ticket({ number: 22, where: 'COUNTER', egg: 'easy', bread: { kind: 'white', level: 'plain' } }),
        ticket({ number: 23, where: 'TO GO', newYorker: true, patienceSec: 40, egg: 'hard', bread: { kind: 'wheat', level: 'toasted' } })
    ]
});

// Moves the shift clock forward by `seconds`, in 100 ms frames like the game.
function wait(state: BreakfastState, seconds: number): BreakfastState {
    let next = state;
    for (let i = 0; i < Math.round(seconds * 10); i++) {
        next = update(next, 100);
    }
    return next;
}

function ticket(overrides: Partial<Ticket> = {}): Ticket {
    return {
        number: 1, where: 'TABLE 1', newYorker: false, born: 0, patienceSec: null, leaving: null,
        egg: 'medium', meat: { kind: 'bacon', stage: 'crispy' }, bread: { kind: 'pumpernickel', level: 'toasted' }, ...overrides
    };
}

const perfectPlate: Plate = { egg: 'medium', meat: { kind: 'bacon', stage: 'crispy' }, bread: { kind: 'pumpernickel', level: 'toasted' }, fries: 'golden' };

describe('cook stages', () => {
    it('cooks eggs from raw to over easy, medium and hard, 10 s each, and never burns them', () => {
        expect([0, 9.9, 10, 19.9, 20, 29.9, 30, 999].map(eggStage)).toEqual(['raw', 'raw', 'easy', 'easy', 'medium', 'medium', 'hard', 'hard']);
    });

    it('crisps bacon at 8 s and burns it at 20 s; browns sausage at 10 s and burns it at 22 s', () => {
        expect([7.9, 8, 19.9, 20].map((a) => meatStage('bacon', a))).toEqual(['raw', 'crispy', 'crispy', 'burnt']);
        expect([9.9, 10, 21.9, 22].map((a) => meatStage('sausage', a))).toEqual(['raw', 'browned', 'browned', 'burnt']);
    });

    it('toasts at 8 s and burns at 20 s; fries go golden at 10 s and burn at 30 s', () => {
        expect([7.9, 8, 19.9, 20].map(toastLevel)).toEqual(['plain', 'toasted', 'toasted', 'burnt']);
        expect([9.9, 10, 29.9, 30].map(friesStage)).toEqual(['raw', 'golden', 'golden', 'burnt']);
    });

    it('smokes white once toasted, grey for the 4 s before burning, and black when burnt', () => {
        expect([7.9, 8, 15.9, 16, 19.9, 20].map(smokeFor)).toEqual(['none', 'white', 'white', 'grey', 'grey', 'black']);
    });
});

describe('oil flecks', () => {
    // How many times the frame changes in one second starting at `from`, sampled at 60 frames a second.
    function changesPerSecond(kind: 'bacon' | 'sausage' | 'fries', from: number): number {
        let changes = 0;
        for (let i = 1; i <= 60; i++) {
            if (sizzleFrame(kind, from + i / 60) !== sizzleFrame(kind, from + (i - 1) / 60)) {
                changes++;
            }
        }
        return changes;
    }

    it('starts only when the food is ready', () => {
        expect([sizzleFrame('bacon', 7.9), sizzleFrame('sausage', 9.9), sizzleFrame('fries', 9.9)]).toEqual([-1, -1, -1]);
        expect(sizzleFrame('bacon', 8)).toBe(0);
    });

    it('speeds up from about 3 a second when ready to about 16 just before burning, then stays at 16', () => {
        expect(changesPerSecond('bacon', 8)).toBeLessThanOrEqual(4);
        expect(changesPerSecond('bacon', 19)).toBeGreaterThanOrEqual(14);
        expect(changesPerSecond('bacon', 40)).toBe(16);
        expect(changesPerSecond('fries', 60)).toBe(16);
    });
});

describe('the clock', () => {
    it('does not move until the first press', () => {
        expect(wait(newBreakfast(1), 5).time).toBe(0);
        expect(wait(running(), 5).time).toBeCloseTo(5);
    });

    it('ends the shift at 180 s and ignores every action after that', () => {
        const over = wait(running(), 181);
        expect(over.over).toBe(true);
        expect(over.time).toBe(BREAKFAST.roundSec);
        expect(pickUp(over, t({ kind: 'carton' }))).toBe(over);
        expect(tap(over, t({ kind: 'trash' }))).toBe(over);
    });

    it('lets go of anything held when time runs out', () => {
        const holding = pickUp(running(), t({ kind: 'potatoes' }));
        expect(wait(holding, BREAKFAST.roundSec).held).toBeNull();
    });
});

describe('sources', () => {
    it('cracks an egg into the first free spot and does nothing when all 6 are full', () => {
        let state = running();
        for (let i = 0; i < 6; i++) {
            state = pickUp(state, t({ kind: 'carton' }));
        }
        expect(state.eggs.every((egg) => egg !== null)).toBe(true);
        expect(pickUp(state, t({ kind: 'carton' })).eggs).toEqual(state.eggs);
    });

    it('lays bacon and sausage in the first free meat row', () => {
        const state = pickUp(pickUp(running(), t({ kind: 'baconPack' })), t({ kind: 'sausageTray' }));
        expect(state.meats.map((meat) => meat?.kind ?? null)).toEqual(['bacon', 'sausage', null, null]);
        expect(state.events).toEqual([{ kind: 'sizzle' }]);
    });

    it('hands over a plain slice from a loaf and a handful of potatoes', () => {
        expect(pickUp(running(), t({ kind: 'loaf', bread: 'wheat' })).held).toEqual({ cat: 'bread', bread: 'wheat', level: 'plain', from: null });
        expect(pickUp(running(), t({ kind: 'potatoes' })).held).toEqual({ cat: 'potato' });
    });

    it('picks up nothing new while something is held', () => {
        const holding = pickUp(running(), t({ kind: 'potatoes' }));
        expect(pickUp(holding, t({ kind: 'carton' }))).toBe(holding);
    });
});

describe('cooking and plates', () => {
    it('keeps food cooking in the hand and freezes it on a plate', () => {
        let state = pickUp(running(), t({ kind: 'carton' }));
        state = wait(state, 6);
        state = pickUp(state, t({ kind: 'egg', index: 0 }));
        state = wait(state, 6);
        state = drop(state, t({ kind: 'plate', index: 1 }));
        expect(state.plates[1].egg).toBe('easy');
        expect(wait(state, 20).plates[1].egg).toBe('easy');
    });

    it('takes one of each kind per plate; a second egg goes back to its spot still cooking', () => {
        let state = pickUp(pickUp(running(), t({ kind: 'carton' })), t({ kind: 'carton' }));
        state = drop(pickUp(state, t({ kind: 'egg', index: 0 })), t({ kind: 'plate', index: 0 }));
        state = pickUp(state, t({ kind: 'egg', index: 1 }));
        expect(canDrop(state, t({ kind: 'plate', index: 0 }))).toBe(false);
        state = drop(state, t({ kind: 'plate', index: 0 }));
        expect(state.held).toBeNull();
        expect(state.eggs[1]).toEqual({ born: 0 });
    });

    it('puts griddle food back where it came from on a missed drop; a potato is just dropped', () => {
        let state = pickUp(running(), t({ kind: 'baconPack' }));
        state = wait(state, 2);
        state = putBack(pickUp(state, t({ kind: 'meat', index: 0 })));
        expect(state.meats[0]).toEqual({ kind: 'bacon', born: 0 });
        expect(putBack(pickUp(running(), t({ kind: 'potatoes' }))).baskets).toEqual([null, null]);
    });

    it('fries potatoes into home fries, and lifted fries go onto a plate at their stage', () => {
        let state = drop(pickUp(running(), t({ kind: 'potatoes' })), t({ kind: 'basket', index: 1 }));
        state = wait(state, 12);
        state = drop(pickUp(state, t({ kind: 'basket', index: 1 })), t({ kind: 'plate', index: 2 }));
        expect(state.plates[2].fries).toBe('golden');
        expect(state.baskets[1]).toBeNull();
    });

    it('moves a whole plate only to the serve pass, back onto itself, or into the trash', () => {
        let state = drop(pickUp(running(), t({ kind: 'loaf', bread: 'white' })), t({ kind: 'plate', index: 0 }));
        state = pickUp(state, t({ kind: 'plate', index: 0 }));
        expect(canDrop(state, t({ kind: 'plate', index: 1 }))).toBe(false);
        expect(canDrop(state, t({ kind: 'pass' }))).toBe(true);
        expect(drop(state, t({ kind: 'trash' })).plates[0]).toEqual(EMPTY_PLATE);
    });

    it('makes an empty plate the active one instead of picking it up', () => {
        const state = pickUp(running(), t({ kind: 'plate', index: 2 }));
        expect(state.active).toBe(2);
        expect(state.held).toBeNull();
    });

    it('empties the active plate when the trash can is tapped with nothing held', () => {
        let state = drop(pickUp(running(), t({ kind: 'loaf', bread: 'pumpernickel' })), t({ kind: 'plate', index: 1 }));
        state = tap(state, t({ kind: 'trash' }));
        expect(state.plates[1]).toEqual(EMPTY_PLATE);
    });
});

describe('the toaster', () => {
    function toasting(): BreakfastState {
        return drop(pickUp(running(), t({ kind: 'loaf', bread: 'pumpernickel' })), t({ kind: 'slot', index: 2 }));
    }

    it('toasts a slice that is down, and a slice that is down cannot be taken', () => {
        const state = wait(toasting(), 10);
        expect(slotLevel(state, state.slots[2]!)).toBe('toasted');
        expect(pickUp(state, t({ kind: 'slot', index: 2 })).held).toBeNull();
    });

    it('freezes the level when popped up and resumes from it when pushed back down', () => {
        let state = tap(wait(toasting(), 10), t({ kind: 'lever', index: 2 }));
        expect(state.slots[2]).toMatchObject({ bread: 'pumpernickel', down: false, level: 'toasted' });
        state = wait(state, 30);
        expect(slotLevel(state, state.slots[2]!)).toBe('toasted');
        state = tap(state, t({ kind: 'lever', index: 2 }));
        expect(slotLevel(state, state.slots[2]!)).toBe('toasted');
        state = wait(state, 12);
        expect(slotLevel(state, state.slots[2]!)).toBe('burnt');
    });

    it('lets a popped slice go onto a plate and puts it back up in its slot after a missed drop', () => {
        let state = tap(wait(toasting(), 10), t({ kind: 'lever', index: 2 }));
        state = putBack(pickUp(state, t({ kind: 'slot', index: 2 })));
        expect(state.slots[2]).toMatchObject({ bread: 'pumpernickel', down: false, level: 'toasted' });
        state = drop(pickUp(state, t({ kind: 'slot', index: 2 })), t({ kind: 'plate', index: 0 }));
        expect(state.plates[0].bread).toEqual({ kind: 'pumpernickel', level: 'toasted' });
    });
});

describe('scorePlate', () => {
    it('is perfect when everything matches', () => {
        expect(scorePlate(perfectPlate, ticket())).toBe('perfect');
    });

    it('gives a small tip for a wrong doneness with nothing burnt, including raw bacon', () => {
        expect(scorePlate({ ...perfectPlate, egg: 'hard' }, ticket())).toBe('small');
        expect(scorePlate({ ...perfectPlate, egg: 'raw' }, ticket())).toBe('small');
        expect(scorePlate({ ...perfectPlate, meat: { kind: 'bacon', stage: 'raw' } }, ticket())).toBe('small');
        expect(scorePlate({ ...perfectPlate, bread: { kind: 'pumpernickel', level: 'plain' } }, ticket())).toBe('small');
        expect(scorePlate({ ...perfectPlate, fries: 'raw' }, ticket())).toBe('small');
    });

    it('gives no tip for anything burnt or one wrong or missing item', () => {
        expect(scorePlate({ ...perfectPlate, bread: { kind: 'pumpernickel', level: 'burnt' } }, ticket())).toBe('noTip');
        expect(scorePlate({ ...perfectPlate, fries: 'burnt' }, ticket())).toBe('noTip');
        expect(scorePlate({ ...perfectPlate, meat: { kind: 'sausage', stage: 'browned' } }, ticket())).toBe('noTip');
        expect(scorePlate({ ...perfectPlate, fries: null }, ticket())).toBe('noTip');
    });

    it('does not pay for two or more wrong or missing items', () => {
        expect(scorePlate({ ...perfectPlate, fries: null, egg: null }, ticket())).toBe('noPay');
        expect(scorePlate({ ...EMPTY_PLATE, egg: 'medium' }, ticket())).toBe('noPay');
    });
});

describe('pay', () => {
    it('pays $2 a plate times the multiplier, and New Yorkers double', () => {
        expect(['perfect', 'small', 'noTip', 'noPay'].map((r) => payFor(r as never, false))).toEqual([300, 250, 200, 0]);
        expect(['perfect', 'small', 'noTip', 'noPay'].map((r) => payFor(r as never, true))).toEqual([600, 500, 400, 0]);
    });

    it('serves a plate from the pass, stamps its ticket for 1.6 s, then brings the next order', () => {
        let state = running();
        state = { ...state, tickets: [ticket({ number: 7 }), state.tickets[1], state.tickets[2]], plates: [perfectPlate, EMPTY_PLATE, EMPTY_PLATE] };
        state = drop(pickUp(state, t({ kind: 'plate', index: 0 })), t({ kind: 'pass' }));

        expect(state.events).toEqual([{ kind: 'served', plate: 0, ticket: 0, result: 'perfect', cents: 300 }]);
        expect(state.served).toBe(1);
        expect(shiftPay(state)).toBe(300);
        expect(state.plates[0]).toEqual(EMPTY_PLATE);
        expect(wait(state, 1.5).tickets[0].number).toBe(7);
        expect(wait(state, 1.7).tickets.map((each) => each.number)).toEqual([22, 23, 24]);
    });

    it('skips a ticket that shows a stamp', () => {
        let state = running();
        state = { ...state, tickets: [ticket({ number: 7 }), state.tickets[1], state.tickets[2]], plates: [perfectPlate, perfectPlate, EMPTY_PLATE] };
        state = drop(pickUp(state, t({ kind: 'plate', index: 0 })), t({ kind: 'pass' }));
        state = drop(pickUp(state, t({ kind: 'plate', index: 1 })), t({ kind: 'pass' }));
        expect(state.events[0]).toMatchObject({ plate: 1 });
        expect(state.events[0]).not.toMatchObject({ ticket: 0 });
    });

    it('counts a no-pay plate as unpaid, not served', () => {
        let state = { ...running(), plates: [{ ...EMPTY_PLATE, egg: 'medium' as const }, EMPTY_PLATE, EMPTY_PLATE] };
        state = drop(pickUp(state, t({ kind: 'plate', index: 0 })), t({ kind: 'pass' }));
        expect([state.served, state.unpaid, state.payCents]).toEqual([0, 1, 0]);
    });
});

describe('matchTicket', () => {
    const at = (tickets: Ticket[]): BreakfastState => ({ ...running(), tickets });

    it('gives a plate to the ticket it fits best, wherever the plate sits', () => {
        const state = at([ticket({ number: 1, egg: 'hard' }), ticket({ number: 2 }), ticket({ number: 3, egg: 'easy' })]);
        expect(matchTicket(state, perfectPlate)).toEqual({ ticket: 1, result: 'perfect' });
    });

    it('breaks a tie in favor of a New Yorker, then the order that has waited longest', () => {
        expect(matchTicket(at([ticket({ born: 0 }), ticket({ born: 5, newYorker: true }), ticket({ born: 9 })]), perfectPlate)?.ticket).toBe(1);
        expect(matchTicket(at([ticket({ born: 9 }), ticket({ born: 2 }), ticket({ born: 5 })]), perfectPlate)?.ticket).toBe(1);
    });

    it('still serves a plate that fits nothing, as no pay to the oldest open ticket', () => {
        const junk: Plate = { ...EMPTY_PLATE, egg: 'raw' };
        expect(matchTicket(at([ticket({ born: 4 }), ticket({ born: 1 }), ticket({ born: 8 })]), junk)).toEqual({ ticket: 1, result: 'noPay' });
        expect(matchTicket(at([ticket({ born: 4, newYorker: true }), ticket({ born: 1 }), ticket({ born: 8 })]), junk)?.ticket).toBe(1);
    });

    it('has nowhere to send a plate while every ticket is stamped', () => {
        let state = { ...running(), plates: [perfectPlate, EMPTY_PLATE, EMPTY_PLATE] };
        const stamp = { result: 'noPay' as const, cents: 0, until: 99 };
        state = { ...state, stamps: [stamp, stamp, stamp] };
        expect(matchTicket(state, perfectPlate)).toBeNull();
        expect(canDrop(pickUp(state, t({ kind: 'plate', index: 0 })), t({ kind: 'pass' }))).toBe(false);
    });
});

describe('New Yorkers', () => {
    it('ticks the taxi tape from 10 marks down to 0 over 40 s', () => {
        const ny = ticket({ newYorker: true, patienceSec: 40 });
        expect([0, 20, 39.9, 40].map((time) => taxiMarks(ny, time))).toEqual([10, 5, 1, 0]);
        expect(taxiMarks(ticket(), 10)).toBe(0);
    });

    it('flashes for 5 s at 40 s, then walks out as an unpaid plate and a new order arrives', () => {
        let state = wait(running(), 40.05);
        expect(state.tickets[2].leaving).not.toBeNull();
        expect(flashOn(state.tickets[2], state.time)).toBe(true);
        state = wait(state, 4.7);
        expect(state.unpaid).toBe(0);
        state = wait(state, 0.3);
        expect(state.unpaid).toBe(1);
        expect(state.tickets[2].number).toBe(24);
    });

    it('can still be served while the ticket flashes, for full pay, and then stays', () => {
        let state = wait(running(), 43);
        expect(state.tickets[2].leaving).not.toBeNull();
        state = { ...state, plates: [{ egg: 'hard', meat: { kind: 'bacon', stage: 'crispy' }, bread: { kind: 'wheat', level: 'toasted' }, fries: 'golden' }, EMPTY_PLATE, EMPTY_PLATE] };
        state = drop(pickUp(state, t({ kind: 'plate', index: 0 })), t({ kind: 'pass' }));
        expect(state.events).toEqual([{ kind: 'served', plate: 0, ticket: 2, result: 'perfect', cents: 600 }]);
        expect(flashOn(state.tickets[2], state.time)).toBe(false);
        state = wait(state, 3);
        expect([state.served, state.unpaid]).toEqual([1, 0]);
    });

    it('makes about that share of New Yorkers, always TO GO, and never orders raw eggs or burnt bread', () => {
        let state = start(newBreakfast(42, { level: 5, day: 'weekend' }));
        const seen: Ticket[] = [];
        for (let i = 0; i < 2000; i++) {
            state = { ...state, plates: [{ ...EMPTY_PLATE, egg: 'easy' }, EMPTY_PLATE, EMPTY_PLATE], over: false, time: 0 };
            state = drop(pickUp(state, t({ kind: 'plate', index: 0 })), t({ kind: 'pass' }));
            const served = state.events[0] as { ticket: number };
            state = update(state, 2000);
            seen.push(state.tickets[served.ticket]);
        }
        const newYorkers = seen.filter((tk) => tk.newYorker);
        expect(newYorkers.length / seen.length).toBeGreaterThan(0.29);
        expect(newYorkers.length / seen.length).toBeLessThan(0.38);
        expect(newYorkers.every((tk) => tk.where === 'TO GO')).toBe(true);
        expect(seen.filter((tk) => !tk.newYorker).some((tk) => tk.where === 'TO GO')).toBe(false);
        expect(seen.some((tk) => (tk.egg as string) === 'raw' || tk.bread.level === 'burnt')).toBe(false);
    });
});

describe('hit testing', () => {
    it('grows small boxes to 24 game pixels around their center', () => {
        expect(grow({ x: 10, y: 10, width: 14, height: 32 })).toEqual({ x: 5, y: 10, width: 24, height: 32 });
    });

    it('reaches the bacon pack and a lever outside their drawn boxes', () => {
        const state = drop(pickUp(running(), t({ kind: 'loaf', bread: 'pumpernickel' })), t({ kind: 'slot', index: 0 }));
        expect(pickTarget(pressCandidates(state), 236, 86)).toEqual({ kind: 'baconPack' });
        expect(pickTarget(pressCandidates(state), 356, 160)).toEqual({ kind: 'lever', index: 0 });
    });

    it('lays out the griddle shelf as sausage, bacon, eggs from left to right', () => {
        expect(pickTarget(pressCandidates(running()), 180, 94)).toEqual({ kind: 'sausageTray' });
        expect(pickTarget(pressCandidates(running()), 236, 94)).toEqual({ kind: 'baconPack' });
        expect(pickTarget(pressCandidates(running()), 292, 94)).toEqual({ kind: 'carton' });
    });

    it('gives each loaf its whole share of the bread shelf, down to the toaster', () => {
        expect(pickTarget(pressCandidates(running()), 339, 75)).toEqual({ kind: 'loaf', bread: 'white' });
        expect(pickTarget(pressCandidates(running()), 400, 116)).toEqual({ kind: 'loaf', bread: 'wheat' });
        expect(pickTarget(pressCandidates(running()), 475, 100)).toEqual({ kind: 'loaf', bread: 'pumpernickel' });
    });

    it('lets a slice that is down be popped from anywhere on its toaster column', () => {
        const state = drop(pickUp(running(), t({ kind: 'loaf', bread: 'white' })), t({ kind: 'slot', index: 1 }));
        expect(pickTarget(pressCandidates(state), 377, 119)).toEqual({ kind: 'lever', index: 1 });
        expect(pickTarget(pressCandidates(state), 404, 189)).toEqual({ kind: 'lever', index: 1 });
    });

    it('splits a popped slice\'s column: the top takes the slice, the bottom pushes the lever', () => {
        const down = drop(pickUp(running(), t({ kind: 'loaf', bread: 'white' })), t({ kind: 'slot', index: 1 }));
        const up = tap(down, t({ kind: 'lever', index: 1 }));
        expect(pickTarget(pressCandidates(up), 390, 120)).toEqual({ kind: 'slot', index: 1 });
        expect(pickTarget(pressCandidates(up), 390, 185)).toEqual({ kind: 'lever', index: 1 });
    });

    it('drops bread anywhere on an empty toaster column', () => {
        const held = pickUp(running(), t({ kind: 'loaf', bread: 'wheat' }));
        expect(pickTarget(dropCandidates(held), 440, 185)).toEqual({ kind: 'slot', index: 3 });
    });

    it('reaches the trash can across the open counter between the plates and QUIT', () => {
        expect(pickTarget(pressCandidates(running()), 320, 205)).toEqual({ kind: 'trash' });
        expect(pickTarget(pressCandidates(running()), 394, 268)).toEqual({ kind: 'trash' });
    });

    it('serves a plate let go on the pass, just above it, or past the edge of the game', () => {
        const state = pickUp({ ...running(), plates: [EMPTY_PLATE, perfectPlate, EMPTY_PLATE] }, t({ kind: 'plate', index: 1 }));
        for (const [x, y] of [[150, 258], [150, 242], [310, 258], [150, 275], [150, 460], [-20, 258]]) {
            expect(pickTarget(dropCandidates(state), x, y)).toEqual({ kind: 'pass' });
        }
        expect(pickTarget(dropCandidates(state), 150, 228)).toEqual({ kind: 'plate', index: 1 });
        expect(pickTarget(dropCandidates(state), 150, 239)).toEqual({ kind: 'plate', index: 1 });
        expect(pickTarget(dropCandidates(state), 320, 258)).toEqual({ kind: 'trash' });
    });

    it('takes a press or a drop a little outside each plate, up to its neighbors', () => {
        const state = running();
        const held: BreakfastState = { ...state, held: { cat: 'egg', born: 0, from: 0 } };
        for (const candidates of [pressCandidates(state), dropCandidates(held)]) {
            for (const [x, y, index] of [[2, 215, 0], [60, 193, 0], [60, 238, 0], [108, 215, 0], [110, 215, 1], [212, 215, 2], [316, 215, 2]]) {
                expect(pickTarget(candidates, x, y)).toEqual({ kind: 'plate', index });
            }
            expect(pickTarget(candidates, 319, 215)).toEqual({ kind: 'trash' });
        }
    });

    it('plates food let go anywhere in a plate\'s hit box, unless that kind of food is already on it', () => {
        const foods: [keyof Plate, Held][] = [
            ['egg', { cat: 'egg', born: 0, from: 0 }],
            ['meat', { cat: 'meat', kind: 'bacon', born: 0, from: 0 }],
            ['meat', { cat: 'meat', kind: 'sausage', born: 0, from: 0 }],
            ['bread', { cat: 'bread', bread: 'white', level: 'toasted', from: 0 }],
            ['fries', { cat: 'fries', born: 0, from: 0 }]
        ];
        const missed: string[] = [];
        for (const [part, held] of foods) {
            for (const index of [0, 1, 2]) {
                const box = plateHitBox(index);
                // The plate has everything but this food, or only this food.
                const open = { ...running(), held, plates: [0, 1, 2].map(() => ({ ...perfectPlate, [part]: null })) };
                const taken = { ...running(), held, plates: [0, 1, 2].map(() => ({ ...EMPTY_PLATE, [part]: perfectPlate[part] })) };
                for (let x = box.x; x < box.x + box.width; x++) {
                    for (let y = box.y; y < box.y + box.height; y++) {
                        const plated = drop(open, pickTarget(dropCandidates(open), x, y)).plates[index][part] !== null;
                        const refused = pickTarget(dropCandidates(taken), x, y) === null;
                        if (!plated || !refused) {
                            missed.push(`${held.cat} on plate ${index} at ${x}, ${y}`);
                        }
                    }
                }
            }
        }
        expect(missed).toEqual([]);
    });

    it('picks the closest meat row when grown boxes overlap', () => {
        let state = running();
        for (let i = 0; i < 4; i++) {
            state = pickUp(state, t({ kind: 'baconPack' }));
        }
        expect(pickTarget(pressCandidates(state), 180, 126)).toEqual({ kind: 'meat', index: 0 });
        expect(pickTarget(pressCandidates(state), 180, 140)).toEqual({ kind: 'meat', index: 1 });
        expect(pickTarget(pressCandidates(state), 180, 168)).toEqual({ kind: 'meat', index: 3 });
    });
});

describe('a good player', () => {
    // Cooks every plate to order with perfect timing and serves it as soon as it is ready, one plate at a time.
    it('earns a plausible amount in a 3-minute shift', () => {
        let state = start(newBreakfast(7, { level: 3 }));
        let plateIndex = 0;

        while (!state.over) {
            const ticketNow = state.tickets[plateIndex];
            if (state.stamps[plateIndex] || ticketNow.leaving !== null) {
                plateIndex = (plateIndex + 1) % 3;
                state = wait(state, 0.1);
                continue;
            }
            const eggSec = { easy: 12, medium: 22, hard: 32 }[ticketNow.egg];
            const meatSec = ticketNow.meat.kind === 'bacon' ? 10 : 12;
            state = pickUp(state, t({ kind: 'carton' }));
            state = pickUp(state, t({ kind: ticketNow.meat.kind === 'bacon' ? 'baconPack' : 'sausageTray' }));
            state = drop(pickUp(state, t({ kind: 'potatoes' })), t({ kind: 'basket', index: 0 }));
            state = drop(pickUp(state, t({ kind: 'loaf', bread: ticketNow.bread.kind })), ticketNow.bread.level === 'toasted' ? t({ kind: 'slot', index: 0 }) : t({ kind: 'plate', index: plateIndex }));
            for (let second = 1; second <= 32 && !state.over; second++) {
                state = wait(state, 1);
                if (second === 10 && state.slots[0]) {
                    state = drop(pickUp(tap(state, t({ kind: 'lever', index: 0 })), t({ kind: 'slot', index: 0 })), t({ kind: 'plate', index: plateIndex }));
                }
                if (second === 12 && state.baskets[0]) {
                    state = drop(pickUp(state, t({ kind: 'basket', index: 0 })), t({ kind: 'plate', index: plateIndex }));
                }
                if (second === meatSec) {
                    state = drop(pickUp(state, t({ kind: 'meat', index: 0 })), t({ kind: 'plate', index: plateIndex }));
                }
                if (second === eggSec) {
                    state = drop(pickUp(state, t({ kind: 'egg', index: 0 })), t({ kind: 'plate', index: plateIndex }));
                }
            }
            if (!state.over) {
                state = drop(pickUp(state, t({ kind: 'plate', index: plateIndex })), t({ kind: 'pass' }));
                plateIndex = (plateIndex + 1) % 3;
            }
        }

        // One plate at a time takes up to 32 s (an over-hard egg), so this slow, careful player serves about 6.
        expect(state.served).toBeGreaterThanOrEqual(4);
        expect(shiftPay(state)).toBeGreaterThan(1500);
    });
});

describe('a slice popped up early', () => {
    it('picks up where it left off when pushed back down', () => {
        const lever: Target = { kind: 'lever', index: 0 };
        let state = start(newBreakfast(1));
        state = drop(pickUp(state, { kind: 'loaf', bread: 'white' }), { kind: 'slot', index: 0 });
        state = wait(state, 6);
        state = wait(tap(state, lever), 5);
        state = wait(tap(state, lever), 3);
        expect(slotLevel(state, state.slots[0]!)).toBe('toasted');
    });
});

describe('the ticket rail', () => {
    it('keeps the longest wait on the left for a whole shift', () => {
        let state = start(newBreakfast(3, { level: 5, day: 'weekend' }));
        for (let i = 0; i < 1790; i++) {
            state = update(state, 100);
            if (i % 70 === 0) {
                state = { ...state, plates: [{ ...EMPTY_PLATE, egg: 'easy' }, EMPTY_PLATE, EMPTY_PLATE] };
                state = drop(pickUp(state, { kind: 'plate', index: 0 }), { kind: 'pass' });
            }
            const numbers = state.tickets.map((each) => each.number);
            expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
            expect([state.tickets.length, state.stamps.length]).toEqual([3, 3]);
        }
    });

    it('moves on correctly when two tickets leave in the same frame', () => {
        const stamp = { result: 'perfect' as const, cents: 0, until: 1 };
        const state = wait({ ...start(newBreakfast(1, { level: 2 })), stamps: [stamp, stamp, null] }, 1.1);
        expect(state.tickets.map((each) => each.number)).toEqual([23, 24, 25]);
        expect(state.stamps).toEqual([null, null, null]);
    });
});

describe('levels', () => {
    // Serves a plate that earns `result` on the first open ticket, then waits for its ticket to go.
    function serveOne(state: BreakfastState, result: 'perfect' | 'small' | 'noTip'): BreakfastState {
        const { egg, meat, bread } = state.tickets[0];
        const plate: Plate = { egg: result === 'small' ? 'raw' : egg, meat, bread, fries: result === 'noTip' ? 'burnt' : 'golden' };
        const only = { ...state, plates: [plate, EMPTY_PLATE, EMPTY_PLATE], tickets: state.tickets.map((each) => ({ ...each, born: state.time })) };
        return drop(pickUp(only, t({ kind: 'plate', index: 0 })), t({ kind: 'pass' }));
    }
    const serveAll = (state: BreakfastState, results: ('perfect' | 'small' | 'noTip')[]) =>
        results.reduce((now, result) => wait(serveOne(now, result), 1.7), state);

    it('orders every slice toasted, at every level', () => {
        for (let level = 1; level <= BREAKFAST.levels.length; level++) {
            for (let seed = 0; seed < 40; seed++) {
                expect(newBreakfast(seed, { level }).tickets.every((each) => each.bread.level === 'toasted')).toBe(true);
            }
        }
    });

    it('starts with two tickets, over easy eggs, and white and wheat toast', () => {
        for (let seed = 0; seed < 40; seed++) {
            const { tickets, stamps } = newBreakfast(seed);
            expect([tickets.length, stamps.length]).toEqual([2, 2]);
            expect(tickets.every((each) => each.egg === 'easy' && each.bread.kind !== 'pumpernickel')).toBe(true);
        }
    });

    it.each([
        [2, 3, ['easy', 'medium'], ['wheat', 'white']],
        [3, 3, ['easy', 'hard', 'medium'], ['pumpernickel', 'wheat', 'white']],
        [4, 3, ['easy', 'hard', 'medium'], ['pumpernickel', 'wheat', 'white']],
        [5, 3, ['easy', 'hard', 'medium'], ['pumpernickel', 'wheat', 'white']]
    ])('level %i has %i tickets and orders %j on %j', (level, count, eggs, breads) => {
        const seen = Array.from({ length: 80 }, (_unused, seed) => newBreakfast(seed, { level }).tickets);
        expect(seen.every((tickets) => tickets.length === count)).toBe(true);
        expect([...new Set(seen.flat().map((each) => each.egg))].sort()).toEqual(eggs);
        expect([...new Set(seen.flat().map((each) => each.bread.kind))].sort()).toEqual(breads);
    });

    it('goes up after 3 tipped plates in a row, and the third ticket comes at once', () => {
        let state = serveAll(start(newBreakfast(1)), ['perfect', 'small']);
        expect([state.level, state.tipsInARow, state.tickets.length]).toEqual([1, 2, 2]);
        state = serveOne(state, 'perfect');
        expect(state.events).toContainEqual({ kind: 'levelUp', level: 2 });
        expect([state.level, state.tipsInARow, state.tickets.length, state.stamps.length]).toEqual([2, 0, 3, 3]);
    });

    it('starts the row again after a plate without a tip or a walk-out, and never goes down', () => {
        let state = serveAll(start(newBreakfast(1, { level: 2 })), ['perfect', 'perfect', 'noTip', 'perfect', 'perfect']);
        expect([state.level, state.tipsInARow]).toEqual([2, 2]);
        state = { ...state, tickets: [{ ...state.tickets[0], newYorker: true, leaving: state.time - 5 }, ...state.tickets.slice(1)] };
        expect(wait(state, 0.1)).toMatchObject({ level: 2, tipsInARow: 0, unpaid: 1 });
    });

    it('gives regulars 45 s and New Yorkers 35 s from level 4, and before that only New Yorkers 40 s', () => {
        const patience = (level: number) => {
            const seen = Array.from({ length: 80 }, (_unused, seed) => newBreakfast(seed, { level, day: 'weekend' }).tickets).flat();
            return [false, true].map((ny) => [...new Set(seen.filter((each) => each.newYorker === ny).map((each) => each.patienceSec))]);
        };
        expect([1, 2, 3, 4, 5].map(patience)).toEqual([[[null], [40]], [[null], [40]], [[null], [40]], [[45], [35]], [[45], [35]]]);
    });

    it('has a regular flash at 45 s and walk out at 50 s from level 4', () => {
        const regular = ticket({ patienceSec: 45 });
        const state = { ...start(newBreakfast(1, { level: 4 })), tickets: [regular, regular, regular] };
        expect(wait(state, 44.9).tickets[0].leaving).toBeNull();
        expect(wait(state, 45.1).tickets[0].leaving).not.toBeNull();
        expect(wait(state, 49.8).unpaid).toBe(0);
        expect(wait(state, 50.2).unpaid).toBe(3);
    });

    it('leaves customers who are already waiting as patient as they were when level 4 comes', () => {
        const state = serveAll(wait(start(newBreakfast(1, { level: 3, tipsInARow: 2 })), 60), ['perfect']);
        expect(state.level).toBe(4);
        const regulars = state.tickets.filter((each) => !each.newYorker).map((each) => each.patienceSec);
        expect(regulars).toContain(null);
        expect(state.tickets.at(-1)?.patienceSec).not.toBeNull();
    });

    it('counts every tipped plate over the shift, at the top level too', () => {
        const from = (level: number) => wait(start(newBreakfast(1, { level })), 60);
        expect(serveAll(from(3), ['perfect', 'small', 'noTip']).tipped).toBe(2);
        expect(serveAll(from(5), ['perfect']).tipped).toBe(1);
    });

    it('stops at level 5, and reads a broken saved level safely', () => {
        expect(serveAll(start(newBreakfast(1, { level: 5 })), ['perfect', 'perfect', 'perfect', 'perfect']).level).toBe(5);
        expect(newBreakfast(1, { level: 99, tipsInARow: 9 })).toMatchObject({ level: 5, tipsInARow: 2 });
        expect(newBreakfast(1, { level: Number.NaN })).toMatchObject({ level: 1 });
    });
});
