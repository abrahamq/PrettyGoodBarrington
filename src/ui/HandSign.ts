// A few words with a white edge and, for some, a small hand that jabs at what they are about. The first shift at SoCo and
// at Steam teaches with these instead of pop-ups.
import type { GameObjects, Scene } from 'phaser';
import { breakfastTexture } from '../art/textures.ts';
import { colorHex } from '../palette.ts';
import { addPixelText, centeredX, type PixelSize } from './text.ts';

export interface SignSpec {
    words: string[];
    centerX: number;
    y: number;
    size: PixelSize;
    // Where the fingertip goes, and which way the hand points.
    hand: { x: number; y: number; points: 'up' | 'left' } | null;
}

const DEPTH = 20;
const SCALE = 2;
// The fingertip's distance from the left of the hand's art, in art pixels.
const FINGERTIP = 4;
// A sign that holds the game still goes away at a tap, or after this long.
const READ_MS = 7000;
// Taps this soon after the words appear are meant for the game, not for them.
const TAP_GUARD_MS = 500;

export class HandSign {
    ms = 0;
    private readonly spec: SignSpec;
    private readonly hand: GameObjects.Image | null;
    private readonly words: GameObjects.Text[];

    constructor(scene: Scene, spec: SignSpec) {
        const { words, centerX, y, size, hand } = spec;
        this.spec = spec;
        this.hand = hand && scene.add.image(0, 0, breakfastTexture('hand')).setScale(SCALE).setAngle(hand.points === 'up' ? 0 : -90).setDepth(DEPTH);
        this.words = words.map((line, i) => addPixelText(scene, centeredX(line, centerX, size), y + i * (size + 3), line, 'ink', size)
            .setStroke(colorHex('whiteCream'), 4).setDepth(DEPTH));
        this.update(0);
    }

    get canDismiss(): boolean {
        return this.ms >= TAP_GUARD_MS;
    }

    get readLongEnough(): boolean {
        return this.ms >= READ_MS;
    }

    // From 0 to 1 over the time a sign stays up by itself.
    get readShare(): number {
        return Math.min(1, this.ms / READ_MS);
    }

    update(delta: number): void {
        this.ms += delta;
        const spot = this.spec.hand;
        if (!this.hand || !spot) {
            return;
        }
        const back = Math.round(3 - 3 * Math.cos(this.ms / 130)) + (this.hand.height * SCALE) / 2;
        const side = (this.hand.width / 2 - FINGERTIP) * SCALE;
        if (spot.points === 'up') {
            this.hand.setPosition(spot.x + side, spot.y + back);
        } else {
            this.hand.setPosition(spot.x + back, spot.y - side);
        }
    }

    destroy(): void {
        this.hand?.destroy();
        this.words.forEach((line) => line.destroy());
    }
}
