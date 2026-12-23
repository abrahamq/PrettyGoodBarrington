// The Breakfast Rush practice order, played before the first real shift. No Phaser here.
// One ticket hangs on the rail and the player cooks it for real, one step at a time. nextStep() reads the kitchen
// and says what comes next, so the lesson can't get out of step with what the player did. Each kind of food starts
// with a pop-up of how it looks from raw to burnt. Practice food waits when it is ready: it never burns.
import {
    eggStage, friesStage, meatStage, newBreakfast, slotLevel, update,
    type BreakfastState, type Target
} from './breakfast.ts';
import type { Candidate } from './breakfastTargets.ts';

export type Lesson = 'toast' | 'egg' | 'meat' | 'fries';
export const LESSONS: readonly Lesson[] = ['toast', 'egg', 'meat', 'fries'];

export type TutorialStep =
    // A pop-up of the food's stages. The kitchen waits until it is closed.
    | { kind: 'card'; lesson: Lesson }
    // Press `from`; with `to`, drag it there.
    | { kind: 'do'; lesson: Lesson | 'serve'; from: Target; to: Target | null; text: readonly string[] }
    // Nothing to do until this food is ready.
    | { kind: 'wait'; lesson: Lesson; watch: Target }
    | { kind: 'served' };

// How long ready food stays in the good part of its range: its age loops over the last `loop` seconds before `at`.
const HOLD = { toast: 11, egg: 13, bacon: 11, fries: 13, loop: 2 };
// The practice has no time limit, so the clock is wound back before the shift's end can come.
const REWIND_SEC = 60;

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

export function nextStep(state: BreakfastState, seen: ReadonlySet<Lesson>): TutorialStep {
    if (state.served + state.unpaid > 0) {
        return { kind: 'served' };
    }
    const plate = state.plates[0];
    const held = state.held;
    const toPlate: Target = { kind: 'plate', index: 0 };
    const slot = state.slots.findIndex((s) => s !== null);
    const egg = state.eggs.findIndex((e) => e !== null);
    const meat = state.meats.findIndex((m) => m !== null);
    const basket = state.baskets.findIndex((b) => b !== null);

    // First everything goes on the heat.
    const started: Record<Lesson, boolean> = {
        toast: plate.bread !== null || slot >= 0 || (held?.cat === 'bread' && held.level !== 'plain'),
        egg: plate.egg !== null || egg >= 0 || held?.cat === 'egg',
        meat: plate.meat !== null || meat >= 0 || held?.cat === 'meat',
        fries: plate.fries !== null || basket >= 0 || held?.cat === 'fries'
    };
    for (const lesson of LESSONS) {
        if (!started[lesson]) {
            return seen.has(lesson) ? { kind: 'do', lesson, ...START[lesson] } : { kind: 'card', lesson };
        }
    }

    // Then whatever is ready goes on the plate. Food in the hand comes first.
    const finish: Record<Lesson, () => TutorialStep> = {
        toast: () => {
            const inSlot = slot >= 0 ? state.slots[slot] : null;
            if (inSlot?.down) {
                const lever: Target = { kind: 'lever', index: slot };
                return slotLevel(state, inSlot) === 'plain'
                    ? { kind: 'wait', lesson: 'toast', watch: lever }
                    : { kind: 'do', lesson: 'toast', from: lever, to: null, text: ['IT\'S TOASTED!', 'TAP TO POP IT UP'] };
            }
            return { kind: 'do', lesson: 'toast', from: { kind: 'slot', index: slot }, to: toPlate, text: ['DRAG THE TOAST', 'TO THE PLATE'] };
        },
        egg: () => {
            const from: Target = { kind: 'egg', index: egg };
            return egg >= 0 && eggStage(state.time - state.eggs[egg]!.born) === 'raw'
                ? { kind: 'wait', lesson: 'egg', watch: from }
                : { kind: 'do', lesson: 'egg', from, to: toPlate, text: ['THE EGG IS EASY!', 'DRAG IT TO THE PLATE'] };
        },
        meat: () => {
            const from: Target = { kind: 'meat', index: meat };
            const strip = meat >= 0 ? state.meats[meat] : null;
            return strip && meatStage(strip.kind, state.time - strip.born) === 'raw'
                ? { kind: 'wait', lesson: 'meat', watch: from }
                : { kind: 'do', lesson: 'meat', from, to: toPlate, text: ['THE BACON IS CRISPY!', 'DRAG IT TO THE PLATE'] };
        },
        fries: () => {
            const from: Target = { kind: 'basket', index: basket };
            return basket >= 0 && friesStage(state.time - state.baskets[basket]!.born) === 'raw'
                ? { kind: 'wait', lesson: 'fries', watch: from }
                : { kind: 'do', lesson: 'fries', from, to: toPlate, text: ['THE FRIES ARE GOLDEN!', 'DRAG TO THE PLATE'] };
        }
    };
    const onPlate: Record<Lesson, boolean> = {
        toast: plate.bread !== null, egg: plate.egg !== null, meat: plate.meat !== null, fries: plate.fries !== null
    };
    const inHand: Lesson | null = held?.cat === 'bread' ? 'toast' : held?.cat === 'egg' || held?.cat === 'meat' || held?.cat === 'fries' ? held.cat : null;
    const left = LESSONS.filter((lesson) => !onPlate[lesson]);
    const steps = (inHand ? [inHand] : left).map((lesson) => finish[lesson]());
    return steps.find((step) => step.kind === 'do') ?? steps[0]
        ?? { kind: 'do', lesson: 'serve', from: toPlate, to: { kind: 'pass' }, text: ['ORDER UP! DRAG THE', 'PLATE DOWN TO SERVE'] };
}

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

// Runs the kitchen clock, holding ready food at its best.
export function updateTutorial(before: BreakfastState, deltaMs: number): BreakfastState {
    let state = update(before, deltaMs);
    if (state.time >= REWIND_SEC) {
        state = rewind(state, REWIND_SEC);
    }
    const hold = <T extends { born: number }>(item: T, at: number): T =>
        state.time - item.born > at ? { ...item, born: item.born + HOLD.loop } : item;
    const { held } = state;

    return {
        ...state,
        eggs: state.eggs.map((egg) => egg && hold(egg, HOLD.egg)),
        meats: state.meats.map((meat) => meat && hold(meat, HOLD.bacon)),
        baskets: state.baskets.map((basket) => basket && hold(basket, HOLD.fries)),
        slots: state.slots.map((slot) => (slot?.down ? hold(slot, HOLD.toast) : slot)),
        held: held && 'born' in held ? hold(held, held.cat === 'meat' ? HOLD.bacon : HOLD.egg) : held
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
