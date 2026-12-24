// Checks the practice bags at Coco's: remembering, a wrong jar, no time limit, and the New Yorker's bag.
import { describe, expect, it } from 'vitest';
import { CANDIES, type CandyId } from '../src/data/candyShop.ts';
import type { CandyShopState } from '../src/logic/candyShop.ts';
import {
    NEW_YORKER_CANDIES, PRACTICE_CANDIES, callNewYorker, newPracticeShop, nextCandyStep, practiceTap, updatePracticeShop
} from '../src/logic/candyTutorial.ts';

const jar = (candy: CandyId) => CANDIES.findIndex(({ id }) => id === candy);

function runUntil(state: CandyShopState, kind: string): CandyShopState {
    let next = state;
    for (let ms = 0; nextCandyStep(next).kind !== kind; ms += 20) {
        expect(ms).toBeLessThan(20_000);
        next = updatePracticeShop(next, 20);
    }
    return next;
}

describe('the practice bags', () => {
    it('ignores jars while the order shows, then takes the right ones in any order', () => {
        let state = runUntil(newPracticeShop(), 'look');
        expect(practiceTap(state, jar('gummy')).state).toBe(state);
        state = runUntil(state, 'fill');
        for (const candy of [...PRACTICE_CANDIES].reverse()) {
            state = practiceTap(state, jar(candy)).state;
        }
        expect(nextCandyStep(runUntil(state, 'next')).kind).toBe('next');
    });

    it('shows the order again after a wrong jar and keeps the bag', () => {
        let state = practiceTap(runUntil(newPracticeShop(), 'fill'), jar('gummy')).state;
        const tap = practiceTap(state, jar('gumball'));
        expect(tap.wrong).toBe(true);
        expect(nextCandyStep(tap.state).kind).toBe('look');
        state = runUntil(tap.state, 'fill');
        expect(state.bag.map(({ candy }) => candy)).toEqual(['gummy']);
    });

    it('has no time limit', () => {
        let state = runUntil(newPracticeShop(), 'fill');
        for (let ms = 0; ms < 180_000; ms += 50) {
            state = updatePracticeShop(state, 50);
        }
        expect(nextCandyStep(state).kind).toBe('fill');
    });

    it('ends after the New Yorker is served by the real rules', () => {
        let state = runUntil(callNewYorker(newPracticeShop()), 'alone');
        while (state.phase !== 'fill') {
            state = updatePracticeShop(state, 20);
        }
        for (const candy of NEW_YORKER_CANDIES) {
            state = practiceTap(state, jar(candy)).state;
        }
        expect(nextCandyStep(runUntil(state, 'over')).kind).toBe('over');
    });
});
