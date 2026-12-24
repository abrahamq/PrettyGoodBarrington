// A letter, from the landlord or the handyman: an envelope drops in and opens, the letter rises out of it, and the words write
// themselves. The first tap or key press shows the whole letter at once; the next one puts it away.
import { Math as PhaserMath, type GameObjects, type Scene, type Types } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';
import { DAY_ICON_TEXTURES } from '../art/textures.ts';
import { colorHex, colorNumber, type ColorName } from '../palette.ts';
import { Button } from './Button.ts';
import { FONTS } from './text.ts';

const DEPTH = 50;
const ACTION_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ'];
// When each part of the scene starts and ends, in ms.
const DROP = [0, 700];
const RISE = [1000, 1800];
const WRITE = [1800, 3400];
const READY_MS = 3500;
const LEAVE_MS = 500;

const ENVELOPE = { x: 98, width: 284, height: 130 };
const PAPER = { x: 105, y: 16, width: 268, height: 238 };
const TEXT = { x: 122, y: 38, lineHeight: 16 };
// A letter with more lines than this starts higher, to stay clear of the button.
const USUAL_LINES = 11;
const LIFT_PER_LINE = 10;
const WRENCH = { x: 344, y: 28 };
const MIDDLE = GAME_WIDTH / 2;

export interface LetterOptions {
    lines: string[];
    // What the button that puts it away says.
    button: string;
    // The landlord's letter has a stamp. The handyman's has his wrench.
    from: 'landlord' | 'handyman';
}

// 0 before the span, 1 after it, and slowing down toward the end in between.
function eased([start, end]: number[], ms: number): number {
    const part = Math.min(1, Math.max(0, (ms - start) / (end - start)));

    return 1 - (1 - part) ** 3;
}

export class Letter {
    private readonly scene: Scene;
    private readonly onClose: () => void;
    private readonly blocker: GameObjects.Zone;
    private readonly shade: GameObjects.Rectangle;
    private readonly picture: GameObjects.Graphics;
    private readonly wrench: GameObjects.Image;
    private readonly options: LetterOptions;
    private readonly lines: GameObjects.Text[];
    private button?: Button;
    // A short look at the street before the envelope drops.
    private elapsedMs = -300;
    // The key press or tap that ended the scene before it must not count for the letter too.
    private readonly openedAt = performance.now();
    private leavingMs: number | null = null;

    constructor(scene: Scene, options: LetterOptions, onClose: () => void) {
        this.scene = scene;
        this.options = options;
        this.onClose = onClose;
        // Covers the whole screen, so a tap never reaches the street underneath.
        this.blocker = scene.add.zone(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0).setDepth(DEPTH).setInteractive();
        this.blocker.on('pointerdown', (pointer: { event: Event }, _x: number, _y: number, event: Types.Input.EventData) => {
            event.stopPropagation();
            if (pointer.event.timeStamp > this.openedAt) {
                this.press();
            }
        });
        this.shade = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('ink')).setOrigin(0).setDepth(DEPTH).setAlpha(0);
        this.picture = scene.add.graphics().setDepth(DEPTH);
        this.wrench = scene.add.image(WRENCH.x, 0, DAY_ICON_TEXTURES.wrench[0]).setOrigin(0).setDepth(DEPTH).setVisible(false);
        this.lines = options.lines.map((line) =>
            scene.add.text(TEXT.x, 0, line, { fontFamily: FONTS.dialogue, fontSize: '16px', color: colorHex('ink') }).setDepth(DEPTH).setVisible(false));
        scene.input.keyboard?.on('keydown', this.handleKey);
        scene.events.once('shutdown', () => scene.input.keyboard?.off('keydown', this.handleKey));
    }

    update(deltaMs: number): void {
        if (this.leavingMs !== null) {
            this.leavingMs += deltaMs;
            if (this.leavingMs >= LEAVE_MS) {
                this.destroy();
                this.onClose();
                return;
            }
        }

        this.elapsedMs += deltaMs;
        if (this.elapsedMs >= READY_MS && !this.button && this.leavingMs === null) {
            this.button = new Button(this.scene, MIDDLE - 76, 226, 152, 22, this.options.button, 'primary', () => this.press());
            this.button.setDepth(DEPTH);
        }
        this.draw();
    }

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (ACTION_KEYS.includes(event.code) && !event.repeat && event.timeStamp > this.openedAt) {
            this.press();
        }
    };

    private press(): void {
        if (this.elapsedMs < READY_MS) {
            this.elapsedMs = READY_MS;
        } else if (this.leavingMs === null) {
            this.leavingMs = 0;
            this.button?.destroy();
            this.button = undefined;
        }
    }

    private destroy(): void {
        this.scene.input.keyboard?.off('keydown', this.handleKey);
        this.button?.destroy();
        [this.blocker, this.shade, this.picture, this.wrench, ...this.lines].forEach((part) => part.destroy());
    }

    private draw(): void {
        const drop = eased(DROP, this.elapsedMs);
        const rise = eased(RISE, this.elapsedMs);
        const gone = this.leavingMs === null ? 0 : eased([0, LEAVE_MS], this.leavingMs);
        // The envelope sinks off the screen while the letter comes up; at the end the letter flies off the top.
        const envelopeY = Math.round(-140 + 210 * drop + 250 * rise);
        const lift = Math.round(-290 * gone);
        const paperY = Math.round(envelopeY + 8 + (PAPER.y - envelopeY - 8) * rise) + lift;

        this.shade.setAlpha(0.45 * drop * (1 - gone));
        this.picture.clear();
        if (rise < 1) {
            this.drawEnvelopeBack(envelopeY, rise > 0);
        }
        if (rise > 0) {
            this.drawPaper(paperY, rise < 1 ? envelopeY + ENVELOPE.height - 4 : Infinity);
        }
        if (rise < 1) {
            this.drawEnvelopeFront(envelopeY, rise > 0);
        }

        const written = Math.min(1, Math.max(0, (this.elapsedMs - WRITE[0]) / (WRITE[1] - WRITE[0]))) * this.lines.length;
        const top = paperY - PAPER.y + TEXT.y - Math.max(0, this.lines.length - USUAL_LINES) * LIFT_PER_LINE;
        this.lines.forEach((line, i) => line.setVisible(i < written).setY(top + i * TEXT.lineHeight));
    }

    private rect(color: ColorName, x: number, y: number, width: number, height: number, bottom = Infinity): void {
        const shown = Math.min(height, bottom - y);
        if (shown > 0) {
            this.picture.fillStyle(colorNumber(color)).fillRect(x, y, width, shown);
        }
    }

    // A flap: a triangle as wide as the envelope, with its tip in the middle.
    private flap(color: ColorName, y: number, tipY: number): void {
        const { x, width } = ENVELOPE;
        this.picture.fillStyle(colorNumber(color)).fillTriangle(x + 1, y, MIDDLE, tipY, x + width - 1, y);
    }

    private drawEnvelopeBack(y: number, open: boolean): void {
        const { x, width, height } = ENVELOPE;
        if (open) {
            this.flap('ink', y, y - 62);
            this.flap('envelopeInside', y, y - 60);
        }
        this.rect('ink', x, y - 1, width, height + 2);
        this.rect(open ? 'envelopeInside' : 'parchment', x + 1, y, width - 2, height);
    }

    private drawEnvelopeFront(y: number, open: boolean): void {
        const { x, width, height } = ENVELOPE;
        if (!open) {
            this.flap('wood', y, y + 72);
            this.flap('envelopeFlap', y, y + 70);
            // The wax seal.
            this.rect('ink', MIDDLE - 9, y + 59, 18, 18);
            this.rect('red', MIDDLE - 8, y + 60, 16, 16);
            this.rect('awning', MIDDLE - 6, y + 62, 5, 5);
            return;
        }

        const corner = (px: number, py: number) => new PhaserMath.Vector2(px, py);
        this.picture.fillStyle(colorNumber('parchment')).fillPoints([
            corner(x + 1, y), corner(MIDDLE, y + 62), corner(x + width - 1, y), corner(x + width - 1, y + height), corner(x + 1, y + height)
        ], true);
        this.picture.lineStyle(2, colorNumber('envelopeInside'))
            .lineBetween(x + 1, y, MIDDLE, y + 62).lineBetween(MIDDLE, y + 62, x + width - 1, y);
    }

    // The letter, with its stamp or its wrench. Nothing is drawn below `bottom`, the envelope's edge.
    private drawPaper(y: number, bottom: number): void {
        const { x, width, height } = PAPER;
        this.rect('ink', x + 2, y + 2, width, height, bottom);
        this.rect('ink', x, y, width, height, bottom);
        this.rect('whiteCream', x + 1, y + 1, width - 2, height - 2, bottom);

        if (this.options.from === 'handyman') {
            this.wrench.setVisible(y + 12 < bottom).setY(y + 12).setCrop(0, 0, 12, Math.min(12, bottom - y - 12));
            return;
        }

        this.rect('red', 340, y + 10, 20, 24, bottom);
        this.rect('gold', 342, y + 12, 16, 20, bottom);
        this.rect('sky', 342, y + 12, 16, 8, bottom);
        this.rect('mountainNear', 345, y + 19, 10, 7, bottom);
        this.rect('grassDark', 342, y + 25, 16, 7, bottom);
    }}
