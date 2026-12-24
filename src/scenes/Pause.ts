// Pause screen: the UI scene launches it over the street. It pauses the Overworld and the UI, so the clock stands still.
// It comes after UI in the scene list in main.ts, so it draws on top.
// Escape, Backspace, or P resumes.
import { Scene } from 'phaser';
import { CENTER_X, GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';
import { colorNumber } from '../palette.ts';
import { Menu, menuSize, type MenuItem } from '../ui/Menu.ts';
import type { Overworld } from './Overworld.ts';

const PAUSED_SCENES = ['Overworld', 'UI'];
const HEADING = ['PAUSED'];
const DIM_ALPHA = 0.5;

export class Pause extends Scene {
    constructor() {
        super('Pause');
    }

    create(): void {
        for (const key of PAUSED_SCENES) {
            this.scene.pause(key);
        }

        const items: MenuItem[] = [
            { label: 'RESUME', onSelect: this.resume },
            { label: 'QUIT TO TITLE', onSelect: this.quit }
        ];
        const { height } = menuSize(items.map((item) => item.label), HEADING);

        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('ink'), DIM_ALPHA).setOrigin(0);
        new Menu(this, CENTER_X, Math.round((GAME_HEIGHT - height) / 2), items, { heading: HEADING, onCancel: this.resume });
        this.input.keyboard?.on('keydown-P', this.resume);
    }

    private readonly resume = (): void => {
        for (const key of PAUSED_SCENES) {
            this.scene.resume(key);
        }
        this.scene.stop();
    };

    private readonly quit = (): void => {
        (this.scene.get('Overworld') as Overworld).backToTitle();
        this.scene.stop();
    };
}
