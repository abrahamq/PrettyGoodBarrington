// The save that is in play right now. Scenes share it through Phaser's game-wide registry.
import type { Scene } from 'phaser';
import { shiftGameMinutes } from '../data/shiftTimes.ts';
import { addPay } from './progress.ts';
import type { SaveData } from './save.ts';
import { saveGame } from './saveSync.ts';

const SESSION_KEY = 'currentSave';
// The Phaser scene key of the minigame that is running.
const SHIFT_KEY = 'shift';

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

export function startShift(scene: Scene, minigame: string): void {
    scene.registry.set(SHIFT_KEY, minigame);
}

// Adds the flat time of the minigame that just ended to the clock, and saves. Does nothing if none was running.
export function endShift(scene: Scene): void {
    const minigame = scene.registry.get(SHIFT_KEY) as string | undefined;
    if (minigame === undefined) {
        return;
    }

    scene.registry.remove(SHIFT_KEY);
    const save = currentSave(scene);
    const next = { ...save, dayMinutes: save.dayMinutes + shiftGameMinutes(minigame) };
    startSession(scene, next);
    saveGame(next);
}
