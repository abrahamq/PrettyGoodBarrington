// The dark card that opens a day: the weekday and the time over the whole screen, HUD included.
import type { GameObjects, Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';
import { colorNumber } from '../palette.ts';
import { addPixelText, centeredX } from './text.ts';

const DEPTH = 100;
const TEXT_IN_MS = 400;
const HOLD_MS = 900;
const TEXT_OUT_MS = 350;
const LIFT_MS = 500;
// Fades move in a few visible steps, like the rest of the pixel art.
const STEPPED = { ease: 'Stepped', easeParams: [6] };

export class DayCard {
    private readonly parts: GameObjects.GameObject[];

    // `onLifted` runs once the card has faded away.
    constructor(scene: Scene, weekday: string, time: string, onLifted: () => void) {
        const middle = GAME_WIDTH / 2;
        const cover = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('nightCard')).setOrigin(0).setDepth(DEPTH);
        const words = [
            addPixelText(scene, centeredX(weekday, middle, 24), 112, weekday, 'cream', 24),
            addPixelText(scene, centeredX(time, middle), 146, time, 'gold')
        ];
        words.forEach((word) => word.setDepth(DEPTH).setAlpha(0));
        this.parts = [cover, ...words];

        scene.tweens.chain({
            tweens: [
                { targets: words, alpha: 1, duration: TEXT_IN_MS, ...STEPPED },
                { targets: words, alpha: 0, delay: HOLD_MS, duration: TEXT_OUT_MS, ...STEPPED },
                { targets: cover, alpha: 0, duration: LIFT_MS, ...STEPPED }
            ],
            onComplete: onLifted
        });
    }

    destroy(): void {
        this.parts.forEach((part) => part.destroy());
    }
}
