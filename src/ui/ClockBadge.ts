// The game clock for minigames: one small panel ('SAT  2:40PM') in the same place in each of them. It reads the
// save in play every frame, the same value the Overworld's HUD shows, so the two always agree.
import type { Scene } from 'phaser';
import { clockText } from '../logic/clock.ts';
import { currentSave } from '../state/session.ts';
import { CLOCK_BADGE } from './clockBadgeLayout.ts';
import { Panel } from './Panel.ts';
import { addPixelText } from './text.ts';

export function addClockBadge(scene: Scene): void {
    const { x, y, width, height, padding, depth } = CLOCK_BADGE;

    new Panel(scene, x, y, width, height, { shadow: true }).setDepth(depth);
    const label = addPixelText(scene, x + padding, y + padding, '', 'ink').setDepth(depth);

    const refresh = () => {
        const text = clockText(currentSave(scene).dayMinutes);

        if (label.text !== text) {
            label.setText(text);
        }
    };

    refresh();
    scene.events.on('update', refresh);
    scene.events.once('shutdown', () => scene.events.off('update', refresh));
}
