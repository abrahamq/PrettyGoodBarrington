// Burst Pipe rules (the handyman's side game). No Phaser here: each function takes a state and returns a new one, so
// the rules can be tested. Leaks open at the pipe joints and the player taps them shut. The water rises while anything
// leaks. The round is won when the time runs out, and lost when the water reaches the fuse box.
import { PIPE_BURST, PIPE_LEVELS, PIPE_ROOM, type PipeLevel } from '../data/pipeBurst.ts';
import { random, randomIndex } from './random.ts';

export type Leak = 'none' | 'rattling' | 'small' | 'big';

export interface Joint {
    x: number;
    y: number;
    leak: Leak;
    // How long it has been in this state.
    ms: number;
    // Taps left to fix it.
    taps: number;
    startsBig: boolean;
    // Has been fixed before, so it wears tape.
    taped: boolean;
}

export interface PipeBurstState {
    status: 'playing' | 'won' | 'lost';
    level: number;
    elapsedMs: number;
    nextLeakMs: number;
    joints: Joint[];
    lastJoint: number;
    // The water's height above the floor now, and the highest it has been, in pixels.
    water: number;
    peak: number;
    fixed: number;
    // When the first big leak opened, for the hint about it.
    firstBigMs: number | null;
    seed: number;
}

// The level for a visit, from a save that may be old or broken.
export function pipePlayerLevel(level: number): number {
    return Number.isFinite(level) ? Math.min(PIPE_LEVELS.length, Math.max(1, Math.floor(level))) : 1;
}

export function levelAfter(level: number, won: boolean): number {
    return pipePlayerLevel(won ? level + 1 : level);
}

export function newPipeBurst(level: number, seed: number): PipeBurstState {
    return {
        status: 'playing',
        level: pipePlayerLevel(level),
        elapsedMs: 0,
        nextLeakMs: PIPE_BURST.startGapMs,
        joints: PIPE_ROOM.rows.flatMap((y) =>
            PIPE_ROOM.cols.map((x): Joint => ({ x, y, leak: 'none', ms: 0, taps: 0, startsBig: false, taped: false }))),
        lastJoint: -1,
        water: 0,
        peak: 0,
        fixed: 0,
        firstBigMs: null,
        seed
    };
}

export function timeLeftMs(state: PipeBurstState): number {
    return Math.max(0, PIPE_BURST.roundMs - state.elapsedMs);
}

export function updatePipeBurst(state: PipeBurstState, deltaMs: number): PipeBurstState {
    if (state.status !== 'playing') {
        return state;
    }

    const rules = PIPE_LEVELS[state.level - 1];
    const next = openLeak({ ...state, elapsedMs: state.elapsedMs + deltaMs, nextLeakMs: state.nextLeakMs - deltaMs }, rules);
    const joints = next.joints.map((joint) => ageJoint(joint, deltaMs, rules));
    const rise = joints.reduce((sum, { leak }) => sum + (leak === 'small' ? PIPE_BURST.smallRise : leak === 'big' ? rules.bigRise : 0), 0);
    const water = Math.max(0, next.water + ((rise || -PIPE_BURST.drain) * deltaMs) / 1000);
    const status = water >= PIPE_BURST.floodPx ? 'lost' : next.elapsedMs >= PIPE_BURST.roundMs ? 'won' : 'playing';

    return {
        ...next,
        status,
        // A won round shuts every leak that is still open.
        joints: status === 'won' ? joints.map((joint) => (joint.leak === 'none' ? joint : fixedJoint(joint))) : joints,
        water,
        peak: Math.max(next.peak, water),
        firstBigMs: next.firstBigMs ?? (joints.some((joint) => joint.leak === 'big') ? next.elapsedMs : null)
    };
}

// The joint a tap reaches: the nearest one, with a little extra reach for a leak. -1 if none is close enough.
export function jointAt(state: PipeBurstState, x: number, y: number): number {
    let nearest = -1;
    let best: number = PIPE_BURST.reachPx;

    state.joints.forEach((joint, i) => {
        const distance = Math.hypot(joint.x - x, joint.y - y) - (joint.leak === 'none' ? 0 : PIPE_BURST.leakReachPx);
        if (distance < best) {
            best = distance;
            nearest = i;
        }
    });

    return nearest;
}

export function tapJoint(state: PipeBurstState, index: number): PipeBurstState {
    const joint = state.joints[index];
    if (state.status !== 'playing' || !joint || joint.leak === 'none') {
        return state;
    }

    const isFixed = joint.taps <= 1;
    const tapped = isFixed ? fixedJoint(joint) : { ...joint, taps: joint.taps - 1 };

    return { ...state, joints: state.joints.map((one, i) => (i === index ? tapped : one)), fixed: state.fixed + Number(isFixed) };
}

export function isLowWater(state: PipeBurstState): boolean {
    return state.peak <= PIPE_BURST.lowWaterPx;
}

// 1000 for a dry floor, less the higher the water got. A lost round scores the leaks fixed: at least 1, because the
// Overworld reads a 0 as a quit.
export function pipeScore(state: PipeBurstState): number {
    if (state.status !== 'won') {
        return Math.max(1, state.fixed);
    }

    return Math.round(1000 * (1 - state.peak / PIPE_BURST.floodPx));
}

function fixedJoint(joint: Joint): Joint {
    return { ...joint, leak: 'none', ms: 0, taps: 0, startsBig: false, taped: true };
}

function ageJoint(joint: Joint, deltaMs: number, rules: PipeLevel): Joint {
    if (joint.leak === 'none') {
        return joint;
    }

    const ms = joint.ms + deltaMs;
    if (joint.leak === 'rattling' && ms > PIPE_BURST.rattleMs) {
        return joint.startsBig ? { ...joint, leak: 'big', ms: 0, taps: PIPE_BURST.bigTaps } : { ...joint, leak: 'small', ms: 0 };
    }
    if (joint.leak === 'small' && ms > rules.burstAfterMs) {
        return { ...joint, leak: 'big', ms: 0, taps: PIPE_BURST.bigTaps };
    }

    return { ...joint, ms };
}

// Starts the next leak when it is due and there is room for one, never at the same joint twice in a row.
function openLeak(state: PipeBurstState, rules: PipeLevel): PipeBurstState {
    const through = Math.min(1, state.elapsedMs / PIPE_BURST.roundMs);
    const mostNow = Math.round(between(PIPE_BURST.fewestLeaks, rules.mostLeaks, through));
    const open = state.joints.filter((joint) => joint.leak !== 'none').length;

    if (state.nextLeakMs > 0 || open >= mostNow || timeLeftMs(state) <= PIPE_BURST.quietEndMs) {
        return state;
    }

    const free = state.joints.flatMap((joint, i) => (joint.leak === 'none' && i !== state.lastJoint ? [i] : []));
    const [pick, afterPick] = randomIndex(state.seed, free.length);
    const [bigRoll, afterBig] = random(afterPick);
    const [gapRoll, seed] = random(afterBig);
    const startsBig = state.elapsedMs > PIPE_BURST.bigFromMs && bigRoll < PIPE_BURST.bigOdds;
    const gap = between(PIPE_BURST.firstGapMs, rules.lastGapMs, through);

    return {
        ...state,
        joints: state.joints.map((joint, i) => (i === free[pick] ? { ...joint, leak: 'rattling', ms: 0, taps: 1, startsBig } : joint)),
        lastJoint: free[pick],
        nextLeakMs: gap * (1 + PIPE_BURST.gapSpread * (gapRoll * 2 - 1)),
        seed
    };
}

function between(from: number, to: number, share: number): number {
    return from + (to - from) * share;
}
