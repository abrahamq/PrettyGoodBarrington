// The Breakfast Rush practice order, played before the first real shift. No Phaser here.
// One ticket hangs on the rail and the player cooks it for real, one step at a time. nextStep() reads the kitchen
// and says what comes next, so the lesson can't get out of step with what the player did. Each kind of food starts
// with a pop-up of how it looks from raw to burnt.
// Everything goes on the heat first, then onto the plate. The first bacon burns the moment the egg is picked
// up, to teach the trash can; all other food waits when it is ready.
import { BREAKFAST } from '../data/breakfast.ts';
import {
    eggStage, friesStage, meatStage, newBreakfast, slotLevel, update,
    type BreakfastState, type Target
} from './breakfast.ts';
import type { Candidate } from './breakfastTargets.ts';

export type Lesson = 'toast' | 'egg' | 'meat' | 'fries';
// What the player has done: the pop-ups closed, and the burnt bacon thrown away.
export type Learned = Lesson | 'trash';
export const LESSONS: readonly Lesson[] = ['toast', 'egg', 'meat', 'fries'];

export type TutorialStep =
    // A pop-up of the food's stages. The kitchen waits until it is closed.
    | { kind: 'card'; lesson: Lesson }
    // Press `from`; with `to`, drag it there.
    | { kind: 'do'; lesson: Lesson | 'serve'; from: Target; to: Target | null; text: readonly string[] }
    // Nothing to do until this food is ready. One line of text leaves room for a picture of what to wait for.
    | { kind: 'wait'; lesson: Lesson; watch: Target; text: readonly string[] }
    | { kind: 'served' };

// How long ready food stays in the good part of its range: its age loops over the last `loop` seconds before `at`.
const HOLD = { toast: 11, egg: 13, bacon: 11, fries: 13, loop: 2 };
// The practice has no time limit, so the clock is wound back before the shift's end can come.
const REWIND_SEC = 60;
// Practice food cooks this much faster than in a shift.
const SPEED = 2.5;
// The toast stops just short of smoking until all the food is on, then smokes at once.
const TOAST_PAUSE_SEC = BREAKFAST.toast.toasted - 1;

export function newTutorial(): BreakfastState {
    const state = newBreakfast(1, 0);
    return {
        ...state,
        running: true,
        tickets: [{
            number: 1, where: 'TABLE 1', newYorker: false, born: 0, leaving: null,
            egg: 'easy', meat: { kind: 'bacon', stage: 'crispy' }, bread: { kind: 'white', level: 'toasted' }
        }],
        stamps: [null]
    };
}

export function nextStep(state: BreakfastState, learned: ReadonlySet<Learned>): TutorialStep {
    if (state.served + state.unpaid > 0) {
        return { kind: 'served' };
    }
    const plate = state.plates[0];
    const plated: Record<Lesson, boolean> = {
        toast: plate.bread !== null, egg: plate.egg !== null, meat: plate.meat !== null, fries: plate.fries !== null
    };

    // First everything goes on the heat. Bacon that went in the trash starts over here.
    for (const lesson of LESSONS) {
        if (!plated[lesson] && !cookingStep(state, lesson, learned)) {
            const again = lesson === 'meat' && learned.has('trash');
            return learned.has(lesson)
                ? { kind: 'do', lesson, ...START[lesson], ...(again ? { text: ['TAP THE BACON', 'TO TRY AGAIN'] } : {}) }
                : { kind: 'card', lesson };
        }
    }

    // Then onto the plate, one at a time. The new bacon needs a moment, so the home fries go before it.
    const order: Lesson[] = learned.has('trash') ? ['toast', 'egg', 'fries', 'meat'] : ['toast', 'egg', 'meat', 'fries'];
    const next = order.find((lesson) => !plated[lesson]);
    return (next && cookingStep(state, next, learned))
        ?? { kind: 'do', lesson: 'serve', from: PLATE, to: { kind: 'pass' }, text: ['ORDER UP! DRAG THE', 'PLATE DOWN TO SERVE'] };
}

// The step for food that is already cooking or in the hand, or null when it hasn't been started.
function cookingStep(state: BreakfastState, lesson: Lesson, learned: ReadonlySet<Learned>): TutorialStep | null {
    const { held } = state;
    switch (lesson) {
        case 'toast': {
            const index = state.slots.findIndex((each) => each !== null);
            const slot = state.slots[index];
            if (slot?.down) {
                const lever: Target = { kind: 'lever', index };
                return slotLevel(state, slot) === 'plain'
                    ? { kind: 'wait', lesson, watch: lever, text: ['WAIT FOR WHITE SMOKE'] }
                    : { kind: 'do', lesson, from: lever, to: null, text: ['WHITE SMOKE = TOASTED!', 'TAP TO POP IT UP'] };
            }
            return slot || (held?.cat === 'bread' && held.level !== 'plain')
                ? { kind: 'do', lesson, from: { kind: 'slot', index }, to: PLATE, text: ['DRAG THE TOAST', 'TO THE PLATE'] }
                : null;
        }
        case 'egg': {
            const index = state.eggs.findIndex((each) => each !== null);
            const egg = state.eggs[index];
            const from: Target = { kind: 'egg', index };
            if (!egg && held?.cat !== 'egg') {
                return null;
            }
            return egg && eggStage(state.time - egg.born) === 'raw'
                ? { kind: 'wait', lesson, watch: from, text: ['WAIT TIL IT\'S WHITE'] }
                : { kind: 'do', lesson, from, to: PLATE, text: ['THE EGG IS EASY!', 'DRAG IT TO THE PLATE'] };
        }
        case 'meat': {
            const index = state.meats.findIndex((each) => each !== null);
            const meat = state.meats[index];
            const from: Target = { kind: 'meat', index };
            if (!meat && held?.cat !== 'meat') {
                return null;
            }
            const stage = meat && meatStage(meat.kind, state.time - meat.born);
            if (!learned.has('trash')) {
                return { kind: 'do', lesson, from, to: { kind: 'trash' }, text: ['OH NO, BACON BURNT!', 'DRAG IT TO THE TRASH'] };
            }
            return stage === 'raw'
                ? { kind: 'wait', lesson, watch: from, text: ['WAIT FOR THE SIZZLE'] }
                : { kind: 'do', lesson, from, to: PLATE, text: ['SIZZLING = COOKED!', 'DRAG IT TO THE PLATE'] };
        }
        case 'fries': {
            const index = state.baskets.findIndex((each) => each !== null);
            const basket = state.baskets[index];
            const from: Target = { kind: 'basket', index };
            if (!basket && held?.cat !== 'fries') {
                return null;
            }
            return basket && friesStage(state.time - basket.born) === 'raw'
                ? { kind: 'wait', lesson, watch: from, text: ['WAIT TIL THEY\'RE GOLDEN'] }
                : { kind: 'do', lesson, from, to: PLATE, text: ['THE FRIES ARE GOLDEN!', 'DRAG TO THE PLATE'] };
        }
    }
}

const PLATE: Target = { kind: 'plate', index: 0 };
const START: Record<Lesson, { from: Target; to: Target | null; text: readonly string[] }> = {
    toast: { from: { kind: 'loaf', bread: 'white' }, to: { kind: 'slot', index: 0 }, text: ['PUT TOAST', 'INTO TOASTER'] },
    egg: { from: { kind: 'carton' }, to: null, text: ['TAP THE EGGS TO PUT', 'ONE ON THE GRILL'] },
    meat: { from: { kind: 'baconPack' }, to: null, text: ['TAP THE BACON TO PUT', 'ONE ON THE GRILL'] },
    fries: { from: { kind: 'potatoes' }, to: { kind: 'basket', index: 0 }, text: ['PUT POTATOES', 'INTO THE FRYER'] }
};

// Keeps only the thing this step asks for, so a stray press can't spoil the practice order.
// Any toaster slot or fry basket is fine to drop on; the plate must be the circled one.
export function allowed(candidates: Candidate[], target: Target | null): Candidate[] {
    return candidates.filter(({ target: other }) => {
        if (!target || other.kind !== target.kind) {
            return false;
        }
        if (target.kind === 'slot' || target.kind === 'basket') {
            return true;
        }
        if (target.kind === 'loaf') {
            return other.kind === 'loaf' && other.bread === target.bread;
        }
        return !('index' in target) || ('index' in other && other.index === target.index);
    });
}

// Runs the kitchen clock, holding ready food at its best. No waiting once all the food
// is on: the toast smokes and the egg is ready at once. The first bacon burns at once when the egg is picked up.
export function updateTutorial(before: BreakfastState, deltaMs: number, learned: ReadonlySet<Learned>): BreakfastState {
    const served = before.served + before.unpaid > 0;
    const cookMs = served ? deltaMs : deltaMs * SPEED;
    const firstBacon = !learned.has('trash');
    const allOn = LESSONS.every((lesson) => learned.has(lesson)) && (before.plates[0].fries !== null
        || before.held?.cat === 'fries' || before.baskets.some((basket) => basket !== null));
    const burnt = firstBacon && (before.held?.cat === 'egg' || before.plates[0].egg !== null);
    let state = update(before, cookMs);
    if (state.time >= REWIND_SEC) {
        state = rewind(state, REWIND_SEC);
    }
    const hold = <T extends { born: number }>(item: T, at: number): T =>
        state.time - item.born > at ? { ...item, born: item.born + HOLD.loop } : item;
    const atLeast = <T extends { born: number }>(item: T, seconds: number): T => ({ ...item, born: Math.min(item.born, state.time - seconds) });
    const { held } = state;

    return {
        ...state,
        eggs: state.eggs.map((egg) => egg && hold(allOn ? atLeast(egg, BREAKFAST.egg.easy) : egg, HOLD.egg)),
        meats: state.meats.map((meat) => meat && (burnt ? atLeast(meat, BREAKFAST.bacon.burnt) : hold(meat, HOLD.bacon))),
        baskets: state.baskets.map((basket) => basket && hold(basket, HOLD.fries)),
        slots: state.slots.map((slot) => {
            if (!slot?.down) {
                return slot;
            }
            return allOn ? hold(atLeast(slot, BREAKFAST.toast.toasted), HOLD.toast) : { ...slot, born: Math.max(slot.born, state.time - TOAST_PAUSE_SEC) };
        }),
        held: held && 'born' in held && !(firstBacon && held.cat === 'meat') ? hold(held, held.cat === 'meat' ? HOLD.bacon : HOLD.egg) : held
    };
}

function rewind(state: BreakfastState, seconds: number): BreakfastState {
    const back = <T extends { born: number }>(item: T): T => ({ ...item, born: item.born - seconds });
    const { held } = state;
    return {
        ...state,
        time: state.time - seconds,
        tickets: state.tickets.map(back),
        stamps: state.stamps.map((stamp) => stamp && { ...stamp, until: stamp.until - seconds }),
        eggs: state.eggs.map((egg) => egg && back(egg)),
        meats: state.meats.map((meat) => meat && back(meat)),
        baskets: state.baskets.map((basket) => basket && back(basket)),
        slots: state.slots.map((slot) => (slot?.down ? back(slot) : slot)),
        held: held && 'born' in held ? back(held) : held
    };
}
