// Scoop Stack, the SoCo Creamery minigame (docs/mocks/SoCo.dc.html). One cone's rules live in
// src/logic/scoopStack.ts and the shift (customers, levels, pay) in src/logic/scoopShift.ts; this scene draws the
// current state every frame and passes on input.
// Pick a flavor: tap its row on the flavor board, or press Up, Down, W, S, or 1-7. Cookie dough, birthday cake
// and Oreo unlock at levels 3, 4 and 5.
// Drop: tap anywhere else, tap [A] DROP, or press Space, Enter, Z, or A.
// Until the player has worked a shift to the end, a small hand and a few words teach the first two customers (Lesson, below).
// Quit: tap [B] QUIT, or press Escape, Backspace, X, or B. Quitting keeps the level and the pay from the cones served so far.
import { Scene, type GameObjects, type Input } from 'phaser';
import { addBoardText } from '../../art/boardLetters.ts';
import { FLAVOR_BOARD } from '../../art/scoopShop.ts';
import { SCOOP_TEXTURES, TEXTURES } from '../../art/textures.ts';
import type { StopId } from '../../data/stops.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../../layout.ts';
import { SCOOP_SHIFT } from '../../data/scoopShift.ts';
import { formatDollars } from '../../logic/money.ts';
import {
    advanceShift, newScoopShift, passedShift, settleCone, shiftTimeLeftMs, taxiMarks, tickShiftClock, type ScoopShiftState
} from '../../logic/scoopShift.ts';
import {
    SCOOP_STACK, dropScoop, landingY, scoopOffsets, selectFlavor, stepFlavor, updateScoopStack, wantedFlavor,
    wobbleFraction, wobbleLevel, type Flavor, type LossReason, type ScoopStackState, type WobbleLevel
} from '../../logic/scoopStack.ts';
import { dayKind } from '../../logic/day.ts';
import { PALETTE, colorNumber, type ColorName } from '../../palette.ts';
import type { MinigameResult } from '../../state/progress.ts';
import { bankPay, currentSave } from '../../state/session.ts';
import { Button } from '../../ui/Button.ts';
import { addCenteredWeekday } from '../../ui/WeekdayLabel.ts';
import { showBanner } from '../../ui/Banner.ts';
import { HandSign, type SignSpec } from '../../ui/HandSign.ts';
import { Panel } from '../../ui/Panel.ts';
import { addPixelText, centeredX, pixelTextWidth } from '../../ui/text.ts';

interface ScoopStackData {
    stopId?: StopId;
    // The player's saved Scoop Stack level.
    level?: number;
    // Good cones so far toward the next level.
    progress?: number;
    skipTutorial?: boolean;
}

// What the first shift teaches, in order. 'choose': pick the flavor they want. 'drop': until a scoop has landed.
// 'patience': the teal strip. Then nothing until a cone is finished, and a New Yorker comes in: 'newYorker', the taxi tape.
type Lesson = 'choose' | 'drop' | 'patience' | 'newYorker';

// The mockup puts the cone between the two lamps, right of the HUD panels.
const CONE_X = 275;
const CONE_LEFT = CONE_X - 13;
const SCOOP_LEFT = CONE_X - SCOOP_STACK.scoopWidth / 2;
// A scoop's sprite starts 14px above its bottom edge; its drips hang 3px lower, over the scoop below.
const SCOOP_RISE = 14;
const COUNTER_TOP_Y = 194;
const MAX_FRAME_MS = 100;
const END_DELAY_MS = 2400;
// The shift clock turns red for its last 10 seconds.
const LOW_TIME_S = 10;
// Above the lamps, clear of even an 8-scoop stack, so the finished cone stays in view.
const BANNER_TOP = 8;
const DROP_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyA'];
const QUIT_KEYS = ['Escape', 'Backspace', 'KeyX', 'KeyB'];
const STEP_KEYS: Record<string, 1 | -1> = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 };
const FLAVOR_KEYS: Record<string, Flavor> = Object.fromEntries(
    SCOOP_STACK.flavors.flatMap((flavor, i) => [[`Digit${i + 1}`, flavor], [`Numpad${i + 1}`, flavor]])
);
// A row of the flavor board, around its swatch: the chalk box, and the bigger area that takes a tap.
const ROW_BOX = { x: -4, y: -3, width: 124, height: 14 };
const ROW_TAP = { x: 348, y: -3, width: 124, height: 14 };

const DEPTH = { guide: 1, cone: 2, stack: 3, hud: 10, moving: 20 };

const MARGIN_X = 8;
const MARGIN_Y = 7;
const PADDING = 7;
const TITLE = { x: MARGIN_X, y: MARGIN_Y, width: 154, height: 49 };
const STACK = { x: MARGIN_X, y: 62, width: 154, height: 160 };
const METER = { x: STACK.x + PADDING, y: STACK.y + 143, width: STACK.width - 2 * PADDING, height: 8 };
// The picture of the finished cone in the ORDER panel, at the size of the real one.
const ORDER_CONE = { x: STACK.x + PADDING + SCOOP_STACK.scoopWidth / 2, topY: STACK.y + 96 };
const ORDER_ARROW_X = STACK.x + PADDING + SCOOP_STACK.scoopWidth + 5;
// From a scoop's bottom edge up to the middle of its ball.
const SCOOP_MIDDLE = 7;
// The highest a scoop in the ORDER picture may reach, just under the ORDER label. Big orders squeeze closer.
const ORDER_TOP_Y = STACK.y + 22;
// The customer's patience strip (taxi tape for an NY visitor): cells of 4px, black marks on the odd ones, right of the pay in the title panel.
const TAPE_CELLS = 2 * SCOOP_SHIFT.taxiMarks + 1;
const TAPE = { x: TITLE.x + TITLE.width - PADDING - TAPE_CELLS * 4, y: TITLE.y + 34 };
const TIP = { x: MARGIN_X, y: GAME_HEIGHT - MARGIN_Y - 35, width: 235, height: 35 };
const DROP_BUTTON = { x: GAME_WIDTH - MARGIN_X - 88, y: GAME_HEIGHT - MARGIN_Y - 30, width: 88, height: 30 };
const QUIT_BUTTON = { x: DROP_BUTTON.x - 6 - 80, y: GAME_HEIGHT - MARGIN_Y - 26, width: 80, height: 26 };
const TAPE_HAND = { x: TITLE.x + TITLE.width - 3, y: TAPE.y + 2, points: 'left' } as const;
const SIGNS: Record<Lesson, SignSpec> = {
    choose: { words: ['CHOOSE', 'FLAVOR'], centerX: 410, y: 191, size: 16, hand: { x: 410, y: 162, points: 'up' } },
    drop: { words: ['TAP TO', 'DROP'], centerX: 410, y: 172, size: 16, hand: null },
    patience: {
        words: ['CUSTOMERS WILL', 'WALK OUT IF YOU', "DON'T FINISH THE", 'ORDER IN TIME'],
        centerX: 254, y: 88, size: 8, hand: TAPE_HAND
    },
    newYorker: { words: ['NEW YORKERS HAVE', 'LESS PATIENCE'], centerX: 254, y: 88, size: 8, hand: TAPE_HAND }
};
const COUNT_WIDTH = pixelTextWidth('0/0', 16);

const FLAVOR_NAMES: Record<Flavor, string> = {
    vanilla: 'VANILLA',
    darkChoc: 'DARK CHOC',
    strawberry: 'STRAWBERRY',
    mintChip: 'MINT CHIP',
    cookieDough: 'COOKIE DOUGH',
    birthdayCake: 'BIRTHDAY CAKE',
    oreo: 'OREO'
};
// Names too long for the ORDER panel, beside the order's cone.
const SHORT_NAMES: Partial<Record<Flavor, string>> = { birthdayCake: 'B-DAY CAKE' };
const TIPS: Record<WobbleLevel | 'first' | 'wrongPick', string> = {
    first: 'DROP ON THE CONE',
    wrongPick: 'PICK IT ON THE BOARD',
    safe: 'NICE AND STEADY',
    warn: 'WAIT FOR THE SWAY',
    danger: 'TOO WOBBLY! WAIT'
};
const ENDINGS: Record<'won' | LossReason, string> = {
    won: 'STACKED!',
    spill: 'SPLAT!',
    topple: 'IT TOPPLED!',
    time: 'THEY LEFT!',
    wrongFlavor: 'WRONG FLAVOR!'
};
// A splatted scoop's drops: how far each flies sideways, and how high its arc goes.
const SPLAT_DROPS: [number, number][] = [[-22, 10], [-14, 16], [-7, 8], [8, 12], [15, 17], [23, 9]];
const SPLAT_COLORS: Record<Flavor, ColorName> = {
    vanilla: 'vanillaIce',
    darkChoc: 'bark',
    strawberry: 'pink',
    mintChip: 'mintLight',
    cookieDough: 'whiteCream',
    birthdayCake: 'cakeBatter',
    oreo: 'oreoCream'
};
const LEVEL_WORDS = { up: 'LEVEL UP!', down: 'LEVEL DOWN' };

// The step between scoops in the ORDER picture, so the whole order fits under the ORDER label.
function orderStep(scoops: number): number {
    const room = ORDER_CONE.topY - SCOOP_RISE - ORDER_TOP_Y;
    return scoops <= 1 ? SCOOP_STACK.scoopStep : Math.min(SCOOP_STACK.scoopStep, Math.floor(room / (scoops - 1)));
}

function tipFor(state: ScoopStackState): string {
    if (state.selected !== wantedFlavor(state)) {
        return TIPS.wrongPick;
    }
    return state.stack.length === 0 ? TIPS.first : TIPS[wobbleLevel(state)];
}

// x is the scoop's middle, measured from the middle of the cone; bottomY is where the scoop rests.
function placeScoop(sprite: GameObjects.Image, x: number, bottomY: number): void {
    sprite.setPosition(Math.round(SCOOP_LEFT + x), Math.round(bottomY - SCOOP_RISE));
}

// A random function whose first number makes the next customer a New Yorker (newScoopCustomer).
function newYorkerFirst(): () => number {
    let first = true;
    return () => {
        const value = first ? 0 : Math.random();
        first = false;
        return value;
    };
}

export class ScoopStack extends Scene {
    private shift!: ScoopShiftState;
    private stopId: StopId = 'soco';
    private ended = false;
    private lesson: { kind: Lesson; sign: HandSign } | null = null;
    // The first finished cone brings in a New Yorker, once.
    private newYorkerNext = false;
    private stackSprites: GameObjects.Image[] = [];
    private orderSprites: GameObjects.Image[] = [];
    private clearBanner: (() => void) | null = null;
    private splatBits: GameObjects.Rectangle[] = [];
    // True while a finished cone's result shows, so drawing leaves its scoops to the animations.
    private frozen = false;
    private sliding!: GameObjects.Image;
    private falling!: GameObjects.Image;
    private flavorBox!: GameObjects.Graphics;
    private boardRows: { flavor: Flavor; name: GameObjects.Graphics; locked: GameObjects.GameObject[] }[] = [];
    private guide!: GameObjects.Graphics;
    private levelText!: GameObjects.Text;
    private payText!: GameObjects.Text;
    private tape: GameObjects.Rectangle[] = [];
    private countText!: GameObjects.Text;
    private marker!: GameObjects.Rectangle;
    private orderArrow!: GameObjects.Graphics;
    private orderStep: number = SCOOP_STACK.scoopStep;
    private wantedText!: GameObjects.Text;
    private nextText!: GameObjects.Text;
    private tipText!: GameObjects.Text;

    constructor() {
        super('ScoopStack');
    }

    // The cone being stacked now.
    private get state(): ScoopStackState {
        return this.shift.cone;
    }

    create(data: ScoopStackData): void {
        this.stopId = data?.stopId ?? 'soco';
        this.shift = newScoopShift(data?.level ?? 1, Math.random, data?.progress ?? 0, dayKind(currentSave(this).dayMinutes));
        // For the first shift, a local who doesn't start with vanilla, which is picked already.
        const first = !data?.skipTutorial && !currentSave(this).jobs.worked.soco?.shifts;
        while (first && (this.shift.customer.nyVisitor || this.state.order[0] === this.state.selected)) {
            this.shift = newScoopShift(data?.level ?? 1, Math.random, data?.progress ?? 0, this.shift.day);
        }
        this.lesson = null;
        this.newYorkerNext = first;
        this.ended = false;
        this.stackSprites = [];
        this.orderSprites = [];
        this.tape = [];
        this.clearBanner = null;
        this.splatBits = [];
        this.frozen = false;
        this.boardRows = [];

        this.add.image(0, 0, TEXTURES.socoBackground).setOrigin(0);
        this.addFlavorBoard();
        this.showUnlockedFlavors();
        this.guide = this.add.graphics().setDepth(DEPTH.guide);
        this.add.image(CONE_LEFT, SCOOP_STACK.coneTopY, TEXTURES.cone).setOrigin(0).setDepth(DEPTH.cone);

        this.falling = this.add.image(0, 0, SCOOP_TEXTURES.vanilla).setOrigin(0).setDepth(DEPTH.moving).setVisible(false);
        this.sliding = this.add.image(0, 0, SCOOP_TEXTURES.vanilla).setOrigin(0).setDepth(DEPTH.moving);

        this.addTitlePanel();
        this.addStackPanel();
        this.addTipPanel();
        new Button(this, QUIT_BUTTON.x, QUIT_BUTTON.y, QUIT_BUTTON.width, QUIT_BUTTON.height, '[B] QUIT', 'secondary', () => this.quit());
        new Button(this, DROP_BUTTON.x, DROP_BUTTON.y, DROP_BUTTON.width, DROP_BUTTON.height, '[A] DROP', 'primary', () => this.drop());

        if (first) {
            this.teach('choose');
        }

        this.input.keyboard?.on('keydown', this.handleKey);
        this.input.on('pointerdown', this.handleTap);
        this.events.once('shutdown', () => {
            this.input.keyboard?.off('keydown', this.handleKey);
            this.input.off('pointerdown', this.handleTap);
        });

        this.render();
    }

    update(_time: number, deltaMs: number): void {
        if (this.ended) {
            return;
        }

        const delta = Math.min(deltaMs, MAX_FRAME_MS);

        if (this.updateLesson(delta)) {
            this.render();
            return;
        }

        this.shift = tickShiftClock(this.shift, delta);
        if (this.shift.phase === 'done') {
            this.endShift();
            return;
        }

        if (this.shift.phase === 'cone') {
            this.shift = { ...this.shift, cone: updateScoopStack(this.state, delta) };
            if (this.state.status !== 'playing') {
                this.shift = settleCone(this.shift);
                this.render();
                this.frozen = true;
                this.showConeResult();
            }
        } else if (this.shift.phase === 'result') {
            const bringNewYorker = this.newYorkerNext && this.shift.counts.good > 0;
            this.shift = advanceShift(this.shift, delta, bringNewYorker ? newYorkerFirst() : Math.random);
            if (this.shift.phase === 'cone') {
                this.nextCone();
                if (bringNewYorker) {
                    this.newYorkerNext = false;
                    this.teach('newYorker');
                }
            }
        }

        this.render();
    }

    // Input

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (event.repeat) {
            return;
        }
        if (DROP_KEYS.includes(event.code)) {
            this.drop();
        } else if (QUIT_KEYS.includes(event.code)) {
            this.quit();
        } else if (event.code in STEP_KEYS) {
            this.change((state) => stepFlavor(state, STEP_KEYS[event.code]));
        } else if (event.code in FLAVOR_KEYS) {
            this.change((state) => selectFlavor(state, FLAVOR_KEYS[event.code]));
        }
    };

    // A tap anywhere drops the scoop, except on a button or a flavor row (they handle their own taps).
    private readonly handleTap = (_pointer: Input.Pointer, tappedObjects: GameObjects.GameObject[]): void => {
        if (tappedObjects.length === 0) {
            this.drop();
        }
    };

    private drop(): void {
        if (this.reading) {
            this.stopReading();
        } else if (this.lesson?.kind !== 'choose') {
            this.change(dropScoop);
        }
    }

    private change(action: (state: ScoopStackState) => ScoopStackState): void {
        this.stopReading();
        if (!this.ended && this.shift.phase === 'cone') {
            this.shift = { ...this.shift, cone: action(this.state) };
        }
    }

    private quit(): void {
        if (!this.ended) {
            this.ended = true;
            bankPay(this, this.shift.payCents);
            this.finish({ stopId: this.stopId, passed: false, score: 0, scoopLevel: this.shift.progress.level, scoopGood: this.shift.progress.good });
        }
    }

    // Drawing

    private render(): void {
        const state = this.state;
        const wanted = wantedFlavor(state);
        const offsets = scoopOffsets(state);

        while (this.stackSprites.length < state.stack.length) {
            const scoop = state.stack[this.stackSprites.length];
            this.stackSprites.push(this.add.image(0, 0, SCOOP_TEXTURES[scoop.flavor]).setOrigin(0).setDepth(DEPTH.stack));
        }
        // Once a cone's result shows, its scoops belong to the spill or topple animation.
        if (!this.frozen) {
            this.stackSprites.forEach((sprite, i) => {
                placeScoop(sprite, offsets[i], SCOOP_STACK.coneTopY - i * SCOOP_STACK.scoopStep);
            });
        }

        const sliding = state.status === 'playing' && !state.falling && this.lesson?.kind !== 'choose' && !this.reading;
        this.sliding.setTexture(SCOOP_TEXTURES[state.selected]);
        placeScoop(this.sliding, state.slideX, SCOOP_STACK.slideY);
        this.sliding.setVisible(sliding);
        this.drawGuide(sliding);

        if (!this.frozen) {
            this.falling.setVisible(state.falling !== null);
        }
        if (state.falling) {
            this.falling.setTexture(SCOOP_TEXTURES[state.falling.flavor]);
            placeScoop(this.falling, state.falling.x, state.falling.y);
        }

        const shift = this.shift;
        const secondsLeft = Math.ceil(shiftTimeLeftMs(shift) / 1000);
        const clock = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;
        this.levelText.setText(`LV ${shift.progress.level}  TIME ${clock}`);
        const clockColor = PALETTE[secondsLeft <= LOW_TIME_S ? 'brick' : 'wood'];
        if (this.levelText.style.color !== clockColor) {
            this.levelText.setColor(clockColor);
        }
        this.payText.setText(formatDollars(shift.payCents));
        const marks = taxiMarks(shift);
        // NY visitors get taxi tape (black marks on yellow); locals a teal strip that empties from the right.
        const nyVisitor = shift.customer.nyVisitor;
        this.tape.forEach((cell, k) => {
            if (nyVisitor) {
                cell.setFillStyle(colorNumber(k % 2 === 1 && (k - 1) / 2 < marks ? 'ink' : 'taxiYellow'));
            } else {
                cell.setFillStyle(colorNumber((k - 1) / 2 < marks ? 'teal' : 'parchment'));
            }
        });

        this.countText.setText(`${state.stack.length}/${state.order.length}`);
        this.flavorBox.y = FLAVOR_BOARD.rowY[state.selected];
        this.marker.x = METER.x + 1 + Math.round(wobbleFraction(state) * (METER.width - 2)) - 1;

        // Once the round is over, keep the last "wants" and tip instead of naming a scoop that will never come.
        if (state.status === 'playing' && wanted) {
            const middleY = ORDER_CONE.topY - state.stack.length * this.orderStep - SCOOP_MIDDLE;

            this.orderArrow.y = middleY;
            this.wantedText.setText(SHORT_NAMES[wanted] ?? FLAVOR_NAMES[wanted]).setY(middleY - 4);
            this.nextText.setText(`${this.shift.customer.nyVisitor ? 'NY ' : ''}WANTS: ${FLAVOR_NAMES[wanted]}`);
            this.tipText.setText(tipFor(state));
        }
    }

    // A dotted line under the sliding scoop, down to the top of the stack, shows where it would fall.
    private drawGuide(visible: boolean): void {
        this.guide.clear();
        if (!visible) {
            return;
        }

        const x = Math.round(CONE_X + this.state.slideX) - 1;
        const bottom = landingY(this.state) - SCOOP_RISE - 4;

        this.guide.fillStyle(colorNumber('ink'), 0.4);
        for (let y = SCOOP_STACK.slideY + 8; y + 3 <= bottom; y += 6) {
            this.guide.fillRect(x, y, 1, 3);
        }
    }

    // The first shift's lessons

    // True while the game holds still for a lesson about patience.
    private get reading(): boolean {
        return this.lesson?.kind === 'patience' || this.lesson?.kind === 'newYorker';
    }

    private teach(kind: Lesson | null): void {
        this.lesson?.sign.destroy();
        this.lesson = null;
        if (!kind) {
            return;
        }
        this.lesson = { kind, sign: new HandSign(this, SIGNS[kind]) };
    }

    private stopReading(): void {
        if (this.reading && this.lesson?.sign.canDismiss) {
            this.teach(null);
        }
    }

    // Moves the lesson on. Returns true when the shift's clock should wait this frame.
    private updateLesson(delta: number): boolean {
        const lesson = this.lesson;
        if (!lesson) {
            return false;
        }
        lesson.sign.update(delta);

        switch (lesson.kind) {
            case 'choose':
                if (this.state.selected === wantedFlavor(this.state)) {
                    this.teach('drop');
                }
                return true;
            case 'drop':
                if (this.shift.phase !== 'cone' || this.state.falling) {
                    return false;
                }
                if (this.state.stack.length > 0) {
                    this.teach('patience');
                    return true;
                }
                // The scoop slides, but the customer's time does not run yet.
                this.shift = { ...this.shift, cone: { ...updateScoopStack(this.state, delta), elapsedMs: 0 } };
                return true;
            default:
                if (lesson.sign.readLongEnough) {
                    this.teach(null);
                }
                return true;
        }
    }

    // The names on the board, a tap area on each row, and a chalk box around the row of the picked flavor.
    private addFlavorBoard(): void {
        const board = FLAVOR_BOARD;

        addPixelText(this, centeredX('FLAVORS', board.titleCenterX), board.titleY, 'FLAVORS', 'gold');
        addCenteredWeekday(this, board.titleCenterX, board.weekdayY, 'gold');
        for (const flavor of SCOOP_STACK.flavors) {
            const y = board.rowY[flavor];
            // Drawn from the font's own pixels, white on the chalkboard, so the names stay sharp on every screen.
            const name = addBoardText(this, board.nameX, y, FLAVOR_NAMES[flavor], 'white');
            // A locked flavor's row is blank chalkboard, swatch covered and no name, with no hint of what is coming:
            // new flavors just appear. The board keeps its full height at every level.
            const locked = SCOOP_SHIFT.flavorUnlocks[flavor] === undefined ? [] : [
                this.add.rectangle(board.swatchX, y, 10, 8, colorNumber('flavorBoard')).setOrigin(0)
            ];
            this.boardRows.push({ flavor, name, locked });
            this.add.zone(ROW_TAP.x, board.rowY[flavor] + ROW_TAP.y, ROW_TAP.width, ROW_TAP.height)
                .setOrigin(0)
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', () => this.change((state) => selectFlavor(state, flavor)));
        }

        this.flavorBox = this.add.graphics({ x: board.swatchX });
        this.flavorBox.fillStyle(colorNumber('cream'));
        this.flavorBox.fillRect(ROW_BOX.x, ROW_BOX.y, ROW_BOX.width, 1);
        this.flavorBox.fillRect(ROW_BOX.x, ROW_BOX.y + ROW_BOX.height - 1, ROW_BOX.width, 1);
        this.flavorBox.fillRect(ROW_BOX.x, ROW_BOX.y, 1, ROW_BOX.height);
        this.flavorBox.fillRect(ROW_BOX.x + ROW_BOX.width - 1, ROW_BOX.y, 1, ROW_BOX.height);
    }

    // SCOOP STACK, the level and guest count, the shift's pay, and an NY visitor's taxi tape.
    private addTitlePanel(): void {
        const x = TITLE.x + PADDING;

        new Panel(this, TITLE.x, TITLE.y, TITLE.width, TITLE.height, { shadow: true }).setDepth(DEPTH.hud);
        addPixelText(this, x, TITLE.y + 8, 'SCOOP STACK', 'ink').setDepth(DEPTH.hud);
        this.levelText = addPixelText(this, x, TITLE.y + 20, '', 'wood').setDepth(DEPTH.hud);
        this.payText = addPixelText(this, x, TITLE.y + 33, '', 'ink').setDepth(DEPTH.hud);
        this.tape = Array.from({ length: TAPE_CELLS }, (_unused, k) =>
            this.add.rectangle(TAPE.x + k * 4, TAPE.y, 4, 4, colorNumber('taxiYellow')).setOrigin(0).setDepth(DEPTH.hud));
    }

    private addStackPanel(): void {
        const x = STACK.x + PADDING;

        new Panel(this, STACK.x, STACK.y, STACK.width, STACK.height, { shadow: true }).setDepth(DEPTH.hud);
        addPixelText(this, x, STACK.y + 11, 'ORDER', 'ink').setDepth(DEPTH.hud);
        this.countText = addPixelText(this, STACK.x + STACK.width - PADDING - COUNT_WIDTH, STACK.y + 7, '', 'ink', 16).setDepth(DEPTH.hud);

        this.addOrderCone();

        addPixelText(this, x, STACK.y + 131, 'WOBBLE', 'ink').setDepth(DEPTH.hud);
        this.addWobbleMeter();
    }

    // The cone as the customer wants it. An arrow and the flavor's name sit beside the scoop that is wanted next.
    private addOrderCone(): void {
        const { x, topY } = ORDER_CONE;

        this.add.image(x - 13, topY, TEXTURES.cone).setOrigin(0).setDepth(DEPTH.hud);
        this.drawOrderScoops();

        this.orderArrow = this.add.graphics({ x: ORDER_ARROW_X }).setDepth(DEPTH.hud);
        this.orderArrow.fillStyle(colorNumber('brick'));
        for (let column = 0; column < 4; column++) {
            this.orderArrow.fillRect(column, -column, 1, 2 * column + 1);
        }
        this.wantedText = addPixelText(this, ORDER_ARROW_X + 8, 0, '', 'brick').setDepth(DEPTH.hud);
    }

    // Safe (mint) for the first half, warn (amber) for the next 30%, danger (red) for the last 20%.
    // The current customer's scoops on the ORDER cone, squeezed closer for big orders.
    private drawOrderScoops(): void {
        const { x, topY } = ORDER_CONE;
        const order = this.state.order;

        this.orderSprites.forEach((sprite) => sprite.destroy());
        this.orderStep = orderStep(order.length);
        this.orderSprites = order.map((flavor, i) =>
            this.add.image(x - SCOOP_STACK.scoopWidth / 2, topY - i * this.orderStep - SCOOP_RISE, SCOOP_TEXTURES[flavor])
                .setOrigin(0)
                .setDepth(DEPTH.hud));
    }

    private addWobbleMeter(): void {
        const inner = METER.width - 2;
        const safe = Math.round(inner * 0.5);
        const warn = Math.round(inner * 0.3);
        const zones: [number, number, 'mint' | 'amber' | 'red'][] = [
            [0, safe, 'mint'],
            [safe, warn, 'amber'],
            [safe + warn, inner - safe - warn, 'red']
        ];

        this.add.rectangle(METER.x, METER.y, METER.width, METER.height, colorNumber('ink')).setOrigin(0).setDepth(DEPTH.hud);
        for (const [start, width, color] of zones) {
            this.add.rectangle(METER.x + 1 + start, METER.y + 1, width, METER.height - 2, colorNumber(color))
                .setOrigin(0)
                .setDepth(DEPTH.hud);
        }
        this.marker = this.add.rectangle(METER.x, METER.y - 3, 2, METER.height + 6, colorNumber('ink')).setOrigin(0).setDepth(DEPTH.hud);
    }

    private addTipPanel(): void {
        new Panel(this, TIP.x, TIP.y, TIP.width, TIP.height, { shadow: true }).setDepth(DEPTH.hud);
        this.nextText = addPixelText(this, TIP.x + PADDING, TIP.y + 8, '', 'ink').setDepth(DEPTH.hud);
        this.tipText = addPixelText(this, TIP.x + PADDING, TIP.y + 19, '', 'wood').setDepth(DEPTH.hud);
    }

    // Ending

    // A cone just finished: show what happened to it, what it paid, and any level change.
    private showConeResult(): void {
        const state = this.state;
        const result = this.shift.lastResult;

        if (state.lossReason === 'spill') {
            this.showSpill();
        } else if (state.lossReason === 'topple') {
            this.showTopple();
        }

        const good = result !== null && result.payCents > 0;
        const pay = good ? `+${formatDollars(result.payCents)}` : 'NO PAY';
        const neat = good && result.neat > 0 ? `  ${result.neat} NEAT` : '';
        const subtitle = result?.levelChange ? `${pay}${neat}  ${LEVEL_WORDS[result.levelChange]}` : `${pay}${neat}`;
        const color = state.status === 'won' ? 'teal' : 'brick';
        this.clearBanner = showBanner(this, CONE_X, BANNER_TOP, ENDINGS[state.lossReason ?? 'won'], subtitle, color);
    }

    // The next customer steps up: clear the last cone and its banner, and show the new order.
    private nextCone(): void {
        this.clearBanner?.();
        this.clearBanner = null;
        this.tweens.killAll();
        this.stackSprites.forEach((sprite) => sprite.destroy());
        this.stackSprites = [];
        this.frozen = false;
        this.falling.setVisible(false).setAngle(0).setScale(1).setOrigin(0);
        this.splatBits.forEach((bit) => bit.destroy());
        this.splatBits = [];
        this.drawOrderScoops();
        this.showUnlockedFlavors();
    }

    // Names the flavors on offer for this cone; the rest show the level that unlocks them.
    private showUnlockedFlavors(): void {
        for (const row of this.boardRows) {
            const open = this.state.flavors.includes(row.flavor);
            row.name.setVisible(open);
            row.locked.forEach((item) => (item as GameObjects.Rectangle).setVisible(!open));
        }
    }

    private endShift(): void {
        this.ended = true;
        const shift = this.shift;
        const passed = passedShift(shift);

        bankPay(this, shift.payCents);
        this.clearBanner?.();
        const title = passed ? 'SHIFT DONE!' : 'SHIFT OVER';
        const subtitle = `${shift.counts.good} CONES  ${formatDollars(shift.payCents)}`;
        showBanner(this, CONE_X, BANNER_TOP, title, subtitle, passed ? 'teal' : 'brick');
        this.time.delayedCall(END_DELAY_MS, () =>
            this.finish({ stopId: this.stopId, passed, finished: true, score: shift.score, scoopLevel: shift.progress.level, scoopGood: shift.progress.good }));
    }

    // The missed scoop keeps falling past the stack and lands on the counter, beside the cone.
    private showSpill(): void {
        const { x, flavor } = this.state.spilled ?? { x: 0, flavor: this.state.selected };

        this.falling.setVisible(true);
        this.falling.setTexture(SCOOP_TEXTURES[flavor]);
        placeScoop(this.falling, x, landingY(this.state));
        this.tweens.add({
            targets: this.falling,
            x: this.falling.x + Math.sign(x || 1) * 21,
            y: COUNTER_TOP_Y - SCOOP_RISE,
            duration: 450,
            onComplete: () => this.splat(flavor)
        });
    }

    // The fallen scoop squashes flat on the counter and flings a few drops, which stay until the next customer.
    private splat(flavor: Flavor): void {
        const sprite = this.falling;
        const centerX = Math.round(sprite.x + SCOOP_STACK.scoopWidth / 2);
        const color = colorNumber(SPLAT_COLORS[flavor]);

        sprite.setOrigin(0.5, SCOOP_RISE / sprite.height).setPosition(centerX, COUNTER_TOP_Y);
        this.tweens.add({ targets: sprite, scaleX: 1.5, scaleY: 0.4, duration: 110, ease: 'Quad.easeOut' });

        SPLAT_DROPS.forEach(([dx, rise]) => {
            const drop = this.add.rectangle(centerX, COUNTER_TOP_Y - 4, 2, 2, color).setOrigin(0).setDepth(DEPTH.moving);
            this.splatBits.push(drop);
            this.tweens.addCounter({
                from: 0,
                to: 1,
                duration: 380,
                onUpdate: (tween) => {
                    const t = tween.getValue() ?? 0;
                    drop.setPosition(Math.round(centerX + dx * t), Math.round(COUNTER_TOP_Y - 4 - rise * 4 * t * (1 - t) + 2 * t));
                }
            });
        });
    }

    // The stack tips over toward the side it was leaning, higher scoops flying farther.
    // The scoops move in front of the HUD, so none of them hides behind a panel.
    private showTopple(): void {
        const offsets = scoopOffsets(this.state);
        const direction = Math.sign(offsets[offsets.length - 1] || 1);

        this.stackSprites.forEach((sprite, i) => {
            sprite.setDepth(DEPTH.moving);
            this.tweens.add({
                targets: sprite,
                x: sprite.x + direction * (28 + i * 18),
                y: sprite.y + 21 + i * 10,
                angle: direction * (25 + i * 15),
                duration: 600
            });
        });
    }

    private finish(result: MinigameResult): void {
        this.scene.start('Overworld', { result });
    }
}
