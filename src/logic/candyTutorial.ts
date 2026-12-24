// The practice bags at Coco's Candy Shop, filled before the first real shift. No Phaser here.
// The first customer orders three candies. The first is named; the player finds the other two from memory. A wrong jar
// puts nothing in the bag and shows the order again. Then a New Yorker orders four, and the player fills that bag
// alone by the real rules.
import { CANDIES, CANDY_SHOP, type CandyId } from '../data/candyShop.ts';
import { levelInfo, newCandyShop, tapJar, updateCandyShop, type CandyShopState } from './candyShop.ts';

export type CandyStep =
    | { kind: 'look' }
    | { kind: 'fill' }
    // The New Yorker's order.
    | { kind: 'alone' }
    // The first bag's result has shown: time for the New Yorker.
    | { kind: 'next' }
    // Nothing to say: someone is walking, or a result is showing.
    | { kind: 'watch' }
    | { kind: 'over' };

export const PRACTICE_CANDIES: CandyId[] = ['gummy', 'lollipop', 'maple'];
export const NEW_YORKER_CANDIES: CandyId[] = ['gumball', 'licorice', 'truffle', 'toffee'];

// How long the order shows again after a wrong jar.
const PEEK_MS = 2200;
// The practice has no time limit, so the shift clock is wound back before its end can come.
const REWIND_MS = 20_000;

export function newPracticeShop(): CandyShopState {
    const state = newCandyShop(1, 1);
    return { ...state, customer: { level: 1, nyVisitor: false, order: PRACTICE_CANDIES } };
}

export function nextCandyStep(state: CandyShopState): CandyStep {
    if (state.customer.nyVisitor) {
        return state.phase === 'result' ? (resultOver(state) ? { kind: 'over' } : { kind: 'watch' }) : { kind: 'alone' };
    }
    switch (state.phase) {
        case 'order':
            return { kind: 'look' };
        case 'fill':
            return missing(state).length === 0 ? { kind: 'watch' } : { kind: 'fill' };
        case 'result':
            return resultOver(state) ? { kind: 'next' } : { kind: 'watch' };
        default:
            return { kind: 'watch' };
    }
}

// A jar tap in the practice. The right candy goes in the bag; a wrong one shows the order again.
export function practiceTap(state: CandyShopState, jar: number): { state: CandyShopState; wrong: boolean } {
    if (state.customer.nyVisitor) {
        return { state: tapJar(state, jar), wrong: false };
    }
    if (state.phase !== 'fill' || missing(state).length === 0) {
        return { state, wrong: false };
    }
    if (missing(state).includes(CANDIES[jar]?.id)) {
        return { state: tapJar(state, jar), wrong: false };
    }
    return { state: { ...state, phase: 'order', phaseMs: orderMs(state) - PEEK_MS }, wrong: true };
}

export function updatePracticeShop(before: CandyShopState, deltaMs: number): CandyShopState {
    // A finished result waits for the scene instead of bringing in the next customer.
    if (resultOver(before)) {
        return before;
    }
    const step = before.phase === 'result' ? Math.min(deltaMs, CANDY_SHOP.resultMs - 1 - before.phaseMs) : deltaMs;
    const state = updateCandyShop(before, step);
    return state.elapsedMs < REWIND_MS * 2 ? state : {
        ...state,
        elapsedMs: state.elapsedMs - REWIND_MS,
        bag: state.bag.map((item) => ({ ...item, thrownAtMs: item.thrownAtMs - REWIND_MS }))
    };
}

export function callNewYorker(state: CandyShopState): CandyShopState {
    return {
        ...state, phase: 'walkIn', phaseMs: 0, elapsedMs: 0, bag: [],
        customer: { level: 2, nyVisitor: true, order: NEW_YORKER_CANDIES }
    };
}

function orderMs(state: CandyShopState): number {
    return levelInfo(state.customer.level).showMs;
}

function resultOver(state: CandyShopState): boolean {
    return state.phase === 'result' && state.phaseMs >= CANDY_SHOP.resultMs - 1;
}

function missing(state: CandyShopState): CandyId[] {
    const inBag = state.bag.map((item) => item.candy);
    return state.customer.order.filter((candy) => !inBag.includes(candy));
}
