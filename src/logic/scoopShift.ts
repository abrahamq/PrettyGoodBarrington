// A Scoop Stack shift at SoCo Creamery: a line of customers, levels and pay. No Phaser here: each function takes
// a state and returns a new one. The numbers are in src/data/scoopShift.ts; one cone's rules are in scoopStack.ts.
//
// A shift lasts 3 minutes, and customers keep coming until the clock runs out. Each one orders a cone, and the player stacks it (scoopStack.ts). A finished cone is
// good and pays 50 cents a scoop, plus a bonus for each neat landing (bigger from an NY visitor); a spill, a topple, a wrong flavor, or an NY visitor running out of
// patience ruins it, and that customer pays nothing. Then the next customer steps up.
//
// The player's level (1-5) sets how many scoops each order has. 3 good cones (not necessarily in a row) move it
// up; 2 ruined cones in a row move it down. As at Coco's, an NY visitor orders one level above the player (one
// more scoop). Every customer waits 6 s per scoop ordered, an NY visitor only 4 s; running out ruins the cone.
// A cone still being stacked when the shift clock runs out pays nothing and doesn't count either way.
// Money is counted in cents. The scene adds a finished shift's pay to the player's money (bankPay in session.ts).
import { newYorkerChance, type DayKind } from '../data/newYorkers.ts';
import { SCOOP_SHIFT, type ScoopLevel } from '../data/scoopShift.ts';
import {
    SCOOP_STACK, newScoopStack, randomOrder, scoreFor, type Flavor, type LossReason, type ScoopStackState
} from './scoopStack.ts';

export type ConeOutcome = 'good' | 'ruined';
export type LevelChange = 'up' | 'down' | null;

export interface ScoopCustomer {
    // The level of this customer's order: the player's level, or one higher for an NY visitor.
    level: number;
    nyVisitor: boolean;
}

export interface ScoopProgress {
    level: number;
    // Good cones at this level; they need not be in a row.
    good: number;
    ruinedInARow: number;
}

export interface ConeResult {
    outcome: ConeOutcome;
    lossReason: LossReason | null;
    payCents: number;
    // Neat landings on this cone; they only earn a bonus if the cone is finished.
    neat: number;
    levelChange: LevelChange;
}

export interface ScoopShiftState {
    day: DayKind;
    // 'cone' while a cone is being stacked, 'result' while its result shows, 'done' after the last customer.
    phase: 'cone' | 'result' | 'done';
    phaseMs: number;
    // Time spent in the shift so far; it ends at SCOOP_SHIFT.shiftMs.
    clockMs: number;
    customer: ScoopCustomer;
    cone: ScoopStackState;
    progress: ScoopProgress;
    // Customers whose cone has been settled this shift.
    served: number;
    payCents: number;
    // 100 points per matching scoop, summed over the shift's cones.
    score: number;
    counts: Record<ConeOutcome, number>;
    lastResult: ConeResult | null;
}

export function scoopLevelInfo(level: number): ScoopLevel {
    return SCOOP_SHIFT.levels[level - 1];
}

// Clamps a saved level to the player's range, 1 to 5.
export function scoopPlayerLevel(level: number): number {
    return Math.min(SCOOP_SHIFT.topPlayerLevel, Math.max(1, Math.round(level)));
}

// What a cone pays, in cents: 50 cents a scoop plus the neat bonus for each neat landing, or nothing for a
// ruined cone.
export function conePay(scoops: number, neat: number, nyVisitor: boolean, outcome: ConeOutcome): number {
    if (outcome === 'ruined') {
        return 0;
    }
    const bonus = nyVisitor ? SCOOP_SHIFT.nyNeatBonusCents : SCOOP_SHIFT.neatBonusCents;
    return scoops * SCOOP_SHIFT.centsPerScoop + neat * bonus;
}

// The flavors on the board at a player level: the starting four, plus each one unlocked at or below it.
export function unlockedFlavors(level: number): Flavor[] {
    return SCOOP_STACK.flavors.filter((flavor) => (SCOOP_SHIFT.flavorUnlocks[flavor] ?? 1) <= level);
}

export function patienceMs(customerLevel: number, nyVisitor: boolean): number {
    const perScoop = nyVisitor ? SCOOP_SHIFT.nyPatienceMsPerScoop : SCOOP_SHIFT.patienceMsPerScoop;
    return scoopLevelInfo(customerLevel).scoops * perScoop;
}

// The next customer and their cone: an NY visitor by the odds of the day and level, ordering one level above the player.
export function newScoopCustomer(progress: ScoopProgress, random: () => number = Math.random, day: DayKind = 'weekday'): [ScoopCustomer, ScoopStackState] {
    const nyVisitor = random() < newYorkerChance(day, progress.level === SCOOP_SHIFT.topPlayerLevel);
    const level = nyVisitor ? progress.level + 1 : progress.level;
    // Orders use the flavors the player has unlocked; an NY visitor wants one more scoop, not a new flavor.
    const flavors = unlockedFlavors(progress.level);
    const order = randomOrder(scoopLevelInfo(level).scoops, random, flavors);
    const cone = newScoopStack(order, patienceMs(level, nyVisitor), flavors);

    return [{ level, nyVisitor }, cone];
}

// The level after one cone. 3 good cones move the player up; 2 ruined cones in a row move them down, and a good
// cone breaks the row. Both counts reset when the level changes, and at either end of the range.
export function scoopLevelAfter(progress: ScoopProgress, outcome: ConeOutcome): { progress: ScoopProgress; change: LevelChange } {
    const good = progress.good + (outcome === 'good' ? 1 : 0);
    const ruinedInARow = outcome === 'ruined' ? progress.ruinedInARow + 1 : 0;

    if (good >= SCOOP_SHIFT.goodConesToLevelUp) {
        const level = Math.min(SCOOP_SHIFT.topPlayerLevel, progress.level + 1);
        return { progress: { level, good: 0, ruinedInARow: 0 }, change: level > progress.level ? 'up' : null };
    }
    if (ruinedInARow >= SCOOP_SHIFT.ruinedInARowToLevelDown) {
        const level = Math.max(1, progress.level - 1);
        return { progress: { level, good: 0, ruinedInARow: 0 }, change: level < progress.level ? 'down' : null };
    }

    return { progress: { level: progress.level, good, ruinedInARow }, change: null };
}

// Clamps a saved count of good cones toward the next level, 0 to 2.
export function savedGoodCones(good: number): number {
    return Math.min(SCOOP_SHIFT.goodConesToLevelUp - 1, Math.max(0, Math.round(good)));
}

// A new shift. `level` is the player's saved level, and `good` their good cones so far toward the next one, so
// leveling up can span shifts. Ruined cones in a row start over each shift.
export function newScoopShift(level: number, random: () => number = Math.random, good = 0, day: DayKind = 'weekday'): ScoopShiftState {
    const progress: ScoopProgress = { level: scoopPlayerLevel(level), good: savedGoodCones(good), ruinedInARow: 0 };
    const [customer, cone] = newScoopCustomer(progress, random, day);

    return {
        day,
        phase: 'cone',
        phaseMs: 0,
        clockMs: 0,
        customer,
        cone,
        progress,
        served: 0,
        payCents: 0,
        score: 0,
        counts: { good: 0, ruined: 0 },
        lastResult: null
    };
}

// Settles the current cone once it is won or lost: pay, score, level, and on to the result phase.
export function settleCone(state: ScoopShiftState): ScoopShiftState {
    if (state.phase !== 'cone' || state.cone.status === 'playing') {
        return state;
    }

    const outcome: ConeOutcome = state.cone.status === 'won' ? 'good' : 'ruined';
    const { cone, customer } = state;
    const payCents = conePay(cone.order.length, cone.neatLandings, customer.nyVisitor, outcome);
    const { progress, change } = scoopLevelAfter(state.progress, outcome);

    return {
        ...state,
        phase: 'result',
        phaseMs: 0,
        progress,
        served: state.served + 1,
        payCents: state.payCents + payCents,
        score: state.score + scoreFor(state.cone),
        counts: { ...state.counts, [outcome]: state.counts[outcome] + 1 },
        lastResult: { outcome, lossReason: cone.lossReason, payCents, neat: cone.neatLandings, levelChange: change }
    };
}

// Runs the shift clock. When it runs out the shift is done, even in the middle of a cone.
export function tickShiftClock(state: ScoopShiftState, deltaMs: number): ScoopShiftState {
    if (state.phase === 'done') {
        return state;
    }
    const clockMs = state.clockMs + deltaMs;
    return clockMs >= SCOOP_SHIFT.shiftMs ? { ...state, clockMs: SCOOP_SHIFT.shiftMs, phase: 'done', phaseMs: 0 } : { ...state, clockMs };
}

export function shiftTimeLeftMs(state: ScoopShiftState): number {
    return Math.max(0, SCOOP_SHIFT.shiftMs - state.clockMs);
}

// Counts down the result phase; when it ends, the next customer steps up.
export function advanceShift(state: ScoopShiftState, deltaMs: number, random: () => number = Math.random): ScoopShiftState {
    if (state.phase !== 'result') {
        return state;
    }

    const phaseMs = state.phaseMs + deltaMs;
    if (phaseMs < SCOOP_SHIFT.resultMs) {
        return { ...state, phaseMs };
    }
    const [customer, cone] = newScoopCustomer(state.progress, random, state.day);
    return { ...state, phase: 'cone', phaseMs: 0, customer, cone };
}

// Marks left on the customer's patience strip, from 10 down to 0.
export function taxiMarks(state: ScoopShiftState): number {
    const cone = state.cone;
    if (cone.timeLimitMs === null) {
        return 0;
    }
    const left = Math.ceil(SCOOP_SHIFT.taxiMarks * (1 - cone.elapsedMs / cone.timeLimitMs));
    return Math.max(0, Math.min(SCOOP_SHIFT.taxiMarks, left));
}

export function passedShift(state: ScoopShiftState): boolean {
    return state.phase === 'done' && state.counts.good >= SCOOP_SHIFT.goodConesToPass;
}
