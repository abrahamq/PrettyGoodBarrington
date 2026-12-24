// Checks the game time a minigame takes: a flat amount, added to the save when the shift ends.
import type { Scene } from 'phaser';
import { describe, expect, it } from 'vitest';
import { hedgeTrimPay } from '../src/data/extrasPay.ts';
import { isMinigameKey, isOnceADay, shiftGameMinutes } from '../src/data/shiftTimes.ts';
import { SIDE_GAMES } from '../src/data/sideGames.ts';
import { STOPS } from '../src/data/stops.ts';
import { playedToday, sleepUntilMorning } from '../src/state/progress.ts';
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

        expect(times).toEqual({ soco: 180, gbeats: 360, mahaiwe: 60, baba: 180, cocos: 180, steam: 300, bizen: 300 });
        expect(shiftGameMinutes(SIDE_GAMES.hedgeTrim.scene)).toBe(30);
        expect(shiftGameMinutes(SIDE_GAMES.pipeBurst.scene)).toBe(30);
        expect(shiftGameMinutes(SIDE_GAMES.packTruck.scene)).toBe(30);
    });
});

describe('startShift and endShift', () => {
    it('moves the clock when the shift ends, not while it runs', () => {
        const scene = sceneAt(840);

        startShift(scene, 'BreakfastRush');
        expect(currentSave(scene).dayMinutes).toBe(840);

        endShift(scene);
        expect(currentSave(scene).dayMinutes).toBe(840 + 360);
    });

    it('counts a shift one time only, and adds nothing when no shift started', () => {
        const scene = sceneAt(840);
        endShift(scene);
        expect(currentSave(scene).dayMinutes).toBe(840);

        startShift(scene, 'CandyShop');
        endShift(scene);
        endShift(scene);
        expect(currentSave(scene).dayMinutes).toBe(840 + 180);
    });
});

describe('once-a-day games', () => {
    it('uses up the try at the start, counts it one time, and adds the time at the end', () => {
        const scene = sceneAt(840);

        startShift(scene, 'HedgeTrim');
        expect(playedToday(currentSave(scene), 'HedgeTrim')).toBe(true);
        expect(currentSave(scene).dayMinutes).toBe(840);

        endShift(scene);
        expect(currentSave(scene)).toMatchObject({ dayMinutes: 870, today: { HedgeTrim: { shifts: 1, payCents: 0 } } });
        expect(playedToday(currentSave(scene), 'CurtainCall')).toBe(false);
    });

    it('gives the try back the next morning', () => {
        const scene = sceneAt(840);
        startShift(scene, 'CurtainCall');

        expect(playedToday(sleepUntilMorning(currentSave(scene)), 'CurtainCall')).toBe(false);
    });

    it('is only for the Mahaiwe and the side games', () => {
        const all = [...STOPS.flatMap((stop) => stop.minigame ?? []), ...Object.values(SIDE_GAMES).map((game) => game.scene)];

        expect(all.filter((key) => isMinigameKey(key) && isOnceADay(key))).toEqual(['CurtainCall', 'HedgeTrim', 'PipeBurst', 'PackTruck']);
    });
});

describe('hedgeTrimPay', () => {
    it('pays $3 to $10 by the aim the results card shows', () => {
        expect([1, 0.9, 0.895, 0.89, 0.7, 0.69, 0.5, 0.49, 0].map(hedgeTrimPay)).toEqual([1000, 1000, 1000, 700, 700, 500, 500, 300, 300]);
    });
});
