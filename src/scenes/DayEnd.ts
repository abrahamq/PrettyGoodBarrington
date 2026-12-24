// The end-of-day screen, over the dark street: each business with its shifts and pay, one at a time, then the rent
// and the total. If the handyman dragged the player home, his fee comes off the total. On rent night the rent comes off the total, or the player is evicted, and then sees the leaderboard for the longest game. The first tap or key press
// shows everything at once; the next one goes on to the morning. The numbers come from src/state/night.ts.
import { Display, Scene, type GameObjects } from 'phaser';
import { DAY_ICON_TEXTURES } from '../art/textures.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';
import { scoreText } from '../logic/leaderboard.ts';
import { formatDollars } from '../logic/money.ts';
import { shortDollars } from '../logic/rent.ts';
import { colorHex, colorNumber, type ColorName } from '../palette.ts';
import type { DayLine, DayReport } from '../state/night.ts';
import { Panel } from '../ui/Panel.ts';
import { addPixelText, centeredX, pixelTextWidth, type PixelSize } from '../ui/text.ts';

export interface DayEndData {
    report: DayReport;
    // What the Overworld gets in the morning.
    morning: object;
}

// Nearly the whole screen, so every business fits.
const PANEL = { x: 40, y: 4, width: 400, height: 262 };
const LEFT = PANEL.x + 14;
const RIGHT = PANEL.x + PANEL.width - 14;
const SHIFTS_RIGHT = PANEL.x + 264;
// The list goes from here down to the line over the rent, with the rows as far apart as fits, up to MAX_ROW.
const LIST_TOP = PANEL.y + 32;
const RENT_LINE_Y = PANEL.y + 206;
const EXTRAS_GAP = 16;
const MAX_ROW = 20;
const ACTION_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ'];
const STARS = [[14, 30], [24, 84], [10, 150], [28, 206], [458, 40], [468, 110], [450, 176], [462, 232]];

// When things happen, in ms.
const SLIDE = [100, 600];
const FIRST_ROW = 800;
const ROW_GAP = 500;
const COUNT_MS = 1100;
const FEE_MS = 1000;
const FADE_MS = 500;

function part([start, end]: number[], ms: number): number {
    return Math.min(1, Math.max(0, (ms - start) / (end - start)));
}

function smooth(k: number): number {
    return k * k * (3 - 2 * k);
}

export class DayEnd extends Scene {
    private report!: DayReport;
    private morning!: object;
    private elapsedMs = 0;
    private leaving = false;
    // Each one draws a part of the screen as it stands at a moment.
    private steps: ((ms: number) => void)[] = [];
    private readyMs = 0;

    constructor() {
        super('DayEnd');
    }

    create({ report, morning }: DayEndData): void {
        this.report = report;
        this.morning = morning;
        this.elapsedMs = 0;
        this.leaving = false;
        this.steps = [];
        this.scene.bringToTop();

        this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('nightCard'), 0.62).setOrigin(0).setScrollFactor(0);
        this.addStars();
        new Panel(this, PANEL.x, PANEL.y, PANEL.width, PANEL.height, { shadow: true });
        this.add.rectangle(PANEL.x + 4, PANEL.y + 4, PANEL.width - 8, 20, colorNumber('teal')).setOrigin(0);
        const title = `${report.weekday} NIGHT`;
        addPixelText(this, centeredX(title, GAME_WIDTH / 2), PANEL.y + 10, title, 'cream');
        // The panel slides up into view; the dark cover and the stars stay.
        this.steps.push((ms) => this.cameras.main.setScroll(0, -Math.round(280 * (1 - smooth(part(SLIDE, ms))))));

        // The first night on the street is free here: the handyman's letter takes the money in the morning.
        const hasFee = report.lostCents > 0;
        const rows = report.shops.length + report.extras.length + Number(hasFee);
        const rowHeight = Math.min(MAX_ROW, Math.floor((RENT_LINE_Y - 12 - LIST_TOP - EXTRAS_GAP) / (rows - 1)));
        const extrasAt = FIRST_ROW + report.shops.length * ROW_GAP;
        const firstExtra = extrasAt + 300;
        const extrasDoneAt = firstExtra + report.extras.length * ROW_GAP;
        const extrasY = LIST_TOP + report.shops.length * rowHeight;
        report.shops.forEach((line, i) => this.addRow(line, LIST_TOP + i * rowHeight, FIRST_ROW + i * ROW_GAP));
        this.addExtrasHeader(extrasY, extrasAt);
        report.extras.forEach((line, i) => this.addRow(line, extrasY + EXTRAS_GAP + i * rowHeight, firstExtra + i * ROW_GAP));
        const totals = this.addTotals(extrasDoneAt + 200);
        if (hasFee) {
            const y = extrasY + EXTRAS_GAP + report.extras.length * rowHeight;
            this.showAt(
                totals.feeAt,
                this.add.image(LEFT + 8, y + 4, DAY_ICON_TEXTURES.wrench[0]),
                addPixelText(this, LEFT + 24, y, "HANDY MAN'S FEE", 'red'),
                this.addRight(y, `-${formatDollars(report.lostCents)}`, 'red')
            );
        }
        this.setUpInput();
        this.steps.forEach((step) => step(0));
    }

    update(_time: number, deltaMs: number): void {
        if (this.leaving) {
            return;
        }

        this.elapsedMs += deltaMs;
        this.steps.forEach((step) => step(this.elapsedMs));
    }

    private setUpInput(): void {
        const press = () => {
            if (this.elapsedMs < this.readyMs) {
                this.elapsedMs = this.readyMs;
            } else {
                this.next();
            }
        };
        const pressKey = (event: KeyboardEvent) => {
            if (ACTION_KEYS.includes(event.code) && !event.repeat) {
                press();
            }
        };

        this.input.on('pointerdown', press);
        this.input.keyboard?.on('keydown', pressKey);
        this.events.once('shutdown', () => {
            this.input.off('pointerdown', press);
            this.input.keyboard?.off('keydown', pressKey);
        });
    }

    private next(): void {
        if (this.leaving) {
            return;
        }
        this.leaving = true;

        const { red, green, blue } = Display.Color.IntegerToColor(colorNumber('nightCard'));
        this.cameras.main.fadeOut(FADE_MS, red, green, blue);
        this.cameras.main.once('camerafadeoutcomplete', () => {
            if (this.report.rent.kind === 'evicted') {
                this.showLongestGame();
            } else {
                this.scene.start('Overworld', this.morning);
            }
        });
    }

    // After an eviction, before the new Monday. The street is still there under this screen, so it stops first.
    private showLongestGame(): void {
        this.scene.stop('Overworld');
        this.scene.start('Leaderboard', { board: 'days', returnTo: 'Overworld', message: `YOU LASTED ${scoreText(this.report.daysLasted, 'days')}` });
    }

    private addStars(): void {
        const stars = STARS.map(([x, y]) => this.add.rectangle(x, y, 2, 2, colorNumber('gold')).setOrigin(0).setScrollFactor(0));
        this.steps.push((ms) => stars.forEach((star, i) => star.setSize((ms / 500 + STARS[i][0]) % 3 < 2 ? 2 : 1, 2)));
    }

    private showAt(atMs: number, ...parts: GameObjects.Components.Visible[]): void {
        this.steps.push((ms) => parts.forEach((one) => one.setVisible(ms >= atMs)));
    }

    private addRight(y: number, text: string, color: ColorName, size: PixelSize = 8, right = RIGHT): GameObjects.Text {
        return addPixelText(this, right - pixelTextWidth(text, size), y, text, color, size);
    }

    // A business: its icon, its name, how many shifts, and the pay counting up. It slides in a few pixels.
    private addRow(line: DayLine, y: number, atMs: number): void {
        const [frame, sway] = DAY_ICON_TEXTURES[line.icon];
        const icon = this.add.image(0, y + 4, frame);
        const name = addPixelText(this, 0, y, line.name, 'ink');
        const shifts = this.addRight(y, line.locked ? 'LOCKED' : `${line.shifts} ${line.shifts === 1 ? 'SHIFT' : 'SHIFTS'}`, 'ink', 8, SHIFTS_RIGHT);
        const pay = this.addRight(y, '', 'teal');
        // Nothing to report here today.
        const alpha = line.shifts > 0 ? 1 : 0.45;
        [icon, name, shifts].forEach((one) => one.setAlpha(alpha));
        this.showAt(atMs, icon, name, shifts, pay);

        this.steps.push((ms) => {
            const offset = Math.round(6 * (1 - part([atMs, atMs + 180], ms)));
            icon.setX(LEFT + 8 + offset);
            name.setX(LEFT + 24 + offset);
            if (sway) {
                icon.setTexture(ms % 1400 < 700 ? frame : sway);
            }
            if (line.shifts > 0) {
                this.setRight(pay, formatDollars(Math.round(line.payCents * part([atMs + 100, atMs + 400], ms))));
            }
        });
    }

    private setRight(label: GameObjects.Text, text: string, size: PixelSize = 8): void {
        if (label.text !== text) {
            label.setText(text).setX(RIGHT - pixelTextWidth(text, size));
        }
    }

    private addExtrasHeader(y: number, atMs: number): void {
        this.showAt(
            atMs,
            addPixelText(this, LEFT, y, 'EXTRAS', 'brick'),
            this.add.rectangle(LEFT + 54, y + 3, RIGHT - LEFT - 54, 2, colorNumber('parchment')).setOrigin(0)
        );
    }

    // The rent, then the total counting up. It stops for a moment before the handyman's fee comes off it, and again
    // before the rent does on rent night. Gives the moment for the fee's row.
    private addTotals(atMs: number): { feeAt: number } {
        const { rent, rentCents, openingCents, lostCents, closingCents } = this.report;
        const y = RENT_LINE_Y + 10;
        const totalAt = atMs + 600;
        const countedMs = totalAt + 100 + COUNT_MS;
        const feeAt = countedMs + 400;
        const feeTakenMs = lostCents > 0 ? feeAt + 400 + FEE_MS : countedMs;
        const settleMs = feeTakenMs + 700;
        // Saturday night: the last warning, in red.
        const dueTomorrow = rent.kind === 'later' && rent.days === 1;
        const due = rent.kind !== 'later' ? 'RENT DUE TONIGHT:' : dueTomorrow ? 'RENT DUE TOMORROW:' : `RENT DUE IN ${rent.days} DAYS:`;
        const label = addPixelText(this, LEFT, y, '', dueTomorrow ? 'red' : 'ink');
        const amount = this.addRight(y, shortDollars(rentCents), 'red');
        this.showAt(atMs, this.add.rectangle(LEFT, RENT_LINE_Y, RIGHT - LEFT, 2, colorNumber('wood')).setOrigin(0), label, amount);

        const total = this.addRight(PANEL.y + 235, '', 'teal', 16);
        this.showAt(totalAt, addPixelText(this, LEFT, PANEL.y + 235, 'TOTAL:', 'ink', 16), total);

        this.steps.push((ms) => {
            const paid = rent.kind === 'paid' && ms >= settleMs;
            const earned = openingCents + (closingCents + lostCents - openingCents) * smooth(part([totalAt + 100, countedMs], ms));
            const fee = lostCents * smooth(part([feeTakenMs - FEE_MS, feeTakenMs], ms));
            const taken = rent.kind === 'paid' ? rentCents * smooth(part([settleMs, settleMs + 800], ms)) : 0;

            label.setText(paid ? 'RENT PAID:' : due);
            this.setRight(amount, `${paid ? '-' : ''}${shortDollars(rentCents)}`);
            this.setRight(total, formatDollars(Math.round(earned - fee - taken)), 16);
            total.setColor(colorHex(fee > 0 && ms < feeTakenMs ? 'red' : 'teal'));
        });

        if (rent.kind === 'evicted') {
            this.addEvictedStamp(settleMs);
        }
        this.readyMs = rent.kind === 'later' ? feeTakenMs + 200 : settleMs + 1000;

        return { feeAt };
    }

    private addEvictedStamp(atMs: number): void {
        const middle = GAME_WIDTH / 2;
        const y = PANEL.y + 80;

        this.showAt(
            atMs,
            this.add.rectangle(middle - 134, y, 268, 56, colorNumber('ink')).setOrigin(0),
            this.add.rectangle(middle - 132, y + 2, 264, 52, colorNumber('red')).setOrigin(0),
            this.add.rectangle(middle - 130, y + 4, 260, 48, colorNumber('whiteCream')).setOrigin(0),
            addPixelText(this, centeredX('EVICTED!', middle, 24), y + 16, 'EVICTED!', 'red', 24)
        );
    }
}
