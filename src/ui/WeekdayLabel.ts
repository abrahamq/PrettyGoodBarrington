// The day of the week for minigames ('FRIDAY'), which each minigame puts inside its HUD panel. It shows no time:
// the game clock stands still during a minigame. The day comes from the save in play, like the Overworld's HUD.
import type { GameObjects, Scene } from 'phaser';
import { fullWeekdayName } from '../logic/clock.ts';
import type { ColorName } from '../palette.ts';
import { currentSave } from '../state/session.ts';
import { addPixelText, centeredX } from './text.ts';

export function addWeekday(scene: Scene, x: number, y: number, color: ColorName): GameObjects.Text {
    return addPixelText(scene, x, y, fullWeekdayName(currentSave(scene).dayMinutes), color);
}

export function addCenteredWeekday(scene: Scene, middle: number, y: number, color: ColorName): GameObjects.Text {
    return addWeekday(scene, centeredX(fullWeekdayName(currentSave(scene).dayMinutes), middle), y, color);
}
