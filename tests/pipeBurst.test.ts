// Checks the Burst Pipe rules: leaks open and grow, taps fix them, the water rises and drains, and the levels.
import { describe, expect, it } from 'vitest';
import { pipeBurstPay } from '../src/data/extrasPay.ts';
import { PIPE_BURST, PIPE_LEVELS } from '../src/data/pipeBurst.ts';
import { SIDE_GAMES } from '../src/data/sideGames.ts';
import {
    isLowWater, jointAt, levelAfter, newPipeBurst, pipePlayerLevel, pipeScore, tapJoint, timeLeftMs, updatePipeBurst, type PipeBurstState
} from '../src/logic/pipeBurst.ts';

const FRAME = 1000 / 60;

function run(state: PipeBurstState, ms: number): PipeBurstState {
    let next = state;
    for (let t = 0; t < ms; t += FRAME) {
        next = updatePipeBurst(next, FRAME);
    }
    return next;
}

// Plays a round with one tap about every `tapMs`, at the leak that has been open the longest.
function play(level: number, seed: number, tapMs: number): PipeBurstState {
    let state = newPipeBurst(level, seed);
    let wait = 0;
    const seen = new Map<number, number>();

    while (state.status === 'playing') {
        state = updatePipeBurst(state, FRAME);
        wait -= FRAME;
        state.joints.forEach((joint, i) => (joint.leak === 'none' ? seen.delete(i) : seen.set(i, (seen.get(i) ?? 0) + FRAME)));
        const [oldest] = [...seen].filter(([, ms]) => ms > 350).sort((a, b) => b[1] - a[1]);
        if (wait <= 0 && oldest) {
            state = tapJoint(state, oldest[0]);
            wait = tapMs;
        }
    }

    return state;
}

function lossShare(level: number, tapMs: number): number {
    const rounds = Array.from({ length: 80 }, (_, seed) => play(level, seed * 7919, tapMs));
    return rounds.filter((round) => round.status === 'lost').length / rounds.length;
}

describe('leaks', () => {
    it('rattles, then leaks, then turns big, and the water rises', () => {
        const rattling = run(newPipeBurst(1, 1), PIPE_BURST.startGapMs + 50);
        const small = run(rattling, PIPE_BURST.rattleMs + 50);
        const big = run(small, PIPE_LEVELS[0].burstAfterMs);
        const leak = rattling.joints.findIndex((joint) => joint.leak === 'rattling');

        expect(leak).toBeGreaterThanOrEqual(0);
        expect(small.joints[leak]).toMatchObject({ leak: 'small', taps: 1 });
        expect(big.joints[leak]).toMatchObject({ leak: 'big', taps: PIPE_BURST.bigTaps });
        expect(big.firstBigMs).not.toBeNull();
        expect(big.water).toBeGreaterThan(small.water);
    });

    it('fixes a small leak with 1 tap and a big one with 3', () => {
        const small = run(newPipeBurst(1, 1), 1200);
        const leak = small.joints.findIndex((joint) => joint.leak === 'small');
        expect(tapJoint(small, leak)).toMatchObject({ fixed: 1 });
        expect(tapJoint(small, leak).joints[leak]).toMatchObject({ leak: 'none', taped: true });

        const big = run(small, 2200);
        const twice = tapJoint(tapJoint(big, leak), leak);
        expect(twice.joints[leak]).toMatchObject({ leak: 'big', taps: 1 });
        expect(tapJoint(twice, leak).joints[leak].leak).toBe('none');
    });

    it('ignores a tap on a dry joint, and a tap far from every joint', () => {
        const state = newPipeBurst(1, 1);

        expect(tapJoint(state, 4)).toBe(state);
        expect(jointAt(state, 120, 60)).toBe(0);
        expect(jointAt(state, 20, 250)).toBe(-1);
    });
});

describe('a round', () => {
    it('is lost when nobody fixes anything', () => {
        const state = run(newPipeBurst(1, 3), PIPE_BURST.roundMs);

        expect(state.status).toBe('lost');
        expect(pipeScore(state)).toBeGreaterThanOrEqual(1);
        expect(pipeScore(state)).toBeLessThan(SIDE_GAMES.pipeBurst.greatScore);
    });

    it('is won by a quick player when the time runs out, with every leak shut', () => {
        const state = play(4, 5, 400);

        expect(state.status).toBe('won');
        expect(timeLeftMs(state)).toBe(0);
        expect(state.joints.every((joint) => joint.leak === 'none')).toBe(true);
    });

    it('calls a round great exactly when the water stayed low, so the line and the pay agree', () => {
        for (let peak = 0; peak < PIPE_BURST.floodPx; peak += 0.05) {
            const won: PipeBurstState = { ...newPipeBurst(1, 1), status: 'won', peak };
            if (Math.abs(peak - PIPE_BURST.lowWaterPx) > 0.06) {
                expect(pipeScore(won) >= SIDE_GAMES.pipeBurst.greatScore, String(peak)).toBe(isLowWater(won));
            }
        }
        expect([pipeBurstPay(true), pipeBurstPay(false)]).toEqual([1000, 700]);
    });

    it('gets harder at every level', () => {
        const losses = [1, 2, 3, 4].map((level) => lossShare(level, 900));

        expect(losses).toEqual([...losses].sort((a, b) => a - b));
        expect(losses[3]).toBeGreaterThan(losses[0] + 0.3);
    });
});

describe('levels', () => {
    it('goes up after a win, stays after a loss, and stops at 4', () => {
        expect([levelAfter(1, true), levelAfter(2, false), levelAfter(4, true)]).toEqual([2, 2, 4]);
    });

    it('cleans up a broken level from a save', () => {
        expect([0, 9, 2.7, NaN].map(pipePlayerLevel)).toEqual([1, 4, 2, 1]);
    });
});
