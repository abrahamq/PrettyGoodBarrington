// Checks the Breakfast Rush practice order: the steps and their order, and that nothing the player does breaks it.
import { describe, expect, it } from 'vitest';
import { drop, pickUp, tap, type BreakfastState } from '../src/logic/breakfast.ts';
import { pressCandidates } from '../src/logic/breakfastTargets.ts';
import { allowed, newTutorial, nextStep, updateTutorial, type Lesson } from '../src/logic/breakfastTutorial.ts';

function wait(state: BreakfastState, seconds: number): BreakfastState {
    let next = state;
    for (let i = 0; i < seconds * 10; i++) {
        next = updateTutorial(next, 100);
    }
    return next;
}

// Does what each step says, waiting `slow` seconds before every move.
function play(slow: number): { log: string[]; state: BreakfastState } {
    const seen = new Set<Lesson>();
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
            state = wait(state, 0.5);
        } else {
            log.push(`${step.from.kind}${step.to ? ` > ${step.to.kind}` : ''}`);
            state = wait(state, slow);
            expect(nextStep(state, seen).kind).toBe('do');
            if (step.from.kind === 'lever') {
                state = tap(state, step.from);
            } else {
                state = pickUp(state, step.from);
                state = step.to ? drop(wait(state, slow), step.to) : state;
            }
        }
    }
    throw new Error('the practice order never ended');
}

describe('practice order', () => {
    it('shows one ticket', () => {
        expect(newTutorial().tickets).toHaveLength(1);
    });

    it('teaches toast, eggs, meat, then fries, each with its pop-up first', () => {
        expect(play(0).log.slice(0, 8)).toEqual([
            'card toast', 'loaf > slot', 'card egg', 'carton', 'card meat', 'baconPack', 'card fries', 'potatoes > basket'
        ]);
    });

    it.each([0, 3, 25, 200])('ends in a perfect plate when every move takes %i seconds', (slow) => {
        const { log, state } = play(slow);
        expect(state.stamps[0]?.result).toBe('perfect');
        expect(log.at(-1)).toBe('plate > pass');
        expect(state.over).toBe(false);
    });

    it('goes back to the same step when a drag misses', () => {
        const seen = new Set<Lesson>(['toast']);
        const state = newTutorial();
        const missed = drop(pickUp(state, { kind: 'loaf', bread: 'white' }), null);
        expect(nextStep(missed, seen)).toEqual(nextStep(state, seen));
    });

    it('answers only to the thing it asks for', () => {
        const targets = allowed(pressCandidates(newTutorial()), { kind: 'loaf', bread: 'white' }).map((c) => c.target);
        expect(targets).toEqual([{ kind: 'loaf', bread: 'white' }]);
        expect(allowed(pressCandidates(newTutorial()), null)).toEqual([]);
    });
});
