// Bizen's sushi bar. The rules live in src/logic/sushiBar.ts; this scene draws the current state every frame and passes on
// the player's moves. One thing is on screen at a time, with the ticket top left and the recipe book top right:
//   fill: tap fillings (or press 1-7), looking them up in the recipe book (tap it, or press R), then drag the mat up.
//   slice: swipe down across the roll. The tip of the knife makes the cut.
// On the first shift, a small hand points at each step with no clock running, and then at a New Yorker's patience strip.
// Quit: tap [B] QUIT, or press Escape, Backspace, X, or B.
// Back on the street, the sushi chef names the pay after a full shift (SushiBarResult).
import { Scene, type GameObjects, type Input } from 'phaser';
import { graphicsTarget, type PixelTarget } from '../../art/paint.ts';
import { BOOK_ICON, KNIFE, box, disc, paintSlice, paintStrip } from '../../art/sushiBar.ts';
import { FILLING_TEXTURES, TEXTURES, breakfastTexture } from '../../art/textures.ts';
import { playKitchenSound } from '../../audio/kitchenSounds.ts';
import { FILLINGS, RECIPES, SUSHI_BAR, type FillingId } from '../../data/sushiBar.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../../layout.ts';
import { dayKind } from '../../logic/day.ts';
import { formatDollars } from '../../logic/money.ts';
import {
    canRoll, cutAt, dismissCard, endLesson, hasFilling, newSushiBar, recipesAt, rollFlaw, rollTo, sliceWidths, tapFilling, toggleBook,
    updateSushiBar, type Flaw, type RollResult, type SushiBarState, type SushiEvent
} from '../../logic/sushiBar.ts';
import { colorHex, colorNumber, type ColorName } from '../../palette.ts';
import type { SushiBarResult } from '../../state/progress.ts';
import { bankPay, currentSave } from '../../state/session.ts';
import { Button } from '../../ui/Button.ts';
import { HandSign } from '../../ui/HandSign.ts';
import { addPixelText, centeredX, type PixelSize } from '../../ui/text.ts';
import { addCenteredWeekday } from '../../ui/WeekdayLabel.ts';

type Mode = 'title' | 'play' | 'end';
type Point = { x: number; y: number };
interface Area extends Point { width: number; height: number }

const DEPTH = { board: 1, ticket: 3, hud: 4, tray: 4, book: 6, card: 7, knife: 8, hand: 9, overlay: 20 };
const MAX_FRAME_MS = 50;

const START_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyA'];
const QUIT_KEYS = ['Escape', 'Backspace', 'KeyX', 'KeyB'];
const BOOK_KEY = 'KeyR';
const FILLING_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'];

const CENTER = GAME_WIDTH / 2;
const TICKET = { x: 8, y: 5, width: 148, height: 50 };
const CLOCK_X = 232;
const SIGN_X = 364;
const BOOK_BUTTON = { x: 430, y: 10 };
const TRAY = { x: 8, y: 223, size: 42, width: 46, gap: 52 };
const BOOK: Area = { x: 60, y: 68, width: 360, height: 146 };
const CARD: Area = { x: 132, y: 82, width: 216, height: 108 };
const MAT = { x: 170, width: 140, top: 84, bottom: 192, floor: 212 };
const BOARD: Area = { x: 124, y: 102, width: 232, height: 82 };
const ROLL: Area = { x: 140, y: 124, width: 200, height: 34 };
const PLATE: Area = { x: 136, y: 86, width: 208, height: 110 };
// A swipe has to start above the first line and end below the second to cut.
const SWIPE = { above: 132, below: 150 };
const CAPTION_Y = 65;
const QUIT_BUTTON: Area = { x: GAME_WIDTH - 88, y: GAME_HEIGHT - 36, width: 80, height: 26 };
const START_BUTTON: Area = { x: 170, y: 136, width: 140, height: 38 };
const HAND_SCALE = 2;
// The fingertip's distance from the left of the hand's art, in art pixels.
const FINGERTIP = 4;

const FLAW_WORDS: Record<Flaw, string> = { tooFast: 'ROLLED TOO FAST', tooSlow: 'ROLLED TOO SLOWLY', uneven: 'UNEVEN SLICES' };

function inside({ x, y }: Point, area: Area): boolean {
    return x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height;
}

interface SushiBarData {
    // The player's saved level (1-5), and the perfect rolls so far toward the next one.
    level?: number;
    progress?: number;
    skipTutorial?: boolean;
}

export class SushiBar extends Scene {
    private state!: SushiBarState;
    private mode: Mode = 'title';
    private nowMs = 0;
    // Where the drag on the mat started, and how far up the mat was.
    private drag: { y: number; progress: number } | null = null;
    // The swipe in progress: its last point, and whether it has been above the roll since its last cut.
    private swipe: { last: Point; armed: boolean } | null = null;
    private knifeAt: Point | null = null;

    private board!: GameObjects.Graphics;
    private ticket!: GameObjects.Graphics;
    private hud!: GameObjects.Graphics;
    private trays!: GameObjects.Graphics;
    private card!: GameObjects.Graphics;
    private knife!: GameObjects.Image;
    private bookIcon!: GameObjects.Image;
    private hand!: GameObjects.Image;
    private trayIcons: GameObjects.Image[] = [];
    private words = new Map<string, GameObjects.Text>();
    private used = new Set<string>();
    private bookPages!: GameObjects.Container;
    private bookLevel = 0;
    private overlay!: GameObjects.Container;
    private sign: HandSign | null = null;

    constructor() {
        super('SushiBar');
    }

    create(data: SushiBarData): void {
        const save = currentSave(this);
        this.state = newSushiBar(Date.now() | 0, {
            level: data?.level,
            perfects: data?.progress,
            day: dayKind(currentSave(this).dayMinutes),
            lesson: !data?.skipTutorial && !save.jobs.worked.bizen?.shifts
        });
        this.mode = 'title';
        this.nowMs = 0;
        this.drag = null;
        this.swipe = null;
        this.knifeAt = null;
        this.sign = null;
        this.words = new Map();
        this.trayIcons = [];
        this.bookLevel = 0;

        this.add.image(0, 0, TEXTURES.sushiBarBackground).setOrigin(0);
        this.board = this.add.graphics().setDepth(DEPTH.board);
        this.ticket = this.add.graphics().setDepth(DEPTH.ticket);
        this.hud = this.add.graphics().setDepth(DEPTH.hud);
        this.trays = this.add.graphics().setDepth(DEPTH.tray);
        this.card = this.add.graphics().setDepth(DEPTH.card);
        this.bookPages = this.add.container(0, 0).setDepth(DEPTH.book).setVisible(false);
        this.knife = this.add.image(0, 0, TEXTURES.sushiKnife).setOrigin(0).setDepth(DEPTH.knife).setVisible(false);
        this.hand = this.add.image(0, 0, breakfastTexture('hand')).setScale(HAND_SCALE).setDepth(DEPTH.hand).setVisible(false);
        this.bookIcon = this.add.image(BOOK_BUTTON.x, BOOK_BUTTON.y, TEXTURES.recipeBook).setOrigin(0).setDepth(DEPTH.hud);
        FILLINGS.forEach((filling, i) => {
            this.trayIcons.push(this.add.image(TRAY.x + i * TRAY.gap + 7, TRAY.y + 9, FILLING_TEXTURES[filling]).setOrigin(0).setDepth(DEPTH.tray));
        });
        addCenteredWeekday(this, CLOCK_X, 8, 'whiteCream').setDepth(DEPTH.hud);
        addPixelText(this, centeredX('BIZEN', SIGN_X, 16), 8, 'BIZEN', 'bizenRed', 16).setDepth(DEPTH.hud);
        this.overlay = this.add.container(0, 0).setDepth(DEPTH.overlay);
        new Button(this, QUIT_BUTTON.x, QUIT_BUTTON.y, QUIT_BUTTON.width, QUIT_BUTTON.height, '[B] QUIT', 'secondary', () => this.finish(false));

        this.input.keyboard?.on('keydown', this.handleKeyDown);
        this.input.on('pointerdown', this.handlePointerDown);
        this.input.on('pointermove', this.handlePointerMove);
        this.input.on('pointerup', this.handlePointerUp);
        this.events.once('shutdown', () => {
            this.input.keyboard?.off('keydown', this.handleKeyDown);
            this.input.off('pointerdown', this.handlePointerDown);
            this.input.off('pointermove', this.handlePointerMove);
            this.input.off('pointerup', this.handlePointerUp);
            this.input.setDefaultCursor('default');
        });

        this.showTitle();
        this.render();
    }

    update(_time: number, deltaMs: number): void {
        const dt = Math.min(deltaMs, MAX_FRAME_MS);
        this.nowMs += dt;
        if (this.mode === 'play') {
            this.act(updateSushiBar(this.state, dt));
            this.updateSign(dt);
            if (this.state.stage === 'done') {
                this.showEnd();
            }
        }
        this.render();
    }

    // Input

    private readonly handleKeyDown = (event: KeyboardEvent): void => {
        if (event.repeat) {
            return;
        }
        if (QUIT_KEYS.includes(event.code)) {
            this.finish(this.mode === 'end');
        } else if (this.mode !== 'play') {
            if (START_KEYS.includes(event.code)) {
                this.mode === 'title' ? this.start() : this.finish(true);
            }
        } else if (this.sign) {
            if (START_KEYS.includes(event.code)) {
                this.dismissSign();
            }
        } else if (event.code === BOOK_KEY) {
            this.act(toggleBook(this.state));
        } else if (FILLING_KEYS.includes(event.code)) {
            this.act(tapFilling(this.state, FILLINGS[FILLING_KEYS.indexOf(event.code)]));
        } else if (START_KEYS.includes(event.code)) {
            this.act(dismissCard(this.state));
        }
    };

    // Buttons handle their own taps; everything else comes here.
    private readonly handlePointerDown = (pointer: Input.Pointer, tappedObjects: GameObjects.GameObject[]): void => {
        if (tappedObjects.length > 0) {
            return;
        }
        const at = { x: pointer.x, y: pointer.y };
        if (this.mode === 'title') {
            if (inside(at, START_BUTTON)) {
                this.start();
            }
            return;
        }
        if (this.mode !== 'play') {
            return;
        }
        if (this.sign) {
            this.dismissSign();
            return;
        }
        if (this.state.stage === 'badRoll') {
            this.act(dismissCard(this.state));
            return;
        }
        if (at.x >= BOOK_BUTTON.x - 8 && at.y < BOOK_BUTTON.y + BOOK_ICON.height + 10) {
            this.drag = null;
            this.act(toggleBook(this.state));
            return;
        }
        const tray = Math.floor((at.x - TRAY.x) / TRAY.gap);
        if (at.y >= TRAY.y - 4 && tray >= 0 && tray < FILLINGS.length) {
            this.act(tapFilling(this.state, FILLINGS[tray]));
            return;
        }
        if (this.state.bookOpen) {
            if (inside(at, BOOK)) {
                this.act(toggleBook(this.state));
            }
            return;
        }
        if (canRoll(this.state) && at.x > MAT.x - 30 && at.x < MAT.x + MAT.width + 30 && Math.abs(at.y - this.matY() - 6) < 32) {
            this.drag = { y: at.y, progress: this.state.rolling.progress };
        } else if (this.state.stage === 'slice') {
            this.swipe = { last: at, armed: at.y < SWIPE.above };
            this.knifeAt = at;
        }
    };

    private readonly handlePointerMove = (pointer: Input.Pointer): void => {
        const at = { x: pointer.x, y: pointer.y };
        if (this.mode !== 'play') {
            return;
        }
        if (this.drag) {
            this.act(rollTo(this.state, this.drag.progress + (this.drag.y - at.y) / (MAT.bottom - MAT.top)));
        }
        this.knifeAt = at;
        if (this.swipe && this.state.stage === 'slice') {
            const { last, armed } = this.swipe;
            const above = armed || last.y < SWIPE.above || at.y < SWIPE.above;
            const crosses = above && last.y < SWIPE.below && at.y >= SWIPE.below;
            if (crosses) {
                // A fast swipe jumps between points, so the cut goes where the line between them meets the board.
                const x = last.x + (at.x - last.x) * (SWIPE.below - last.y) / (at.y - last.y);
                this.act(cutAt(this.state, (x - ROLL.x) / ROLL.width));
            }
            this.swipe = { last: at, armed: crosses ? false : above };
        }
    };

    private readonly handlePointerUp = (pointer: Input.Pointer): void => {
        this.drag = null;
        this.swipe = null;
        // A finger that is lifted leaves no knife behind; a mouse still points at something.
        if (pointer.wasTouch) {
            this.knifeAt = null;
        }
    };

    private act(next: SushiBarState): void {
        const before = this.state;
        this.state = next;
        if (next.stage !== before.stage) {
            this.drag = null;
            this.swipe = null;
        }
        if (next.lesson === 'newYorker' && before.lesson !== 'newYorker') {
            this.sign = new HandSign(this, {
                words: ['NEW YORKERS WANT', 'THEIR ROLLS ASAP'], centerX: CENTER, y: 100, size: 8,
                hand: { x: TICKET.x + TICKET.width + 4, y: TICKET.y + TICKET.height - 5, points: 'left' }
            });
        }
        next.events.forEach((event) => this.play(event));
    }

    private play(event: SushiEvent): void {
        switch (event.kind) {
            case 'filling':
                playKitchenSound(this, 'pop');
                break;
            case 'rolled':
            case 'cut':
                playKitchenSound(this, 'toasterDown');
                break;
            case 'full':
            case 'badRoll':
            case 'walkedOut':
                playKitchenSound(this, 'trash');
                break;
            case 'served':
            case 'levelUp':
                playKitchenSound(this, 'bell');
                break;
        }
    }

    private updateSign(dt: number): void {
        this.sign?.update(dt);
        if (this.sign?.readLongEnough) {
            this.dismissSign();
        }
    }

    private dismissSign(): void {
        if (this.sign?.canDismiss) {
            this.sign.destroy();
            this.sign = null;
            this.act(endLesson(this.state));
        }
    }

    private start(): void {
        this.mode = 'play';
        this.overlay.removeAll(true);
    }

    private finish(finished: boolean): void {
        // The end box has banked the pay already; a quit during play banks it here.
        if (this.mode === 'play') {
            bankPay(this, this.state.payCents);
        }
        const { level, perfects, payCents } = this.state;
        const result: SushiBarResult = { level, perfects, payCents, finished };
        this.scene.start('Overworld', { sushiBarResult: result });
    }

    // Overlays

    private showTitle(): void {
        const { x, y, width, height } = START_BUTTON;
        this.overlay.add([
            this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('bizenNight'), 0.75).setOrigin(0),
            addPixelText(this, centeredX('BIZEN', CENTER, 24), 92, 'BIZEN', 'bizenRed', 24),
            this.add.rectangle(x - 1, y - 1, width + 2, height + 2, colorNumber('ink')).setOrigin(0),
            this.add.rectangle(x, y, width, height, colorNumber('bizenRed')).setOrigin(0),
            this.add.rectangle(x, y + height - 3, width, 3, colorNumber('bizenRedDark')).setOrigin(0),
            addPixelText(this, centeredX('START', x + width / 2, 16), y + Math.round(height / 2) - 9, 'START', 'whiteCream', 16)
        ]);
    }

    private showEnd(): void {
        if (this.mode === 'end') {
            return;
        }
        this.mode = 'end';
        const { served, perfectRolls, tipCents, payCents } = this.state;
        bankPay(this, payCents);

        const [x, y, width, height] = [104, 30, 272, 210];
        this.overlay.add([
            this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('ink'), 0.6).setOrigin(0),
            this.add.rectangle(x - 3, y - 3, width + 6, height + 6, colorNumber('ink')).setOrigin(0),
            this.add.rectangle(x - 2, y - 2, width + 4, height + 4, colorNumber('whiteCream')).setOrigin(0),
            this.add.rectangle(x, y, width, 30, colorNumber('bizenRed')).setOrigin(0),
            this.add.rectangle(x, y + 30, width, 2, colorNumber('ink')).setOrigin(0),
            addPixelText(this, centeredX('SHIFT OVER', CENTER, 16), y + 7, 'SHIFT OVER', 'whiteCream', 16)
        ]);
        const rows: [string, string, ColorName][] = [
            ['ROLLS SERVED', String(served), 'ink'],
            ['PERFECT ROLLS', String(perfectRolls), 'ink'],
            ['TIPS', formatDollars(tipCents), 'ink'],
            ['EARNED', formatDollars(payCents), 'bizenRed']
        ];
        rows.forEach(([label, value, color], i) => {
            const rowY = y + 46 + i * 24;
            this.overlay.add([
                addPixelText(this, x + 24, rowY, label, 'ink'),
                addPixelText(this, x + width - 24 - value.length * 8, rowY, value, color),
                this.add.rectangle(x + 24, rowY + 14, width - 48, 1, colorNumber('riceGrain')).setOrigin(0)
            ]);
        });
        new Button(this, CENTER - 50, y + height - 42, 100, 28, '[A] DONE', 'primary', () => this.finish(true)).setDepth(DEPTH.overlay + 1);
    }

    // Drawing. Everything that can change is drawn again every frame. Words are kept by key, and hidden on a frame
    // that does not ask for them.

    private word(key: string, text: string, middle: number, y: number, color: ColorName, size: PixelSize = 8, depth: number = DEPTH.hud): GameObjects.Text {
        let object = this.words.get(key);
        if (!object) {
            object = addPixelText(this, 0, 0, text, color, size).setDepth(depth);
            this.words.set(key, object);
        }
        this.used.add(key);
        if (object.text !== text) {
            object.setText(text);
        }
        return object.setPosition(centeredX(text, middle, size), y).setColor(colorHex(color)).setVisible(true);
    }

    private render(): void {
        this.used.clear();
        for (const graphics of [this.board, this.ticket, this.hud, this.trays, this.card]) {
            graphics.clear();
        }
        this.hand.setVisible(false);
        const playing = this.mode !== 'title';

        this.renderHud();
        this.renderTrays();
        if (playing) {
            this.renderTicket();
            this.renderStage(graphicsTarget(this.board));
        }
        this.renderBook();
        this.renderKnife();
        this.renderLesson();
        this.words.forEach((object, key) => this.used.has(key) || object.setVisible(false));
    }

    private renderHud(): void {
        const { shiftLeftMs, payCents, level, perfects } = this.state;
        const seconds = Math.ceil(shiftLeftMs / 1000);
        const clock = seconds > 0 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'LAST ROLL';
        this.word('clock', clock, CLOCK_X, 20, seconds <= 15 ? 'taxiYellow' : 'whiteCream', 16);
        this.word('pay', formatDollars(payCents), SIGN_X, 30, 'whiteCream');
        this.word('level', `LEVEL ${level}`, SIGN_X, 43, 'riceShade');

        // The perfect rolls toward the next level fill in as small slices.
        const target = graphicsTarget(this.hud);
        if (level < SUSHI_BAR.levels.length) {
            for (let i = 0; i < SUSHI_BAR.perfectsToLevelUp; i++) {
                const x = CLOCK_X - 32 + i * 13;
                disc(target, x, 48, 5, i < perfects ? 'noriShine' : 'bizenTile');
                disc(target, x, 48, 4, i < perfects ? 'white' : 'bizenBlack');
                if (i < perfects) {
                    box(target, x - 1, 47, 3, 3, 'salmon');
                }
            }
        }
        const hop = this.state.bookNews && this.nowMs % 500 < 250 ? 3 : 0;
        this.bookIcon.setY(BOOK_BUTTON.y - hop);
    }

    private renderTrays(): void {
        const target = graphicsTarget(this.trays);
        FILLINGS.forEach((filling, i) => {
            const x = TRAY.x + i * TRAY.gap;
            const has = hasFilling(this.state.level, filling);
            const on = this.state.stage === 'fill' && this.state.fillings.includes(filling);
            box(target, x, TRAY.y, TRAY.width, TRAY.size, on ? 'whiteCream' : has ? 'bizenRedDark' : 'bizenBlack');
            box(target, x + 2, TRAY.y + 2, TRAY.width - 4, TRAY.size - 4, 'bizenBlack');
            this.trayIcons[i].setVisible(has);
        });
    }

    // A paper slip with a torn bottom edge: how many slices, of which roll.
    private renderTicket(): void {
        const { order, stage, stageMs, lesson } = this.state;
        if (stage === 'levelUp' || stage === 'done') {
            return;
        }
        const slide = stage === 'fill' && lesson !== 'book' && this.state.rolling.progress === 0 ? Math.min(0, stageMs / 2 - 160) : 0;
        const x = TICKET.x + Math.round(slide);
        const { y, width, height } = TICKET;
        const left = order.patienceMs === null ? 1 : Math.max(0, order.patienceLeftMs / order.patienceMs);
        const flashMs = SUSHI_BAR.walkOutFlashMs / SUSHI_BAR.flashes;
        const flashing = stage === 'walkedOut' || (left === 0 && -order.patienceLeftMs % flashMs < flashMs / 2);
        const target = graphicsTarget(this.ticket);
        const edge: ColorName = flashing ? 'ticketFlash' : 'ink';
        // The outline is thicker while it is red, so it shows from the corner of the eye.
        const line = flashing ? 4 : 2;

        box(target, x - line, y - line, width + line * 2, height + line, edge);
        for (let i = x; i < x + width; i += 12) {
            const tooth = Math.min(12, x + width - i);
            box(target, i - line, y + height, tooth + line * 2, line + 2, edge);
            box(target, i + 1, y + height + line + 2, tooth - 2, 2, edge);
        }
        box(target, x, y, width, height, 'whiteCream');
        for (let i = x; i < x + width; i += 12) {
            const tooth = Math.min(12, x + width - i);
            box(target, i + 1, y + height, tooth - 2, 2, 'whiteCream');
            box(target, i + 3, y + height + 2, tooth - 6, 2, 'whiteCream');
        }
        box(target, x, y, width, 5, 'bizenRed');
        for (let i = 4; i < width - 4; i += 12) {
            box(target, x + i, y + 2, 4, 1, 'whiteCream');
        }
        box(target, x + 40, y + 10, 1, 26, 'riceGrain');
        for (let i = 2; i < width - 2; i += 4) {
            box(target, x + i, y + 38, 2, 1, 'riceGrain');
        }
        this.word('slices', `${order.slices}x`, x + 21, y + 14, 'bizenRed', 16);
        this.word('roll', order.recipe.name, x + 47 + order.recipe.name.length * 4, y + 12, 'ink');
        this.word('rolls', 'ROLLS', x + 67, y + 25, 'steel');

        // The patience strip, as at the other shops: taxi tape for New Yorkers, teal for everyone else.
        if (order.patienceMs !== null) {
            box(target, x, y + 41, width, 8, order.newYorker ? 'taxiYellow' : 'riceGrain');
            if (order.newYorker) {
                for (let i = 0; i < Math.ceil(29 * left); i++) {
                    box(target, x + 2 + i * 5, y + 41 + (i % 2) * 4, 5, 4, 'ink');
                }
            } else {
                box(target, x, y + 41, width * left, 8, 'teal');
            }
        }
    }

    private renderStage(target: PixelTarget): void {
        const { stage, result, level } = this.state;
        switch (stage) {
            case 'fill':
                this.renderMat(target);
                break;
            case 'slice':
                this.renderRoll(target);
                break;
            case 'badRoll':
                this.renderRoll(target);
                this.renderCard();
                break;
            case 'plate':
                if (result) {
                    this.renderPlate(target, result);
                }
                break;
            case 'walkedOut':
                this.word('walkedOut', 'THEY LEFT!', CENTER, 130, 'whiteCream', 16);
                break;
            case 'levelUp':
                this.word('levelUp', `LEVEL ${level}`, CENTER, 100, 'bizenRed', 24);
                SUSHI_BAR.levels[level - 1].news.forEach((line, i) => this.word(`news${i}`, line, CENTER, 140 + i * 16, 'whiteCream'));
                break;
            case 'done':
                break;
        }
    }

    // The y of the mat's edge as it rolls up.
    private matY(): number {
        return MAT.bottom - (MAT.bottom - MAT.top) * this.state.rolling.progress;
    }

    private renderMat(target: PixelTarget): void {
        const { fillings, rolling } = this.state;
        const { x, width, floor } = MAT;
        box(target, x, 78, width, 122, 'noriGreen');
        box(target, x, 86, width, 114, 'white');
        for (let i = 0; i < 90; i++) {
            box(target, x + 3 + (i * 37) % 133, 88 + (i * 53) % 108, 3, 1, i % 3 ? 'riceGrainLight' : 'riceGrain');
        }
        fillings.forEach((filling, i) => paintStrip(target, filling, x, 174 - i * 20, width, 13));

        const y = Math.round(this.matY());
        box(target, x - 8, y, width + 16, floor - y, 'bamboo');
        for (let line = y; line < floor; line += 5) {
            box(target, x - 8, line, width + 16, 1, 'bambooDark');
        }
        box(target, x + 20, y, 2, floor - y, 'bizenRedDark');
        box(target, x + width - 22, y, 2, floor - y, 'bizenRedDark');
        if (rollFlaw(rolling) === 'tooFast') {
            this.renderSqueezed(target, x - 19, x + width + 8, y - 6);
        }
        const height = 10 + Math.round(12 * rolling.progress);
        const top = y - Math.round(height / 2);
        box(target, x - 11, top, width + 22, height, 'bambooDark');
        box(target, x - 11, top, width + 22, height - 3, 'bambooLight');
        box(target, x - 11, top + 3, width + 22, 1, 'bambooDark');
    }

    // The filling that comes out of both ends of a roll that was rolled too fast.
    private renderSqueezed(target: PixelTarget, left: number, right: number, y: number): void {
        this.state.fillings.forEach((filling, i) => {
            paintStrip(target, filling, left - (i % 2) * 4, y + i * 6, 12, 6);
            paintStrip(target, filling, right + (i % 2) * 4, y + i * 6, 12, 6);
        });
    }

    private renderRoll(target: PixelTarget): void {
        const { cuts, rolling } = this.state;
        box(target, BOARD.x, BOARD.y, BOARD.width, BOARD.height, 'cuttingBoard');
        box(target, BOARD.x, BOARD.y + BOARD.height - 4, BOARD.width, 4, 'cuttingBoardDark');
        box(target, BOARD.x, BOARD.y + 18, BOARD.width, 1, 'bambooDark');
        box(target, BOARD.x, BOARD.y + 60, BOARD.width, 1, 'bambooDark');
        const flaw = rollFlaw(rolling);
        let x: number = ROLL.x;
        sliceWidths(cuts).forEach((share, i) => {
            const width = share * ROLL.width;
            const gap = cuts.length > 0 ? 1 : 0;
            const lump = flaw === 'tooSlow' && i % 2 ? 4 : 0;
            box(target, x + gap, ROLL.y + lump, width - 2 * gap, ROLL.height - lump, 'noriGreen');
            box(target, x + gap, ROLL.y + 4 + lump, width - 2 * gap, 3, 'noriShine');
            x += width;
        });
        if (flaw === 'tooFast') {
            this.renderSqueezed(target, ROLL.x - 10, ROLL.x + ROLL.width - 2, ROLL.y + 3);
        }
    }

    // What went wrong with the roll, with a picture of it.
    private renderCard(): void {
        const target = graphicsTarget(this.card);
        const fast = rollFlaw(this.state.rolling) === 'tooFast';
        const { x, y, width, height } = CARD;
        box(target, x, y, width, height, 'bizenRedDark');
        box(target, x + 4, y + 4, width - 8, height - 8, 'whiteCream');
        this.word('cardTitle', fast ? 'TOO FAST!' : 'TOO SLOW!', CENTER, y + 14, 'bizenRed', 16, DEPTH.card);
        [0, 5, 2, 6, 1, 5, 0, 4].forEach((dent, i) => {
            const lump = fast ? 0 : dent;
            box(target, CENTER - 56 + i * 14, y + 38 + lump, 14, 24 - lump, 'noriGreen');
        });
        if (fast) {
            this.renderSqueezed(target, CENTER - 66, CENTER + 54, y + 39);
        }
        this.word('cardText', fast ? 'THE FILLING SQUEEZED OUT' : 'THE ROLL IS LUMPY', CENTER, y + 72, 'ink', 8, DEPTH.card);
        this.word('cardTip', this.state.lesson ? 'TRY THAT AGAIN' : 'SMALLER TIP', CENTER, y + 87, 'steel', 8, DEPTH.card);
    }

    private renderPlate(target: PixelTarget, result: RollResult): void {
        const { order, cuts, fillings, stageMs } = this.state;
        box(target, PLATE.x, PLATE.y, PLATE.width, PLATE.height, 'bizenRedDark');
        box(target, PLATE.x + 4, PLATE.y + 4, PLATE.width - 8, PLATE.height - 8, 'bizenNight');
        const columns = order.slices / 2;
        sliceWidths(cuts).slice(0, Math.floor(stageMs / 70)).forEach((share, i) => {
            const radius = Math.min(23, Math.max(8, Math.round(18 * Math.sqrt(share * order.slices))));
            const x = Math.round(PLATE.x + 4 + (PLATE.width - 8) / columns * (i % columns + 0.5));
            paintSlice(target, fillings, x, PLATE.y + 31 + Math.floor(i / columns) * 48, radius);
        });

        const pay = formatDollars(result.payCents);
        const words = {
            perfect: `PERFECT! ${pay} + ${formatDollars(result.tipCents)} TIP`,
            sloppy: `${pay} + ${formatDollars(result.tipCents)} TIP`,
            noTip: `${pay}, NO TIP`,
            noPay: 'NO PAY'
        }[result.grade];
        const why = result.wrongFillings > 0 ? (result.wrongFillings === 1 ? 'ONE WRONG FILLING' : 'WRONG RECIPE')
            : result.flaws.map((flaw) => FLAW_WORDS[flaw]).join(', ');
        this.word('result', words, CENTER, 72, 'whiteCream');
        this.word('why', why, CENTER, 203, 'gold');
    }

    // Two pages, three recipes each. They change only when the level does.
    private renderBook(): void {
        this.bookPages.setVisible(this.state.bookOpen);
        if (!this.state.bookOpen || this.bookLevel === this.state.level) {
            return;
        }
        this.bookLevel = this.state.level;
        this.bookPages.removeAll(true);
        const pages = this.add.graphics();
        const target = graphicsTarget(pages);
        const { x, y, width, height } = BOOK;
        this.bookPages.add(pages);
        box(target, x, y, width, height, 'bizenRedDark');
        box(target, x + 4, y + 4, width - 8, height - 8, 'whiteCream');
        box(target, x + width / 2 - 1, y + 4, 2, height - 8, 'riceShade');
        recipesAt(this.state.level).forEach((recipe) => {
            const i = RECIPES.indexOf(recipe);
            const left = x + (i < 3 ? 14 : width / 2 + 14);
            const top = y + 8 + (i % 3) * 45;
            if (recipe.level === this.state.level && recipe.level > 1) {
                box(target, left - 6, top - 2, 158, 43, 'gold');
            }
            this.bookPages.add(addPixelText(this, left, top + 1, recipe.name, 'ink'));
            recipe.fillings.forEach((filling, k) => {
                this.bookPages.add(this.add.image(left + k * 37, top + 14, FILLING_TEXTURES[filling]).setOrigin(0));
            });
        });
    }

    private renderKnife(): void {
        const at = this.knifeAt;
        const cutting = this.mode === 'play' && this.state.stage === 'slice' && !this.state.bookOpen && at !== null
            && at.y > 60 && at.y < TRAY.y - 6;
        this.knife.setVisible(cutting);
        this.input.setDefaultCursor(cutting ? 'none' : 'default');
        if (cutting) {
            this.knife.setPosition(Math.round(at.x) - KNIFE.tipX, Math.round(Math.min(at.y, 170)));
        }
    }

    // The first shift's captions, and the hand that shows what to do.
    private renderLesson(): void {
        const { lesson, stage, bookOpen, order, fillings, cuts, rolling } = this.state;
        if (this.mode !== 'play' || lesson === null || lesson === 'newYorker' || (stage !== 'fill' && stage !== 'slice')) {
            return;
        }
        const caption = (text: string) => this.word('caption', text, CENTER, CAPTION_Y, 'gold');
        const bob = Math.round(Math.abs(Math.sin(this.nowMs / 250)) * 4);
        const next = (order.recipe.fillings as readonly FillingId[]).find((filling) => !fillings.includes(filling));
        const extra = fillings.find((filling) => !(order.recipe.fillings as readonly FillingId[]).includes(filling));
        const pointAtTray = (filling: FillingId | undefined) => filling
            && this.point(TRAY.x + FILLINGS.indexOf(filling) * TRAY.gap + TRAY.width / 2, TRAY.y + 6 - bob, true);

        if (bookOpen) {
            ['FIND YOUR ROLL,', 'THEN TAP ITS', 'FILLINGS BELOW'].forEach((line, i) =>
                this.word(`find${i}`, line, BOOK.x + BOOK.width * 0.75, BOOK.y + 50 + i * 14, 'ink', 8, DEPTH.book + 0.5));
            pointAtTray(extra ?? next);
        } else if (lesson === 'book') {
            caption('TAP THE RECIPE BOOK');
            this.point(BOOK_BUTTON.x + BOOK_ICON.width / 2, BOOK_BUTTON.y + BOOK_ICON.height + bob, false);
        } else if (lesson === 'fill') {
            caption(extra ? 'TAP IT AGAIN TO TAKE IT OFF' : 'NOW THE REST. FORGOT? OPEN THE BOOK');
            pointAtTray(extra ?? next);
        } else if (lesson === 'roll') {
            caption('DRAG THE MAT UP, SLOW AND STEADY');
            if (!this.drag) {
                this.point(CENTER, this.matY() - 80 * (this.nowMs % 1600) / 1600 * (1 - rolling.progress), false);
            }
        } else if (lesson === 'slice') {
            caption(`SWIPE DOWN TO CUT ${order.slices} EVEN SLICES`);
            if (!this.swipe) {
                this.point(ROLL.x + ROLL.width * (cuts.length + 1) / order.slices, 112 + 50 * (this.nowMs % 1100) / 1100, false);
            }
        }
    }

    // Puts the fingertip at (x, y), with the hand below it, or above it when it points down.
    private point(x: number, y: number, down: boolean): void {
        const side = (this.hand.width / 2 - FINGERTIP) * HAND_SCALE;
        const half = this.hand.height * HAND_SCALE / 2;
        this.hand.setFlipY(down).setPosition(Math.round(x + side), Math.round(down ? y - half : y + half)).setVisible(true);
    }
}
