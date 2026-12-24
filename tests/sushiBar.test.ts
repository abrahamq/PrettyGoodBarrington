// Checks Bizen's rules: the recipes, rolling, slicing, pay, levels, patience, and the lesson on the first shift.
import { describe, expect, it } from 'vitest';
import { RECIPES, SUSHI_BAR, type FillingId } from '../src/data/sushiBar.ts';
import {
    canRoll, cutAt, dismissCard, endLesson, hasFilling, newOrder, newSushiBar, recipesAt, rollTo, savedPerfectRolls, sliceWidths,
    sushiPlayerLevel, tapFilling, toggleBook, updateSushiBar, wrongFillings, type Order, type SushiBarState
} from '../src/logic/sushiBar.ts';

const FRAME = 1000 / 60;

function run(state: SushiBarState, ms: number): SushiBarState {
    let next = state;
    for (let t = 0; t < ms; t += FRAME) {
        next = updateSushiBar(next, FRAME);
    }
    return next;
}

function fill(state: SushiBarState, fillings: readonly FillingId[] = state.order.recipe.fillings): SushiBarState {
    return fillings.reduce(tapFilling, state);
}

function roll(state: SushiBarState, ms = 900): SushiBarState {
    let next = state;
    for (let t = FRAME; next.stage === 'fill' && t < ms + 100; t += FRAME) {
        next = updateSushiBar(rollTo(next, t / ms), FRAME);
    }
    return next;
}

function slice(state: SushiBarState, cuts = Array.from({ length: state.order.slices - 1 }, (_v, i) => (i + 1) / state.order.slices)): SushiBarState {
    return cuts.reduce(cutAt, state);
}

const make = (state: SushiBarState): SushiBarState => slice(roll(fill(state)));
const withOrder = (state: SushiBarState, order: Partial<Order>): SushiBarState => ({ ...state, order: { ...state.order, ...order } });
const regular = (state: SushiBarState) => withOrder(state, { newYorker: false, patienceMs: null });

describe('recipes and orders', () => {
    it('open three recipes at level 1, none at 2, and one at each level after that', () => {
        expect([1, 2, 3, 4, 5].map((level) => recipesAt(level).length)).toEqual([3, 3, 4, 5, 6]);
        expect(hasFilling(2, 'roe')).toBe(false);
        expect(hasFilling(3, 'roe')).toBe(true);
    });

    it('differ by at least one filling, so no roll can pass for another', () => {
        for (const a of RECIPES) {
            for (const b of RECIPES) {
                expect(wrongFillings(a, b.fillings) === 0).toBe(a === b);
            }
        }
    });

    it('ask for 4 slices at level 1, then 4, 6 or 8, and never the same roll twice in a row', () => {
        for (const [level, sizes] of [[1, [4]], [2, [4, 6, 8]], [5, [4, 6, 8]]] as const) {
            let seed = 3;
            let last: Order | undefined;
            const seen = new Set<number>();
            for (let i = 0; i < 300; i++) {
                let order: Order;
                [order, seed] = newOrder(seed, 'weekday', level, last?.recipe);
                expect(order.recipe).not.toBe(last?.recipe);
                expect(order.recipe.level).toBeLessThanOrEqual(level);
                seen.add(order.slices);
                last = order;
            }
            expect([...seen].sort()).toEqual(sizes);
        }
    });

    it('give New Yorkers a patience meter at every level, and regulars from level 4', () => {
        for (let level = 1; level <= 5; level++) {
            expect(newOrder(1, 'weekday', level, undefined, true)[0].patienceMs).toBe(10_000);
            expect(SUSHI_BAR.levels[level - 1].patienceMs.regular).toBe(level < 4 ? null : 15_000);
        }
    });
});

describe('fillings and the book', () => {
    it('lays a filling and takes it off again', () => {
        const one = tapFilling(newSushiBar(1), 'tuna');
        expect(one.fillings).toEqual(['tuna']);
        expect(tapFilling(one, 'tuna').fillings).toEqual([]);
    });

    it('closes the book at a tap on a filling, which still counts', () => {
        const open = toggleBook(newSushiBar(1));
        expect(open.bookOpen).toBe(true);
        expect(tapFilling(open, 'crab')).toMatchObject({ bookOpen: false, fillings: ['crab'] });
    });

    it('keeps the clock and the customer waiting while the book is open', () => {
        const open = toggleBook(withOrder(newSushiBar(1), { patienceMs: 10_000, patienceLeftMs: 10_000 }));
        const later = run(open, 1000);
        expect(later.shiftLeftMs).toBeLessThan(SUSHI_BAR.shiftMs - 900);
        expect(later.order.patienceLeftMs).toBeLessThan(9100);
    });

    it('holds four fillings at most, and none that the level does not have', () => {
        const four = fill(newSushiBar(1), ['cucumber', 'avocado', 'crab', 'tuna']);
        expect(tapFilling(four, 'salmon')).toMatchObject({ fillings: four.fillings, events: [{ kind: 'full' }] });
        expect(tapFilling(newSushiBar(1), 'roe').fillings).toEqual([]);
    });

    it('needs two fillings before the mat moves', () => {
        const one = tapFilling(newSushiBar(1), 'tuna');
        expect(canRoll(one)).toBe(false);
        expect(rollTo(one, 0.5).rolling.progress).toBe(0);
        expect(rollTo(tapFilling(one, 'crab'), 0.5).rolling.progress).toBe(0.5);
    });
});

describe('rolling', () => {
    const filled = fill(regular(newSushiBar(1)));

    it('goes straight to slicing at a steady speed', () => {
        for (const ms of [600, 900, 2000]) {
            expect(roll(filled, ms).stage, `${ms} ms`).toBe('slice');
        }
    });

    it('shows the card for a roll that is too fast or too slow, with the clock stopped', () => {
        const fast = roll(filled, 150);
        expect(fast.stage).toBe('badRoll');
        expect(updateSushiBar(fast, 500).shiftLeftMs).toBe(fast.shiftLeftMs);
        expect(dismissCard(fast).stage).toBe('slice');
        expect(run(fast, SUSHI_BAR.badRollMs + 50).stage).toBe('slice');

        const stopped = run(rollTo(filled, 0.4), 1200);
        const slow = updateSushiBar(rollTo(stopped, 1), FRAME);
        expect(slow.stage).toBe('badRoll');
    });

    it('catches a flick that is over in a frame', () => {
        expect(updateSushiBar(rollTo(filled, 1), FRAME).stage).toBe('badRoll');
    });

    it('never lets the mat slip back', () => {
        expect(rollTo(rollTo(filled, 0.6), 0.2).rolling.progress).toBe(0.6);
    });
});

describe('slicing and pay', () => {
    const ready = regular(newSushiBar(1));

    it('serves by itself after the last cut', () => {
        const rolled = roll(fill(ready));
        expect(slice(rolled, [0.25, 0.5]).stage).toBe('slice');
        expect(slice(rolled).stage).toBe('plate');
        expect(sliceWidths([0.25, 0.5, 0.75])).toEqual([0.25, 0.25, 0.25, 0.25]);
    });

    it('ignores a cut off the roll or on top of another', () => {
        const rolled = roll(fill(ready));
        expect(slice(rolled, [-0.1, 0.001, 0.5, 0.505, 1.2]).cuts).toEqual([0.5]);
    });

    it('pays $1.25 and a 50-cent tip for a perfect roll of any size', () => {
        for (const slices of [4, 6, 8]) {
            expect(make(withOrder(ready, { slices })).result).toMatchObject({ grade: 'perfect', payCents: 125, tipCents: 50 });
        }
    });

    it('tips 25 cents for a sloppy roll or uneven slices', () => {
        expect(slice(roll(fill(ready)), [0.1, 0.5, 0.75]).result).toMatchObject({ grade: 'sloppy', flaws: ['uneven'], payCents: 125, tipCents: 25 });
        expect(slice(dismissCard(roll(fill(ready), 150))).result).toMatchObject({ grade: 'sloppy', flaws: ['tooFast'], tipCents: 25 });
    });

    it('gives no tip for one wrong filling, and no pay for two', () => {
        const california = withOrder(ready, { recipe: RECIPES[0] });
        expect(slice(roll(fill(california, ['cucumber', 'avocado', 'tuna']))).result).toMatchObject({ grade: 'noTip', payCents: 125, tipCents: 0 });
        expect(slice(roll(fill(california, ['cucumber', 'avocado']))).result).toMatchObject({ grade: 'noTip' });
        expect(slice(roll(fill(california, ['cucumber', 'salmon', 'tuna']))).result).toMatchObject({ grade: 'noPay', payCents: 0, tipCents: 0 });
    });

    it('doubles the tip for a New Yorker, not the pay', () => {
        const order = { newYorker: true, patienceMs: 10_000, patienceLeftMs: 10_000 };
        expect(make(withOrder(ready, order)).result).toMatchObject({ payCents: 125, tipCents: 100 });
    });
});

describe('patience', () => {
    const waiting = withOrder(newSushiBar(1), { newYorker: true, patienceMs: 10_000, patienceLeftMs: 10_000 });

    it('lets a flashing ticket still be served, and then the customer walks out', () => {
        const flashing = run(waiting, 11_000);
        expect(flashing).toMatchObject({ stage: 'fill' });
        expect(make(flashing).result?.payCents).toBe(125);
        expect(run(waiting, 15_100)).toMatchObject({ stage: 'walkedOut', payCents: 0 });
        expect(run(waiting, 16_500).stage).toBe('fill');
    });
});

describe('levels', () => {
    it('go up after 6 perfect rolls, in a row or not, and carry the count between shifts', () => {
        let state = newSushiBar(5, { perfects: 4 });
        state = run(make(regular(state)), SUSHI_BAR.plateMs + 50);
        expect(state).toMatchObject({ level: 1, perfects: 5 });
        state = run(slice(roll(fill(regular(state))), [0.1, 0.5, 0.75]), SUSHI_BAR.plateMs + 50);
        expect(state).toMatchObject({ level: 1, perfects: 5 });
        state = run(make(regular(state)), SUSHI_BAR.plateMs + 50);
        expect(state).toMatchObject({ level: 2, perfects: 0, stage: 'levelUp', bookNews: false });
        expect(run(state, SUSHI_BAR.levelUpMs + 50).stage).toBe('fill');
    });

    it('stop at the top', () => {
        expect(make(regular(newSushiBar(5, { level: 5 }))).perfects).toBe(0);
        expect([0, 3, 9, NaN].map(sushiPlayerLevel)).toEqual([1, 3, 5, 1]);
        expect([-1, 3, 9].map(savedPerfectRolls)).toEqual([0, 3, 5]);
    });
});

describe('the shift', () => {
    it('lasts 2 minutes, and the roll on the mat can still be finished', () => {
        const late = run(regular(newSushiBar(1)), 121_000);
        expect(late).toMatchObject({ stage: 'fill', shiftLeftMs: 0 });
        expect(run(make(late), SUSHI_BAR.plateMs + 50)).toMatchObject({ stage: 'done', served: 1, payCents: 175 });
    });
});

describe('the lesson', () => {
    const first = newSushiBar(1, { lesson: true });

    it('goes from the book to the fillings, the mat and the knife with the clock stopped', () => {
        expect(first).toMatchObject({ lesson: 'book', order: { slices: 4, newYorker: false, recipe: { id: 'california' } } });
        const one = tapFilling(toggleBook(first), 'cucumber');
        expect(one.lesson).toBe('fill');
        expect(canRoll(tapFilling(one, 'avocado'))).toBe(false);
        const filled = fill(one, ['avocado', 'crab']);
        expect(filled.lesson).toBe('roll');
        expect(tapFilling(filled, 'tuna').lesson).toBe('fill');
        const rolled = roll(filled);
        expect(rolled).toMatchObject({ stage: 'slice', lesson: 'slice', shiftLeftMs: SUSHI_BAR.shiftMs });
    });

    it('gives a bad roll another try', () => {
        const again = dismissCard(roll(fill(first), 150));
        expect(again).toMatchObject({ stage: 'fill', lesson: 'roll', rolling: { progress: 0, fastMs: 0 } });
        expect(again.fillings).toHaveLength(3);
    });

    it('brings in a New Yorker, who waits until the message is read', () => {
        const next = run(make(first), SUSHI_BAR.plateMs + 3000);
        expect(next).toMatchObject({ lesson: 'newYorker', stage: 'fill', order: { newYorker: true, patienceLeftMs: 10_000 } });
        expect(tapFilling(next, 'tuna').fillings).toEqual([]);
        expect(run(endLesson(next), 1000).shiftLeftMs).toBeLessThan(SUSHI_BAR.shiftMs);
    });
});
