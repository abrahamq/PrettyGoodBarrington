// The handyman's bill, after his letter: his share of the day's pay, worked out one part at a time, and then the money
// leaving the player's account. The first tap or key press shows the end at once; the next one closes it.
import type { GameObjects, Scene, Types } from 'phaser';
import { DAY_ICON_TEXTURES } from '../art/textures.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';
import { formatDollars } from '../logic/money.ts';
import { colorHex, colorNumber } from '../palette.ts';
import { Button } from './Button.ts';
import { Panel } from './Panel.ts';
import { addPixelText, centeredX, pixelTextWidth } from './text.ts';

export interface HandymanFeeOptions {
    share: number;
    earnedCents: number;
    feeCents: number;
    // The player's money before and after.
    fromCents: number;
    toCents: number;
}

const DEPTH = 50;
const ACTION_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ'];
const PANEL = { x: 100, y: 62, width: 280, height: 164 };
const MIDDLE = GAME_WIDTH / 2;
const SUM_Y = PANEL.y + 54;
const MONEY_Y = PANEL.y + 106;

// When things happen, in ms.
const SHARE_AT = 400;
const EARNED_AT = 900;
const FEE_AT = 1600;
const MONEY_AT = 2200;
const TAKE = [2900, 4700];
const READY_MS = 4900;
// Coins drop out of the total while it goes down.
const COINS = 12;
const COIN_MS = 600;

export class HandymanFee {
    private readonly scene: Scene;
    private readonly options: HandymanFeeOptions;
    private readonly onClose: () => void;
    private readonly parts: { destroy(): void }[] = [];
    private readonly timed: { atMs: number; part: GameObjects.Components.Visible }[] = [];
    private readonly money: GameObjects.Text;
    private readonly coins: GameObjects.Graphics;
    private button?: Button;
    private elapsedMs = 0;
    private readonly openedAt = performance.now();

    constructor(scene: Scene, options: HandymanFeeOptions, onClose: () => void) {
        this.scene = scene;
        this.options = options;
        this.onClose = onClose;

        // Covers the whole screen, so a tap never reaches the street underneath.
        const blocker = scene.add.zone(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0).setDepth(DEPTH).setInteractive();
        blocker.on('pointerdown', (pointer: { event: Event }, _x: number, _y: number, event: Types.Input.EventData) => {
            event.stopPropagation();
            if (pointer.event.timeStamp > this.openedAt) {
                this.press();
            }
        });
        scene.input.keyboard?.on('keydown', this.handleKey);
        scene.events.once('shutdown', () => scene.input.keyboard?.off('keydown', this.handleKey));

        const panel = new Panel(scene, PANEL.x, PANEL.y, PANEL.width, PANEL.height, { shadow: true }).setDepth(DEPTH);
        const bar = scene.add.rectangle(PANEL.x + 4, PANEL.y + 4, PANEL.width - 8, 20, colorNumber('red')).setOrigin(0).setDepth(DEPTH);
        const title = "HANDY MAN'S FEE";
        const icon = scene.add.image(PANEL.x + 16, PANEL.y + 14, DAY_ICON_TEXTURES.wrench[0]).setDepth(DEPTH);
        this.parts.push(blocker, panel, bar, icon, this.text(centeredX(title, MIDDLE), PANEL.y + 10, title, 'cream'));

        this.addSum();
        const line = scene.add.rectangle(PANEL.x + 14, MONEY_Y - 18, PANEL.width - 28, 2, colorNumber('parchment')).setOrigin(0).setDepth(DEPTH);
        this.parts.push(line);
        this.at(MONEY_AT, this.text(PANEL.x + 16, MONEY_Y + 4, 'YOUR MONEY:', 'ink'));
        this.money = this.text(0, MONEY_Y, '', 'teal', 16);
        this.at(MONEY_AT, this.money);
        this.coins = scene.add.graphics().setDepth(DEPTH);
        this.parts.push(this.coins);
        this.draw();
    }

    // The money at this moment, for the HUD too.
    get shownCents(): number {
        const { fromCents, toCents } = this.options;

        return Math.round(fromCents + (toCents - fromCents) * this.taken);
    }

    update(deltaMs: number): void {
        this.elapsedMs += deltaMs;
        this.draw();
        if (this.elapsedMs >= READY_MS && !this.button) {
            this.button = new Button(this.scene, MIDDLE - 44, PANEL.y + PANEL.height - 32, 88, 22, '[A] OK', 'primary', () => this.press());
            this.button.setDepth(DEPTH);
        }
    }

    private get taken(): number {
        return Math.min(1, Math.max(0, (this.elapsedMs - TAKE[0]) / (TAKE[1] - TAKE[0])));
    }

    // 0.25 x the day's pay = the fee, with a small caption under each number.
    private addSum(): void {
        const { share, earnedCents, feeCents } = this.options;
        const words = [
            { text: String(share), caption: 'HIS CUT', color: 'ink', atMs: SHARE_AT },
            { text: 'x', caption: '', color: 'ink', atMs: EARNED_AT },
            { text: formatDollars(earnedCents), caption: "DAY'S PAY", color: 'teal', atMs: EARNED_AT },
            { text: '=', caption: '', color: 'ink', atMs: FEE_AT },
            { text: formatDollars(feeCents), caption: 'FEE', color: 'red', atMs: FEE_AT }
        ] as const;
        const widths = words.map(({ text, caption }) => Math.max(pixelTextWidth(text), pixelTextWidth(caption)));
        const gap = 10;
        let x = MIDDLE - (widths.reduce((sum, width) => sum + width, 0) + gap * (words.length - 1)) / 2;

        words.forEach(({ text, caption, color, atMs }, i) => {
            const middle = x + widths[i] / 2;
            this.at(atMs, this.text(centeredX(text, middle), SUM_Y - 6, text, color));
            this.at(atMs, this.text(centeredX(caption, middle), SUM_Y + 10, caption, 'wood'));
            x += widths[i] + gap;
        });
    }

    private text(x: number, y: number, text: string, color: 'ink' | 'cream' | 'teal' | 'red' | 'wood', size: 8 | 16 = 8): GameObjects.Text {
        const label = addPixelText(this.scene, x, y, text, color, size).setDepth(DEPTH);
        this.parts.push(label);

        return label;
    }

    private at(atMs: number, part: GameObjects.Components.Visible): void {
        this.timed.push({ atMs, part });
    }

    private draw(): void {
        this.timed.forEach(({ atMs, part }) => part.setVisible(this.elapsedMs >= atMs));

        const isTaking = this.taken > 0 && this.taken < 1 && this.options.fromCents > this.options.toCents;
        const text = formatDollars(this.shownCents);
        const right = PANEL.x + PANEL.width - 16;
        this.money.setText(text).setX(right - pixelTextWidth(text, 16)).setColor(colorHex(isTaking ? 'red' : 'teal'));
        this.drawCoins(right - pixelTextWidth(text, 16) / 2);
    }

    private drawCoins(middle: number): void {
        this.coins.clear();
        if (this.options.fromCents === this.options.toCents) {
            return;
        }

        const every = (TAKE[1] - TAKE[0] - COIN_MS) / (COINS - 1);
        for (let i = 0; i < COINS; i++) {
            const t = (this.elapsedMs - TAKE[0] - i * every) / COIN_MS;
            if (t > 0 && t < 1) {
                const x = Math.round(middle + ((i * 37) % 80) - 40 + (i % 2 ? 14 : -14) * t);
                const y = Math.round(MONEY_Y + 12 - 26 * t + 62 * t * t);
                this.coins.fillStyle(colorNumber('ink')).fillRect(x, y + 1, 7, 5).fillRect(x + 1, y, 5, 7);
                this.coins.fillStyle(colorNumber('amber')).fillRect(x + 1, y + 1, 5, 5);
                this.coins.fillStyle(colorNumber('gold')).fillRect(x + 2, y + 2, 2, 3);
            }
        }
    }

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (ACTION_KEYS.includes(event.code) && !event.repeat && event.timeStamp > this.openedAt) {
            this.press();
        }
    };

    private press(): void {
        if (this.elapsedMs < READY_MS) {
            this.elapsedMs = READY_MS;
            return;
        }

        this.scene.input.keyboard?.off('keydown', this.handleKey);
        this.button?.destroy();
        this.parts.forEach((part) => part.destroy());
        this.onClose();
    }
}
