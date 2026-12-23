// The game clock for minigames: one line ('SAT  2:40PM') that each minigame puts inside its top right panel. It
// reads the save in play every frame, the same value the Overworld's HUD shows, so the two always agree.
import type { GameObjects, Scene } from 'phaser';
import { clockText } from '../logic/clock.ts';
import type { ColorName } from '../palette.ts';
import { currentSave } from '../state/session.ts';
import { addPixelText } from './text.ts';

export function addGameClock(scene: Scene, x: number, y: number, color: ColorName): GameObjects.Text {
    const label = addPixelText(scene, x, y, '', color);

    const refresh = () => {
        const text = clockText(currentSave(scene).dayMinutes);

        if (label.text !== text) {
            label.setText(text);
        }
    };

    refresh();
    scene.events.on('update', refresh);
    scene.events.once('shutdown', () => scene.events.off('update', refresh));

    return label;
}
