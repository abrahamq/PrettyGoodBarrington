import type { Scene } from 'phaser';
import { describe, expect, it } from 'vitest';
import { setGameMinutes } from '../src/data/shiftTimes.ts';
import { SIDE_GAMES } from '../src/data/sideGames.ts';
import { STOPS } from '../src/data/stops.ts';
import { endShift, shiftMinutesSoFar, startShift } from '../src/state/session.ts';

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

        startShift(scene, 'CandyShop', 10_000);

        expect(endShift(scene, 10_000 + 90_000)).toBe(90);
    });

    it('counts a shift one time only', () => {
        const scene = fakeScene();

        startShift(scene, 'CandyShop', 0);
        endShift(scene, 60_000);

        expect(endShift(scene, 120_000)).toBe(0);
    });

    it('takes a set time for the Mahaiwe and the hedge, however long the round lasted', () => {
        const scene = fakeScene();

        for (const realMs of [2_000, 58_000, 500_000]) {
            startShift(scene, 'CurtainCall', 0);
            expect(endShift(scene, realMs)).toBe(60);
            startShift(scene, 'HedgeTrim', 0);
            expect(endShift(scene, realMs)).toBe(30);
        }
    });

    it('names real minigame scenes in the set times', () => {
        const scenes: string[] = [...STOPS.map((stop) => stop.minigame ?? ''), ...Object.values(SIDE_GAMES).map((game) => game.scene)];

        expect(scenes.filter((scene) => setGameMinutes(scene) !== undefined).sort()).toEqual(['CurtainCall', 'HedgeTrim']);
    });

    it('tells the time spent so far without ending the shift, and stops at a set time', () => {
        const scene = fakeScene();
        expect(shiftMinutesSoFar(scene, 5_000)).toBe(0);

        startShift(scene, 'CandyShop', 0);
        expect(shiftMinutesSoFar(scene, 25_000)).toBe(25);
        expect(endShift(scene, 60_000)).toBe(60);

        startShift(scene, 'HedgeTrim', 0);
        expect(shiftMinutesSoFar(scene, 12_000)).toBe(12);
        expect(shiftMinutesSoFar(scene, 90_000)).toBe(30);
    });

    it('gives 0 when no shift started', () => {
        expect(endShift(fakeScene(), 60_000)).toBe(0);
    });
});
