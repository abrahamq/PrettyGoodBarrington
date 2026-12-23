// Checks the game time a minigame takes: a flat amount, added to the save when the shift ends.
import type { Scene } from 'phaser';
import { describe, expect, it } from 'vitest';
import { shiftGameMinutes } from '../src/data/shiftTimes.ts';
import { SIDE_GAMES } from '../src/data/sideGames.ts';
import { STOPS } from '../src/data/stops.ts';
import { newSave } from '../src/state/save.ts';
import { currentSave, endShift, startSession, startShift } from '../src/state/session.ts';

function sceneAt(dayMinutes: number): Scene {
    const values = new Map<string, unknown>();
    const scene = {
        registry: {
            get: (key: string) => values.get(key),
            set: (key: string, value: unknown) => values.set(key, value),
            remove: (key: string) => values.delete(key)
        }
    } as unknown as Scene;
    startSession(scene, { ...newSave(), dayMinutes });

    return scene;
}

describe('shiftGameMinutes', () => {
    it('gives every minigame its flat time', () => {
        const times = Object.fromEntries(STOPS.flatMap((stop) => stop.minigame ? [[stop.id, shiftGameMinutes(stop.minigame)]] : []));

        expect(times).toEqual({ soco: 120, gbeats: 180, mahaiwe: 60, cocos: 60, steam: 120 });
        expect(shiftGameMinutes(SIDE_GAMES.hedgeTrim.scene)).toBe(30);
    });
});

describe('startShift and endShift', () => {
    it('moves the clock when the shift ends, not while it runs', () => {
        const scene = sceneAt(840);

        startShift(scene, 'BreakfastRush');
        expect(currentSave(scene).dayMinutes).toBe(840);

        endShift(scene);
        expect(currentSave(scene).dayMinutes).toBe(840 + 180);
    });

    it('counts a shift one time only, and adds nothing when no shift started', () => {
        const scene = sceneAt(840);
        endShift(scene);
        expect(currentSave(scene).dayMinutes).toBe(840);

        startShift(scene, 'CandyShop');
        endShift(scene);
        endShift(scene);
        expect(currentSave(scene).dayMinutes).toBe(900);
    });
});
