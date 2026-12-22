// The save that is in play right now. Scenes share it through Phaser's game-wide registry.
import type { Scene } from 'phaser';
import { addPay } from './progress.ts';
import type { SaveData } from './save.ts';
import { saveGame } from './saveSync.ts';

const SESSION_KEY = 'currentSave';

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
