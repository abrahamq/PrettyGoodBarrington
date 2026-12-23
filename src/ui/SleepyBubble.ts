// The thought bubble over the player's head late at night: "zzz..." types itself out once, waits a moment, and goes away.
import type { GameObjects, Scene } from 'phaser';
import { colorNumber } from '../palette.ts';
import { addPixelText } from './text.ts';

const WORDS = 'zzz...';
const LETTER_MS = 280;
const HOLD_MS = 1200;
const HEAD = 24;
const WIDTH = 66;

export class SleepyBubble {
    private readonly shape: GameObjects.Graphics;
    private readonly label: GameObjects.Text;
    private readonly mapWidth: number;
    private side: 1 | -1 = 1;
    private elapsedMs = 0;

    constructor(scene: Scene, depth: number, mapWidth: number) {
        this.mapWidth = mapWidth;
        this.shape = scene.add.graphics().setDepth(depth).setVisible(false);
        this.label = addPixelText(scene, 0, 0, '', 'mountainNear').setDepth(depth).setVisible(false);
        this.draw();
    }

    get isDone(): boolean {
        return this.elapsedMs >= WORDS.length * LETTER_MS + HOLD_MS;
    }

    hide(): void {
        this.shape.setVisible(false);
        this.label.setVisible(false);
    }

    // Keeps the bubble over the player, whose feet are at (x, feetY). Near the map's east edge it hangs to the left.
    show(x: number, feetY: number, deltaMs: number): void {
        const side = x + WIDTH > this.mapWidth ? -1 : 1;
        if (side !== this.side) {
            this.side = side;
            this.draw();
        }

        this.elapsedMs += deltaMs;
        if (this.isDone) {
            this.hide();
            return;
        }

        const text = WORDS.slice(0, Math.floor(this.elapsedMs / LETTER_MS));
        const [left, top] = [Math.round(x), Math.round(feetY) - HEAD];

        this.shape.setPosition(left, top).setVisible(true);
        this.label.setPosition(left + (side === 1 ? 11 : -59), top - 27).setVisible(true);
        if (this.label.text !== text) {
            this.label.setText(text);
        }
    }

    // Two puffs and a cloud, up and to one side of the head. Drawn around (0, 0), the top of the head.
    private draw(): void {
        const box = (color: 'ink' | 'whiteCream', x: number, y: number, width: number, height: number) =>
            this.shape.fillStyle(colorNumber(color)).fillRect(this.side === 1 ? x : -x - width, y, width, height);
        const puff = (x: number, y: number, size: number) => {
            box('ink', x + 1, y, size - 2, size);
            box('ink', x, y + 1, size, size - 2);
            box('whiteCream', x + 1, y + 1, size - 2, size - 2);
        };

        this.shape.clear();
        puff(5, -4, 4);
        puff(9, -11, 6);
        box('ink', 9, -33, 52, 20);
        box('ink', 7, -32, 56, 18);
        box('ink', 6, -30, 58, 14);
        box('whiteCream', 9, -32, 52, 18);
        box('whiteCream', 7, -30, 56, 14);
    }
}
