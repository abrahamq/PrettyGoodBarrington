// Checks the Scoop Stack rules for one cone: landing tolerance, wobble, toppling, sway, the customer's order, patience, winning, and score.
import { describe, expect, it } from 'vitest';
import {
    SCOOP_STACK, dropScoop, land, toppleWobbleFor, newScoopStack, patienceFraction, randomOrder, scoopOffsets, scoreFor, selectFlavor, stepFlavor,
    swayOffset, updateScoopStack, wantedFlavor, wobbleLevel, type Flavor, type ScoopStackState
} from '../src/logic/scoopStack.ts';

const ORDER: Flavor[] = ['strawberry', 'vanilla', 'mintChip', 'darkChoc', 'strawberry'];

function newGame(): ScoopStackState {
    return selectFlavor(newScoopStack(ORDER), ORDER[0]);
}

// A stack that matches the order so far, with the flavor the customer wants next already picked.
function withStack(offsets: number[], wobble = 0): ScoopStackState {
    return {
        ...newScoopStack(ORDER),
        wobble,
        stack: offsets.map((x, i) => ({ flavor: ORDER[i], x })),
        selected: ORDER[offsets.length] ?? ORDER[0]
    };
}

// Drops a scoop at x and runs the game until it lands (or misses).
function dropAt(state: ScoopStackState, x: number): ScoopStackState {
    let next = dropScoop({ ...state, slideX: x });
    for (let i = 0; i < 200 && next.falling; i++) {
        next = updateScoopStack(next, 10);
    }
    return next;
}

describe('landing', () => {
    it('lands a scoop that is within the tolerance of the cone', () => {
        const state = land(newGame(), SCOOP_STACK.tolerance);

        expect(state.status).toBe('playing');
        expect(state.stack).toEqual([{ flavor: ORDER[0], x: SCOOP_STACK.tolerance }]);
    });

    it('spills a scoop that misses by more than the tolerance, and the run is lost', () => {
        const state = land(newGame(), SCOOP_STACK.tolerance + 1);

        expect(state.status).toBe('lost');
        expect(state.lossReason).toBe('spill');
        expect(state.stack).toHaveLength(0);
    });

    it('measures the miss from the top scoop, not from the cone', () => {
        const state = land(withStack([5]), 5 + SCOOP_STACK.tolerance);

        expect(state.status).toBe('playing');
        expect(state.stack[1].x).toBe(5 + SCOOP_STACK.tolerance);
    });
});

describe('locked flavors', () => {
    it('cannot be picked, and stepping skips them', () => {
        const state = newScoopStack(['vanilla', 'mintChip'], null, ['vanilla', 'darkChoc', 'strawberry', 'mintChip', 'cookieDough']);

        expect(selectFlavor(state, 'oreo').selected).toBe('vanilla');
        expect(selectFlavor(state, 'cookieDough').selected).toBe('cookieDough');
        expect(stepFlavor(state, -1).selected).toBe('cookieDough');
    });
});

describe('small orders', () => {
    it('topple a 3-scoop cone at a lower wobble than a bigger one', () => {
        const small = { ...selectFlavor(newScoopStack(['vanilla', 'mintChip', 'vanilla']), 'mintChip'), stack: [{ flavor: 'vanilla' as Flavor, x: 0 }] };

        expect(toppleWobbleFor(small)).toBe(SCOOP_STACK.smallOrderToppleWobble);
        expect(land({ ...small, wobble: SCOOP_STACK.smallOrderToppleWobble - 2 }, 2).lossReason).toBe('topple');
        expect(land(withStack([0], SCOOP_STACK.smallOrderToppleWobble - 2), 2).status).toBe('playing');
    });
});

describe('neat landings', () => {
    it('counts a landing within the neat tolerance of the scoop below', () => {
        expect(land(newGame(), SCOOP_STACK.neatTolerance).neatLandings).toBe(1);
        expect(land(newGame(), SCOOP_STACK.neatTolerance + 0.5).neatLandings).toBe(0);
        expect(land(withStack([5]), 5 - SCOOP_STACK.neatTolerance).neatLandings).toBe(1);
    });
});

describe('wobble', () => {
    it('adds the size of each landing offset', () => {
        const once = land(newGame(), -3);
        const twice = land(selectFlavor(once, ORDER[1]), -3 + 4);

        expect(once.wobble).toBe(3);
        expect(twice.wobble).toBe(7);
    });

    it('topples the stack when wobble reaches the limit', () => {
        const state = land(withStack([0, 0], SCOOP_STACK.toppleWobble - 2), 2);

        expect(state.status).toBe('lost');
        expect(state.lossReason).toBe('topple');
    });

    it('topples before it wins, when the fifth scoop brings the wobble to the limit', () => {
        const state = land(withStack([0, 0, 0, 0], SCOOP_STACK.toppleWobble - 2), 2);

        expect(state.status).toBe('lost');
        expect(state.lossReason).toBe('topple');
    });

    it('settles slowly over time, but never below zero', () => {
        const state = updateScoopStack(withStack([0], 5), 1000);

        expect(state.wobble).toBe(5 - SCOOP_STACK.wobbleDecayPerSecond);
        expect(updateScoopStack(withStack([0], 1), 5000).wobble).toBe(0);
    });

    it('is safe, then warn, then danger as it nears the limit', () => {
        expect(wobbleLevel(withStack([], 0))).toBe('safe');
        expect(wobbleLevel(withStack([], SCOOP_STACK.toppleWobble * 0.6))).toBe('warn');
        expect(wobbleLevel(withStack([], SCOOP_STACK.toppleWobble * 0.9))).toBe('danger');
    });
});

describe('sway', () => {
    it('does not sway with no wobble', () => {
        expect(swayOffset({ ...withStack([0, 0], 0), elapsedMs: 350 })).toBe(0);
    });

    it('sways more with more wobble and a taller stack', () => {
        const quarterSwing = SCOOP_STACK.swayPeriodMs / 4;
        const small = swayOffset({ ...withStack([0], 4), elapsedMs: quarterSwing });
        const moreWobble = swayOffset({ ...withStack([0], 8), elapsedMs: quarterSwing });
        const taller = swayOffset({ ...withStack([0, 0, 0], 4), elapsedMs: quarterSwing });

        expect(moreWobble).toBeGreaterThan(small);
        expect(taller).toBeGreaterThan(small);
    });

    it('never sways more than the maximum', () => {
        const state = { ...withStack([0, 0, 0, 0], 100), elapsedMs: SCOOP_STACK.swayPeriodMs / 4 };

        expect(swayOffset(state)).toBeCloseTo(SCOOP_STACK.maxSway);
    });

    it('leans higher scoops further than lower ones', () => {
        const state = { ...withStack([0, 0, 0], 8), elapsedMs: SCOOP_STACK.swayPeriodMs / 4 };
        const offsets = scoopOffsets(state);

        expect(offsets[0]).toBeLessThan(offsets[1]);
        expect(offsets[1]).toBeLessThan(offsets[2]);
        expect(offsets[2]).toBeCloseTo(swayOffset(state));
    });

    it('measures a landing against the top scoop where it is right now', () => {
        const swaying = { ...withStack([0], 8), elapsedMs: SCOOP_STACK.swayPeriodMs / 4 };
        const sway = swayOffset(swaying);
        const state = land(swaying, sway);

        expect(state.wobble).toBeCloseTo(8);
    });
});

describe('dropping and sliding', () => {
    it('drops the sliding scoop, which lands on the stack', () => {
        const state = dropAt(newGame(), 2);

        expect(state.stack).toHaveLength(1);
        expect(state.falling).toBeNull();
    });

    it('ignores a second drop while a scoop is still falling', () => {
        const first = dropScoop({ ...newGame(), slideX: 3 });
        const second = dropScoop({ ...first, slideX: -SCOOP_STACK.slideRange });

        expect(second.falling?.x).toBe(3);
    });

    it('keeps the sliding scoop inside its range, turning around at each end', () => {
        let state = newGame();
        for (let i = 0; i < 400; i++) {
            state = updateScoopStack(state, 16);
            expect(Math.abs(state.slideX)).toBeLessThanOrEqual(SCOOP_STACK.slideRange);
        }
    });

});

describe("the customer's order", () => {
    it('starts with the first flavor on the board picked', () => {
        expect(newScoopStack(ORDER).selected).toBe(SCOOP_STACK.flavors[0]);
    });

    it('wants the order from the bottom scoop up, and nothing after the last scoop', () => {
        expect(wantedFlavor(newGame())).toBe(ORDER[0]);
        expect(wantedFlavor(withStack([0, 0]))).toBe(ORDER[2]);
        expect(wantedFlavor(withStack([0, 0, 0, 0, 0]))).toBeNull();
    });

    it('drops the flavor that is picked', () => {
        const state = dropAt(newGame(), 0);

        expect(state.stack[0].flavor).toBe(ORDER[0]);
    });

    it('keeps the picked flavor after a scoop lands', () => {
        expect(dropAt(newGame(), 0).selected).toBe(ORDER[0]);
    });

    it('loses the run when a scoop of the wrong flavor lands', () => {
        const state = land(selectFlavor(withStack([0]), 'darkChoc'), 0);

        expect(state.status).toBe('lost');
        expect(state.lossReason).toBe('wrongFlavor');
        expect(state.stack.map((scoop) => scoop.flavor)).toEqual([ORDER[0], 'darkChoc']);
    });

    it('calls a wrong flavor that also misses a spill', () => {
        const state = land(selectFlavor(withStack([0]), 'darkChoc'), SCOOP_STACK.tolerance + 1);

        expect(state.lossReason).toBe('spill');
    });

    it('does not change a scoop that is already falling', () => {
        const falling = selectFlavor(dropScoop({ ...newGame(), slideX: 0 }), 'darkChoc');
        const landed = updateScoopStack(falling, 1000);

        expect(falling.falling?.flavor).toBe(ORDER[0]);
        expect(landed.status).toBe('playing');
        expect(landed.selected).toBe('darkChoc');
    });

    it('steps through the board in both directions, and wraps around', () => {
        const first = selectFlavor(newGame(), 'vanilla');

        expect(stepFlavor(first, 1).selected).toBe('darkChoc');
        expect(stepFlavor(first, -1).selected).toBe('mintChip');
        expect(stepFlavor(selectFlavor(first, 'mintChip'), 1).selected).toBe('vanilla');
    });
});

describe('randomOrder', () => {
    it('asks for one flavor per scoop, never the same flavor twice in a row', () => {
        for (let seed = 0; seed < 50; seed++) {
            let step = seed;
            const order = randomOrder(5, () => ((step++ * 37) % 100) / 100);

            expect(order).toHaveLength(5);
            order.forEach((flavor, i) => {
                expect(SCOOP_STACK.flavors).toContain(flavor);
                expect(flavor).not.toBe(order[i - 1]);
            });
        }
    });

    it('can ask for every flavor in every place', () => {
        expect(randomOrder(3, () => 0)[0]).toBe(SCOOP_STACK.flavors[0]);
        expect(randomOrder(3, () => 0.999)[0]).toBe(SCOOP_STACK.flavors[3]);
    });
});

describe('winning and losing', () => {
    it('wins when every scoop of the order is stacked', () => {
        const state = land(withStack([0, 0, 0, 0]), 0);

        expect(state.status).toBe('won');
        expect(state.stack).toHaveLength(ORDER.length);
    });

    it('wins a shorter order sooner', () => {
        const short = selectFlavor(newScoopStack(['vanilla', 'mintChip']), 'vanilla');
        const one = land(short, 0);

        expect(one.status).toBe('playing');
        expect(land(selectFlavor(one, 'mintChip'), 0).status).toBe('won');
    });

    it('waits forever for a customer with no patience limit', () => {
        const state = updateScoopStack({ ...withStack([0, 0]), elapsedMs: 10 * 60_000 }, 10);

        expect(state.status).toBe('playing');
        expect(patienceFraction(state)).toBe(1);
    });

    it('loses when an impatient customer runs out of time first', () => {
        const impatient = { ...withStack([0, 0]), timeLimitMs: 12_000 };

        expect(patienceFraction({ ...impatient, elapsedMs: 3_000 })).toBeCloseTo(0.75);

        const state = updateScoopStack({ ...impatient, elapsedMs: 12_000 - 5 }, 10);

        expect(state.status).toBe('lost');
        expect(state.lossReason).toBe('time');
    });

    it('stops changing once the run is over', () => {
        const lost = land(newGame(), SCOOP_STACK.tolerance + 1);

        expect(updateScoopStack(lost, 1000)).toEqual(lost);
        expect(dropScoop(lost)).toEqual(lost);
    });
});

// The 240x160 game had a 16px scoop: 7px tolerance, a ±44px slide at 60px/s (+15 per scoop), and a 60px fall at 180px/s.
describe('feel at 480x270', () => {
    it('forgives the same share of the scoop width, plus a little since 2026-12-23', () => {
        // The tuned landing tolerance was 7/16 of the scoop (12.25 px); it was raised to 13.5 px to make the game a
        // little easier. Topple and sway still scale from the tuned 12.25.
        const tuned = SCOOP_STACK.scoopWidth * 7 / 16;
        expect(SCOOP_STACK.tolerance).toBeCloseTo(13.5);
        expect(SCOOP_STACK.toppleWobble / tuned).toBeCloseTo(20 / 7);
        expect(SCOOP_STACK.maxSway / tuned).toBeCloseTo(10 / 7);
        expect(SCOOP_STACK.wobbleDecayPerSecond / SCOOP_STACK.toppleWobble).toBeCloseTo(2 / 20);
    });

    it('takes the same time to cross the slide range, with any number of scoops stacked', () => {
        expect(SCOOP_STACK.slideRange / SCOOP_STACK.slideSpeed).toBeCloseTo(44 / 60);
        expect(SCOOP_STACK.slideSpeedPerScoop / SCOOP_STACK.slideSpeed).toBeCloseTo(15 / 60);
    });

    it('takes the same time to fall onto the empty cone', () => {
        const state = dropScoop({ ...newGame(), slideX: 0 });
        const fallMs = 1000 * 60 / 180;

        expect(updateScoopStack(state, fallMs - 10).falling).not.toBeNull();
        expect(updateScoopStack(state, fallMs + 10).stack).toHaveLength(1);
    });

    it('keeps the sliding scoop above a full stack', () => {
        // The biggest order is an NY visitor's at the top level: 8 scoops.
        const topOfFullStack = SCOOP_STACK.coneTopY - 8 * SCOOP_STACK.scoopStep;

        expect(SCOOP_STACK.slideY).toBeLessThan(topOfFullStack);
    });
});

describe('scoreFor', () => {
    it('gives 100 points per scoop', () => {
        const won = { ...land(withStack([0, 0, 0, 0]), 0), elapsedMs: 12_500 };

        expect(scoreFor(won)).toBe(500);
        expect(scoreFor(land(withStack([0, 0]), SCOOP_STACK.tolerance + 1))).toBe(200);
    });

    it('gives nothing for the scoop of the wrong flavor', () => {
        expect(scoreFor(land(selectFlavor(withStack([0, 0]), ORDER[0]), 0))).toBe(200);
    });
});
