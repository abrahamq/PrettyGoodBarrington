// The game clock for minigames: one line ('SAT  2:40PM') that each minigame puts inside its top right panel. It
// adds the time spent in the minigame so far to the save in play, so it ticks and agrees with the Overworld's HUD.
import type { GameObjects, Scene } from 'phaser';
import { clockText } from '../logic/clock.ts';
import type { ColorName } from '../palette.ts';
import { currentSave, shiftMinutesSoFar } from '../state/session.ts';
import { addPixelText } from './text.ts';

export function addGameClock(scene: Scene, x: number, y: number, color: ColorName): GameObjects.Text {
    const label = addPixelText(scene, x, y, '', color);

    const refresh = () => {
        const text = clockText(currentSave(scene).dayMinutes + shiftMinutesSoFar(scene));

        if (label.text !== text) {
            label.setText(text);
        }
    };

    refresh();
    scene.events.on('update', refresh);
    scene.events.once('shutdown', () => scene.events.off('update', refresh));

    return label;
}
