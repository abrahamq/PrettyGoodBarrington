// The save that is in play right now. Scenes share it through Phaser's game-wide registry.
import type { Scene } from 'phaser';
import { isMinigameKey, isOnceADay, shiftGameMinutes } from '../data/shiftTimes.ts';
import { isPreviewSite, openEveryShop, previewDay, previewWeek, skipToDay, skipToWeek } from '../logic/preview.ts';
import { addPay, countShift } from './progress.ts';
import { START_DAY_MINUTES, type SaveData } from './save.ts';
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
    const minigame = scene.scene.key;
    if (!isMinigameKey(minigame)) {
        throw new Error(`No shift time for "${minigame}" in src/data/shiftTimes.ts.`);
    }
    const save = addPay(currentSave(scene), minigame, cents);

    startSession(scene, save);
    saveGame(save);
}

// On a preview site: every shop open, and the week and day that its address asks for.
export function previewSave(save: SaveData, search: string): SaveData {
    const [week, day] = [previewWeek(search), previewDay(search)];
    const inWeek = { ...save, ...(week ? skipToWeek(save.weeksPaid, week, START_DAY_MINUTES) : null) };

    return { ...inWeek, ...(day ? skipToDay(inWeek.dayMinutes, day) : null), jobs: openEveryShop(save.jobs) };
}

export function startGame(scene: Scene, stored: SaveData): void {
    const save = isPreviewSite(window.location.hostname) ? previewSave(stored, window.location.search) : stored;
    saveGame(save);
    startSession(scene, save);
    scene.scene.start('Overworld');
}

// A once-a-day game counts its shift at the start, so closing the page in the middle does not give the try back.
export function startShift(scene: Scene, minigame: string): void {
    scene.registry.set(SHIFT_KEY, minigame);
    if (isMinigameKey(minigame) && isOnceADay(minigame)) {
        const save = countShift(currentSave(scene), minigame);
        startSession(scene, save);
        saveGame(save);
    }
}

// Adds the flat time of the minigame that just ended to the clock, counts it as a shift today, and
// saves. Does nothing if none was running.
export function endShift(scene: Scene): void {
    const minigame = scene.registry.get(SHIFT_KEY) as string | undefined;
    if (minigame === undefined) {
        return;
    }

    scene.registry.remove(SHIFT_KEY);
    const save = currentSave(scene);
    const worked = isMinigameKey(minigame) && !isOnceADay(minigame) ? countShift(save, minigame) : save;
    const next = { ...worked, dayMinutes: worked.dayMinutes + shiftGameMinutes(minigame) };
    startSession(scene, next);
    saveGame(next);
}
