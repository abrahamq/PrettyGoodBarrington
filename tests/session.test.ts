import type { Scene } from 'phaser';
import { describe, expect, it } from 'vitest';
import { endShift, startShift } from '../src/state/session.ts';

function fakeScene(): Scene {
    const values = new Map<string, unknown>();

    return {
        registry: {
            get: (key: string) => values.get(key),
            set: (key: string, value: unknown) => values.set(key, value),
            remove: (key: string) => values.delete(key)
        }
    } as unknown as Scene;
}

describe('startShift and endShift', () => {
    it('gives the game minutes that passed between the start and the end of a minigame', () => {
        const scene = fakeScene();

        startShift(scene, 10_000);

        expect(endShift(scene, 10_000 + 90_000)).toBe(180);
    });

    it('counts a shift one time only', () => {
        const scene = fakeScene();

        startShift(scene, 0);
        endShift(scene, 60_000);

        expect(endShift(scene, 120_000)).toBe(0);
    });

    it('gives 0 when no shift started', () => {
        expect(endShift(fakeScene(), 60_000)).toBe(0);
    });
});
