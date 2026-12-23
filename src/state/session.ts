// The save that is in play right now. Scenes share it through Phaser's game-wide registry.
import type { Scene } from 'phaser';
import { setGameMinutes } from '../data/shiftTimes.ts';
import { shiftMinutes } from '../logic/clock.ts';
import { addPay } from './progress.ts';
import type { SaveData } from './save.ts';
import { saveGame } from './saveSync.ts';

const SESSION_KEY = 'currentSave';
const SHIFT_KEY = 'shift';

interface Shift {
    // The minigame's Phaser scene key.
    minigame: string;
    startedAt: number;
}

export function startSession(scene: Scene, save: SaveData): void {
    scene.registry.set(SESSION_KEY, save);
}

export function currentSave(scene: Scene): SaveData {
    const save = scene.registry.get(SESSION_KEY) as SaveData | undefined;

    if (!save) {
        throw new Error('No game in progress. Start one from the Title screen.');
    }

    return save;
}

// Adds a finished shift's pay to the player's money and saves at once, so the pay is safe if the player
// plays again or closes the page on the end screen.
export function bankPay(scene: Scene, cents: number): void {
    const save = addPay(currentSave(scene), cents);

    startSession(scene, save);
    saveGame(save);
}

export function startGame(scene: Scene, save: SaveData): void {
    saveGame(save);
    startSession(scene, save);
    scene.scene.start('Overworld');
}

export function startShift(scene: Scene, minigame: string, now = Date.now()): void {
    scene.registry.set(SHIFT_KEY, { minigame, startedAt: now } satisfies Shift);
}

// The game minutes spent in the running minigame so far, for the clock on its screen. It never passes a set time.
export function shiftMinutesSoFar(scene: Scene, now = Date.now()): number {
    const shift = scene.registry.get(SHIFT_KEY) as Shift | undefined;

    return shift === undefined ? 0 : Math.min(setGameMinutes(shift.minigame) ?? Infinity, shiftMinutes(now - shift.startedAt));
}

// The game minutes the last minigame took: its set time if it has one, or the real time spent in it. 0 if none ran.
export function endShift(scene: Scene, now = Date.now()): number {
    const shift = scene.registry.get(SHIFT_KEY) as Shift | undefined;

    scene.registry.remove(SHIFT_KEY);

    return shift === undefined ? 0 : setGameMinutes(shift.minigame) ?? shiftMinutes(now - shift.startedAt);
}
