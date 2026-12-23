// Checks the Breakfast Rush practice order: the steps and their order, and that nothing the player does breaks it.
import { describe, expect, it } from 'vitest';
import { drop, meatStage, pickUp, slotLevel, tap, taxiMarks, type BreakfastState, type Plate } from '../src/logic/breakfast.ts';
import { pressCandidates } from '../src/logic/breakfastTargets.ts';
import { allowed, newTutorial, nextStep, updateTutorial, type Learned } from '../src/logic/breakfastTutorial.ts';

function wait(state: BreakfastState, seconds: number, learned: ReadonlySet<Learned>): BreakfastState {
    let next = state;
    for (let i = 0; i < seconds * 10; i++) {
        next = updateTutorial(next, 100, learned);
    }
    return next;
}

// Does what each step says, waiting `slow` seconds before every move.
function play(slow: number): { log: string[]; state: BreakfastState } {
    const seen = new Set<Learned>();
    const log: string[] = [];
    let state = newTutorial();
    for (let i = 0; i < 500; i++) {
        const step = nextStep(state, seen);
        if (step.kind === 'served') {
            return { log, state };
        }
        if (step.kind === 'card') {
            log.push(`card ${step.lesson}`);
            seen.add(step.lesson);
        } else if (step.kind === 'wait') {
            state = wait(state, 0.5, seen);
        } else if (step.kind === 'do') {
            log.push(`${step.from.kind}${step.to ? ` > ${step.to.kind}` : ''}`);
            state = wait(state, slow, seen);
            expect(nextStep(state, seen).kind).toBe('do');
            if (step.from.kind === 'lever') {
                state = tap(state, step.from);
            } else {
                state = pickUp(state, step.from);
                state = step.to ? drop(wait(state, slow, seen), step.to) : state;
                if (step.to?.kind === 'trash') {
                    expect(state.events).toContainEqual({ kind: 'trash' });
                    seen.add('trash');
                }
            }
        }
    }
    throw new Error('the practice order never ended');
}

describe('practice order', () => {
    it('shows one ticket', () => {
        expect(newTutorial().tickets).toHaveLength(1);
    });

    it('puts everything on the heat, then plates it, with the burnt bacon in between', () => {
        expect(play(0).log).toEqual([
            'card toast', 'loaf > slot', 'card egg', 'carton', 'card meat', 'baconPack', 'card fries', 'potatoes > basket',
            'lever', 'slot > plate', 'egg > plate',
            'meat > trash', 'baconPack', 'basket > plate', 'meat > plate',
            'plate > pass'
        ]);
    });

    it.each([0.1, 1, 60])('has the toast smoking as soon as the potatoes are in, after %d seconds a move', (slow) => {
        const seen = new Set<Learned>(['toast', 'egg', 'meat', 'fries']);
        let state = drop(pickUp(newTutorial(), { kind: 'loaf', bread: 'white' }), { kind: 'slot', index: 0 });
        state = pickUp(wait(state, slow, seen), { kind: 'carton' });
        state = pickUp(wait(state, slow, seen), { kind: 'baconPack' });
        state = drop(pickUp(wait(state, slow, seen), { kind: 'potatoes' }), { kind: 'basket', index: 0 });
        expect(slotLevel(state, state.slots[0]!)).toBe('plain');
        state = wait(state, 0.1, seen);
        expect(slotLevel(state, state.slots[0]!)).toBe('toasted');

        // The bacon is still good until the egg is picked up.
        state = drop(pickUp(tap(state, { kind: 'lever', index: 0 }), { kind: 'slot', index: 0 }), { kind: 'plate', index: 0 });
        state = wait({ ...state, meats: [{ kind: 'bacon', born: state.time - 9 }, null, null, null] }, 2, seen);
        expect(meatStage('bacon', state.time - state.meats[0]!.born)).toBe('crispy');
        state = wait(pickUp(state, { kind: 'egg', index: 0 }), 0.1, seen);
        expect(meatStage('bacon', state.time - state.meats[0]!.born)).toBe('burnt');
    });

    it.each([0, 3, 25, 200])('ends in a perfect plate when every move takes %i seconds', (slow) => {
        const { log, state } = play(slow);
        expect(state.stamps[0]?.result).toBe('perfect');
        expect(log.at(-1)).toBe('plate > pass');
        expect(state.over).toBe(false);
    });

    it('goes back to the same step when a drag misses', () => {
        const seen = new Set<Learned>(['toast']);
        const state = newTutorial();
        const missed = drop(pickUp(state, { kind: 'loaf', bread: 'white' }), null);
        expect(nextStep(missed, seen)).toEqual(nextStep(state, seen));
    });

    it('answers only to the thing it asks for', () => {
        const targets = allowed(pressCandidates(newTutorial()), { kind: 'loaf', bread: 'white' }).map((c) => c.target);
        expect(targets).toEqual([{ kind: 'loaf', bread: 'white' }]);
        expect(allowed(pressCandidates(newTutorial()), null)).toEqual([]);
    });

    it('brings a New Yorker beside the first ticket, then over to the left, and waits for the pop-up', () => {
        let { state } = play(0);
        const learned = new Set<Learned>(['toast', 'egg', 'meat', 'fries', 'trash']);
        state = wait(state, 0.2, learned);
        expect(state.tickets.map((ticket) => ticket.newYorker)).toEqual([false, true]);
        state = wait(state, 90, learned);
        expect(state.tickets.map((ticket) => ticket.newYorker)).toEqual([true]);
        expect(nextStep(state, learned)).toEqual({ kind: 'card', lesson: 'newYorker' });
        expect(taxiMarks(state.tickets[0], state.time)).toBe(10);

        learned.add('newYorker');
        expect(nextStep(state, learned).kind).toBe('alone');
        // Served in time: on to the shift, with no new ticket.
        const plate: Plate = { egg: 'easy', meat: { kind: 'sausage', stage: 'browned' }, bread: { kind: 'wheat', level: 'toasted' }, fries: 'golden' };
        let served = { ...wait(state, 30, learned), plates: [plate, plate, plate] };
        served = drop(pickUp(served, { kind: 'plate', index: 1 }), { kind: 'pass' });
        expect(served.stamps[0]?.result).toBe('perfect');
        expect(nextStep(wait(served, 2, learned), learned).kind).toBe('over');
        // Not served: the walk-out also leads to the shift.
        const late = wait(state, 36, learned);
        expect(late.tickets[0].leaving).not.toBeNull();
        expect(nextStep(wait(late, 5, learned), learned).kind).toBe('over');
    });
});
