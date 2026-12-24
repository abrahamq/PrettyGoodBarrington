// Coco's Candy Shop (docs/mocks/CocosCandy.dc.html). The rules live in src/logic/candyShop.ts; this scene draws the
// current state every frame and passes on input.
// Fill the bag: tap a jar; or move the cursor with the arrow keys and press A, Space, Enter, or Z. A tap while the
// order shows hides it.
// Quit: tap [B] QUIT, or press Escape, Backspace, X, or B.
// Before the first shift worked to the end, a practice comes first (src/logic/candyTutorial.ts); SKIP leaves it.
// The level the player ends on goes back to the Overworld, which saves it for the next visit.
import { Scene, type GameObjects, type Input } from 'phaser';
import {
    BAG_DROP, BAG_POSITION, BAG_WIDTH, CANDY_SIZE, COUNTER_TOP_Y, CUSTOMER_CROP_HEIGHT, JAR_AREAS, JAR_HEIGHT, JAR_WIDTH, jarAt,
    pickCustomerLook, WINDOW_DROP
} from '../../art/candyShop.ts';
import { drawLayers, graphicsTarget } from '../../art/paint.ts';
import { CHARACTER_WIDTH, customerLayers, type CustomerLook, type Mood } from '../../art/people.ts';
import { CANDY_TEXTURES, TEXTURES } from '../../art/textures.ts';
import { CANDY_SHOP, type CandyId } from '../../data/candyShop.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../../layout.ts';
import {
    bubbleOpacity, moveCursor, newCandyShop, tapJar, timeLeftMs, updateCandyShop, type CandyShopState, type Customer, type CursorMove,
    type Outcome
} from '../../logic/candyShop.ts';
import { callNewYorker, newPracticeShop, nextCandyStep, practiceTap, updatePracticeShop } from '../../logic/candyTutorial.ts';
import { dayKind } from '../../logic/day.ts';
import { colorHex, colorNumber, type ColorName } from '../../palette.ts';
import type { CandyShopResult } from '../../state/progress.ts';
import { bankPay, currentSave } from '../../state/session.ts';
import { Button } from '../../ui/Button.ts';
import { addWeekday } from '../../ui/WeekdayLabel.ts';
import { Panel } from '../../ui/Panel.ts';
import { floatText } from '../../ui/Popup.ts';
import { addPixelText, centeredX, pixelTextWidth } from '../../ui/text.ts';

interface CandyShopData {
    // The player's saved level (1-6). Defaults to 1.
    level?: number;
    // Perfect bags so far toward the next level (0-4). Defaults to 0.
    progress?: number;
    skipTutorial?: boolean;
}

const DEPTH = { glow: 1, customer: 2, flight: 3, bag: 4, badge: 5, cursor: 6, hud: 10, bubble: 11, end: 30 };
const MAX_FRAME_MS = 100;

const DROP_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyA'];
const QUIT_KEYS = ['Escape', 'Backspace', 'KeyX', 'KeyB'];
const CURSOR_KEYS: Record<string, CursorMove> = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'
};

// The customer stands behind the counter under the window, drawn at 3x (48 wide), feet hidden by the counter.
const CUSTOMER_SCALE = 3;
const CUSTOMER_X = 369;
const CUSTOMER_OFFSTAGE_X = GAME_WIDTH + 8;
const CUSTOMER_Y = COUNTER_TOP_Y - CUSTOMER_CROP_HEIGHT * CUSTOMER_SCALE;
const WALK_OUT_AFTER_MS = 1800;

// Thrown candies fly in an arc from the jar to just inside the bag's top edge.
const ARC_HEIGHT = 34;
const GLOW_MS = 220;

// The order bubble and the result card share a spot over the window.
const BUBBLE = { x: 300, y: 30 + WINDOW_DROP, width: 160 };
const BUBBLE_PADDING = 8;
const ICON_SCALE = 2;
const ICON_STEP = CANDY_SIZE * ICON_SCALE + 4;
const ICONS_PER_ROW = 5;
const RESULT_SHOWN_MS = 2000;

const HUD = { x: 6, y: 4, width: 228, height: 34 };
// The shift clock and the pay share a panel in the top right corner, above the window.
const SHIFT = { x: GAME_WIDTH - 6 - 112, y: 4, width: 112, height: 46 };
const QUIT_BUTTON = { x: GAME_WIDTH - 8 - 80, y: GAME_HEIGHT - 8 - 26, width: 80, height: 26 };

const SKIP_BUTTON = { x: QUIT_BUTTON.x - 6 - 60, y: QUIT_BUTTON.y, width: 60, height: 26 };
// The practice's words, on the front of the counter.
const NOTE = { x: 8, y: 224, width: 300, height: 38 };

const OUTCOME_COLORS: Record<Outcome, ColorName> = { perfect: 'teal', ok: 'amber', upset: 'red' };
const MOODS: Record<Outcome, Mood> = { perfect: 'happy', ok: 'neutral', upset: 'upset' };

function dollars(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
}

export class CandyShop extends Scene {
    private state!: CandyShopState;
    private saved = { level: 1, perfects: 0 };
    // The practice bags; null in a shift.
    private tutorial: { skip: Button; wrong: boolean; panel: Panel; lines: GameObjects.Text[] } | null = null;
    private ended = false;
    private shiftOver = false;
    private leaving = false;
    private lookSeed = 1;
    private shownCustomer: Customer | null = null;
    private look!: CustomerLook;
    private mood: Mood | null = null;
    private cursor = 0;
    private cursorShown = false;

    private customer!: GameObjects.Graphics;
    private flights: GameObjects.Image[] = [];
    private glows: GameObjects.Rectangle[] = [];
    private cursorBox!: GameObjects.Rectangle;
    private badge!: GameObjects.Container;
    private badgeText!: GameObjects.Text;
    private levelText!: GameObjects.Text;
    private pips: GameObjects.Rectangle[] = [];
    private perfectDots: GameObjects.Rectangle[] = [];
    private upsetDots: GameObjects.Rectangle[] = [];
    private timeText!: GameObjects.Text;
    private payText!: GameObjects.Text;
    private bubble!: GameObjects.Container;
    private result!: GameObjects.Container;
    private waiting!: GameObjects.Container;
    private waitDots: GameObjects.Rectangle[] = [];

    constructor() {
        super('CandyShop');
    }

    create(data: CandyShopData): void {
        this.saved = { level: data?.level ?? 1, perfects: data?.progress ?? 0 };
        this.state = this.newShift();
        this.tutorial = null;
        this.lookSeed = (Date.now() * 7) | 0;
        this.ended = false;
        this.shiftOver = false;
        this.leaving = false;
        this.shownCustomer = null;
        this.mood = null;
        this.cursor = 0;
        this.cursorShown = false;
        this.flights = [];
        this.glows = [];
        this.pips = [];
        this.perfectDots = [];
        this.upsetDots = [];
        this.waitDots = [];

        this.add.image(0, 0, TEXTURES.candyShopBackground).setOrigin(0);
        for (const jar of JAR_AREAS) {
            const glow = this.add.rectangle(jar.x, jar.y, JAR_WIDTH, JAR_HEIGHT).setOrigin(0).setDepth(DEPTH.glow);
            this.glows.push(glow.setStrokeStyle(2, colorNumber('gold')).setVisible(false));
        }
        this.cursorBox = this.add.rectangle(0, 0, JAR_WIDTH + 4, JAR_HEIGHT + 4).setOrigin(0).setDepth(DEPTH.cursor)
            .setStrokeStyle(2, colorNumber('ink')).setVisible(false);

        this.customer = this.add.graphics().setScale(CUSTOMER_SCALE).setDepth(DEPTH.customer);
        this.add.image(BAG_POSITION.x, BAG_POSITION.y, TEXTURES.candyBag).setOrigin(0).setDepth(DEPTH.bag);
        this.addBadge();
        this.addHud();
        this.addShiftPanel();
        this.waiting = this.addWaiting();
        this.bubble = this.add.container(0, 0).setDepth(DEPTH.bubble);
        this.result = this.add.container(0, 0).setDepth(DEPTH.bubble);
        new Button(this, QUIT_BUTTON.x, QUIT_BUTTON.y, QUIT_BUTTON.width, QUIT_BUTTON.height, '[B] QUIT', 'secondary', () => this.quit());

        if (!data?.skipTutorial && !currentSave(this).jobs.worked.cocos?.shifts) {
            this.startTutorial();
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
        const before = this.state;
        if (!this.tutorial) {
            this.state = updateCandyShop(this.state, delta);
        } else {
            this.state = updatePracticeShop(this.state, delta);
        }
        if (this.state.phase === 'result' && before.phase !== 'result') {
            this.showResult();
        }
        this.render();
        this.guideTutorial();

        if (this.state.phase === 'done') {
            this.end();
        }
    }

    // Input

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (event.repeat) {
            return;
        }
        if (this.shiftOver) {
            if (DROP_KEYS.includes(event.code) || QUIT_KEYS.includes(event.code)) {
                this.finish(true);
            }
            return;
        }
        if (this.ended) {
            return;
        }

        const move = CURSOR_KEYS[event.code];
        if (move) {
            this.cursor = this.cursorShown ? moveCursor(this.cursor, move) : this.cursor;
            this.cursorShown = true;
        } else if (DROP_KEYS.includes(event.code)) {
            this.cursorShown = true;
            this.throwFrom(this.cursor);
        } else if (QUIT_KEYS.includes(event.code)) {
            this.quit();
        }
    };

    // A tap on a jar throws its candy; taps anywhere else (except buttons, which handle their own) do nothing.
    private readonly handleTap = (pointer: Input.Pointer, tappedObjects: GameObjects.GameObject[]): void => {
        if (tappedObjects.length > 0 || this.ended) {
            return;
        }

        const jar = jarAt(pointer.x, pointer.y);
        if (jar !== null) {
            this.cursorShown = false;
            this.cursor = jar;
            this.throwFrom(jar);
        }
    };

    private throwFrom(jar: number): void {
        if (!this.tutorial) {
            this.state = tapJar(this.state, jar);
            return;
        }
        const { state, wrong } = practiceTap(this.state, jar);
        this.state = state;
        this.tutorial.wrong ||= wrong;
    }

    private quit(): void {
        if (this.shiftOver) {
            this.finish(true);
        } else if (!this.ended) {
            this.ended = true;
            // The practice pays nothing.
            if (!this.tutorial) {
                bankPay(this, this.state.payCents);
            }
            this.finish(false);
        }
    }

    // Drawing

    private render(): void {
        const state = this.state;

        this.renderCustomer();
        this.renderFlights();
        this.renderBubble();

        const filling = state.phase === 'fill';
        this.cursorBox.setVisible(this.cursorShown && filling);
        const area = JAR_AREAS[this.cursor];
        this.cursorBox.setPosition(area.x - 2, area.y - 2);

        this.glows.forEach((glow, jar) => {
            glow.setVisible(state.bag.some((item) => item.jar === jar && state.elapsedMs - item.thrownAtMs < GLOW_MS));
        });

        this.badge.setVisible(state.bag.length > 0 && filling);
        this.badgeText.setText(`x${state.bag.length}`);

        this.waiting.setVisible(filling);
        const beat = Math.floor(state.elapsedMs / 333) % 3;
        this.waitDots.forEach((dot, i) => dot.setAlpha(i === beat ? 1 : 0.3));

        this.result.setVisible(state.phase === 'result' && state.phaseMs < RESULT_SHOWN_MS);

        const { level, perfects, upsetsInARow } = this.tutorial ? { ...this.saved, upsetsInARow: 0 } : state.progress;
        this.levelText.setText(`LEVEL ${level}`);
        this.pips.forEach((pip, i) => pip.setFillStyle(colorNumber(i < level ? 'brick' : 'parchment')));
        this.perfectDots.forEach((dot, i) => dot.setFillStyle(colorNumber(i < perfects ? 'teal' : 'paver')));
        this.upsetDots.forEach((dot, i) => dot.setFillStyle(colorNumber(i < upsetsInARow ? 'red' : 'paver')));

        // The shift clock, rounded up to the second: 1:00 at the start, red for the last 15 seconds.
        const leftSec = Math.ceil(timeLeftMs(state) / 1000);
        this.timeText.setText(`TIME ${Math.floor(leftSec / 60)}:${String(leftSec % 60).padStart(2, '0')}`);
        this.timeText.setColor(colorHex(timeLeftMs(state) <= CANDY_SHOP.hurryMs ? 'hurryRed' : 'ink'));
        this.payText.setText(`PAY ${dollars(state.payCents)}`);
        if (this.tutorial) {
            this.timeText.setText('PRACTICE').setColor(colorHex('ink'));
            this.payText.setText('');
        }
    }

    // The practice

    private newShift(): CandyShopState {
        return newCandyShop(this.saved.level, Date.now() | 0, this.saved.perfects, dayKind(currentSave(this).dayMinutes));
    }

    private startTutorial(): void {
        this.state = newPracticeShop();
        this.tutorial = {
            skip: new Button(this, SKIP_BUTTON.x, SKIP_BUTTON.y, SKIP_BUTTON.width, SKIP_BUTTON.height, 'SKIP', 'secondary', () => this.endTutorial()),
            wrong: false,
            panel: new Panel(this, NOTE.x, NOTE.y, NOTE.width, NOTE.height, { shadow: true }).setDepth(DEPTH.hud),
            lines: [0, 1].map((i) => addPixelText(this, NOTE.x, NOTE.y + 10 + i * 13, '', i ? 'wood' : 'ink').setDepth(DEPTH.hud))
        };
    }

    // Straight into the real shift.
    private endTutorial(): void {
        this.tutorial?.skip.destroy();
        this.tutorial?.panel.destroy();
        this.tutorial?.lines.forEach((line) => line.destroy());
        this.tutorial = null;
        this.state = this.newShift();
        this.render();
        floatText(this, GAME_WIDTH / 2 - 90, 236, 'HERE COMES THE LINE!', 'whiteCream', 1800);
    }

    // Says what to do, on the front of the counter.
    private guideTutorial(): void {
        const tutorial = this.tutorial;
        if (!tutorial) {
            return;
        }
        const step = nextCandyStep(this.state);
        let words: string[] = [];

        switch (step.kind) {
            case 'next':
                this.state = callNewYorker(this.state);
                break;
            case 'look':
                words = tutorial.wrong ? ['NOT THAT ONE!', 'LOOK AGAIN'] : ['REMEMBER THESE CANDIES', 'THEY WILL DISAPPEAR'];
                break;
            case 'fill':
                if (this.state.bag.length === 0) {
                    words = ['TAP THE JARS THEY WANTED', 'START WITH THE GUMMY BEAR'];
                } else {
                    words = ['WHAT ELSE DID THEY WANT?', `${this.state.customer.order.length - this.state.bag.length} MORE`];
                }
                break;
            case 'alone':
                words = this.state.phase === 'fill' ? ['YOUR TURN! FILL THE BAG', 'FROM MEMORY']
                    : ['NEW YORKERS WANT ONE MORE', 'TAP A JAR TO START EARLY'];
                break;
            case 'over':
                this.endTutorial();
                return;
        }

        tutorial.panel.setVisible(words.length > 0);
        tutorial.lines.forEach((line, i) => line.setText(words[i] ?? '').setX(centeredX(words[i] ?? '', NOTE.x + NOTE.width / 2)));
    }

    // The customer walks in from the right, stands under the window, and walks back out after their result.
    private renderCustomer(): void {
        const state = this.state;

        if (state.customer !== this.shownCustomer) {
            this.shownCustomer = state.customer;
            [this.look, this.lookSeed] = pickCustomerLook(state.customer.nyVisitor, this.lookSeed);
            this.mood = null;
        }

        const mood = state.phase === 'result' && state.lastResult ? MOODS[state.lastResult.outcome] : 'neutral';
        if (mood !== this.mood) {
            this.mood = mood;
            this.customer.clear();
            drawLayers(graphicsTarget(this.customer), customerLayers(this.look, mood), {
                width: CHARACTER_WIDTH,
                height: CUSTOMER_CROP_HEIGHT
            });
        }

        let x = CUSTOMER_X;
        let walking = false;
        if (state.phase === 'walkIn') {
            x = CUSTOMER_OFFSTAGE_X + (CUSTOMER_X - CUSTOMER_OFFSTAGE_X) * Math.min(1, state.phaseMs / CANDY_SHOP.walkInMs);
            walking = true;
        } else if (state.phase === 'result' && state.phaseMs > WALK_OUT_AFTER_MS) {
            const t = Math.min(1, (state.phaseMs - WALK_OUT_AFTER_MS) / (CANDY_SHOP.resultMs - WALK_OUT_AFTER_MS));
            x = CUSTOMER_X + (CUSTOMER_OFFSTAGE_X - CUSTOMER_X) * t;
            walking = true;
        }
        const bob = walking ? Math.floor(state.elapsedMs / 125) % 2 : 0;

        this.customer.setPosition(Math.round(x), CUSTOMER_Y - bob * CUSTOMER_SCALE);
        this.customer.setVisible(state.phase !== 'done');
    }

    // Each candy still in the air, on its arc from the jar down behind the front of the bag.
    private renderFlights(): void {
        const state = this.state;
        const inAir = state.bag.filter((item) => state.elapsedMs - item.thrownAtMs < CANDY_SHOP.throwMs);

        while (this.flights.length < inAir.length) {
            this.flights.push(this.add.image(0, 0, TEXTURES.candyBag).setOrigin(0).setDepth(DEPTH.flight));
        }
        this.flights.forEach((flight, i) => {
            const item = inAir[i];
            flight.setVisible(item !== undefined);
            if (!item) {
                return;
            }

            const u = (state.elapsedMs - item.thrownAtMs) / CANDY_SHOP.throwMs;
            const fromX = JAR_AREAS[item.jar].x + 14;
            const fromY = JAR_AREAS[item.jar].y + 18;
            const x = fromX + (BAG_DROP.x - fromX) * u;
            const y = fromY + (BAG_DROP.y - fromY) * u - ARC_HEIGHT * Math.sin(Math.PI * u);
            flight.setTexture(CANDY_TEXTURES[item.candy]).setPosition(Math.round(x), Math.round(y));
        });
    }

    // The order bubble is rebuilt for each customer and fades out over the end of the pop-up time.
    private renderBubble(): void {
        const state = this.state;

        if (state.phase === 'walkIn' && this.bubble.getData('customer') !== state.customer) {
            this.buildBubble(state.customer);
        }
        this.bubble.setVisible(state.phase === 'order');
        this.bubble.setAlpha(bubbleOpacity(state));
    }

    private buildBubble(customer: Customer): void {
        this.bubble.removeAll(true);
        this.bubble.setData('customer', customer);

        const rows = Math.ceil(customer.order.length / ICONS_PER_ROW);
        const height = BUBBLE_PADDING * 2 + rows * ICON_STEP - 4;
        const top = customer.nyVisitor ? BUBBLE.y + 12 : BUBBLE.y;
        const tailX = CUSTOMER_X + 20;

        this.bubble.add(this.add.rectangle(BUBBLE.x + 2, top + 2, BUBBLE.width, height, colorNumber('ink'), 0.3).setOrigin(0));
        this.bubble.add(this.add.rectangle(BUBBLE.x, top, BUBBLE.width, height, colorNumber('ink')).setOrigin(0));
        this.bubble.add(this.add.rectangle(BUBBLE.x + 2, top + 2, BUBBLE.width - 4, height - 4, colorNumber('whiteCream')).setOrigin(0));
        const tail = this.add.graphics().fillStyle(colorNumber('ink'));
        tail.fillTriangle(tailX, top + height - 1, tailX + 14, top + height - 1, tailX + 7, top + height + 8);
        this.bubble.add(tail);

        customer.order.forEach((candy, i) => {
            const row = Math.floor(i / ICONS_PER_ROW);
            const inRow = Math.min(ICONS_PER_ROW, customer.order.length - row * ICONS_PER_ROW);
            const rowLeft = BUBBLE.x + Math.round((BUBBLE.width - (inRow * ICON_STEP - 4)) / 2);
            const x = rowLeft + (i % ICONS_PER_ROW) * ICON_STEP;
            const y = top + BUBBLE_PADDING + row * ICON_STEP;
            this.bubble.add(this.add.image(x, y, CANDY_TEXTURES[candy]).setOrigin(0).setScale(ICON_SCALE));
        });

        if (customer.nyVisitor) {
            const tag = `NY VISITOR LEVEL ${customer.level}`;
            const width = pixelTextWidth(tag) + 8;
            const left = BUBBLE.x + BUBBLE.width - width - 6;
            this.bubble.add(this.add.rectangle(left, BUBBLE.y, width, 14, colorNumber('ink')).setOrigin(0));
            this.bubble.add(addPixelText(this, left + 4, BUBBLE.y + 3, tag, 'gold'));
        }
    }

    // The card that replaces the bubble once the bag is handed over: how it went, the pay, and, for a wrong
    // bag, what was wanted and what was given.
    private showResult(): void {
        const result = this.state.lastResult;
        this.result.removeAll(true);
        if (!result) {
            return;
        }

        const color = OUTCOME_COLORS[result.outcome];
        const pay = this.tutorial ? '' : ` +${dollars(result.payCents)}`;
        const title = result.outcome === 'perfect' ? `PERFECT!${pay}`
            : result.outcome === 'ok' ? `OK${pay}` : 'NO THANKS!';
        const lines: { text: string; color: ColorName }[] = [{ text: `${Math.round(result.fraction * 100)}% RIGHT`, color: 'wood' }];
        if (result.outcome === 'upset') {
            lines.push({ text: `NEEDS ${CANDY_SHOP.okFraction * 100}%`, color: 'wood' });
        }
        if (result.levelChange) {
            lines.push({ text: result.levelChange === 'up' ? 'LEVEL UP!' : 'LEVEL DOWN', color: 'ink' });
        }
        const wrong = result.outcome !== 'perfect';
        const height = 34 + lines.length * 12 + (wrong ? 52 : 0);
        const centerX = BUBBLE.x + BUBBLE.width / 2;
        const add = <T extends GameObjects.GameObject>(object: T): T => {
            this.result.add(object);
            return object;
        };

        add(this.add.rectangle(BUBBLE.x + 2, BUBBLE.y + 2, BUBBLE.width, height, colorNumber('ink'), 0.3).setOrigin(0));
        add(this.add.rectangle(BUBBLE.x, BUBBLE.y, BUBBLE.width, height, colorNumber(color)).setOrigin(0));
        add(this.add.rectangle(BUBBLE.x + 2, BUBBLE.y + 2, BUBBLE.width - 4, height - 4, colorNumber('whiteCream')).setOrigin(0));
        const titleWidth = pixelTextWidth(title) + 10;
        add(this.add.rectangle(Math.round(centerX - titleWidth / 2), BUBBLE.y + 8, titleWidth, 16, colorNumber(color)).setOrigin(0));
        add(addPixelText(this, centeredX(title, centerX), BUBBLE.y + 12, title, result.outcome === 'ok' ? 'ink' : 'whiteCream'));
        lines.forEach((line, i) => add(addPixelText(this, centeredX(line.text, centerX), BUBBLE.y + 30 + i * 12, line.text, line.color)));

        if (wrong) {
            const top = BUBBLE.y + 30 + lines.length * 12;
            this.addCandyRow(add, 'WANTED', result.wanted, top);
            this.addCandyRow(add, 'GOT', result.got, top + 26);
        }
    }

    private addCandyRow(add: <T extends GameObjects.GameObject>(object: T) => T, label: string, candies: CandyId[], top: number): void {
        const left = BUBBLE.x + 8;
        add(addPixelText(this, left, top, label, 'ink'));
        candies.forEach((candy, i) => {
            add(this.add.image(left + i * (CANDY_SIZE + 2), top + 10, CANDY_TEXTURES[candy]).setOrigin(0));
        });
    }

    // The "x3" count beside the bag: how many candies have gone in, but not which.
    private addBadge(): void {
        const x = BAG_POSITION.x + BAG_WIDTH - 6;
        const y = BAG_POSITION.y + 6;
        this.badgeText = addPixelText(this, 4, 4, 'x0', 'whiteCream');
        this.badge = this.add.container(x, y, [
            this.add.rectangle(0, 0, 32, 16, colorNumber('ink')).setOrigin(0),
            this.badgeText
        ]).setDepth(DEPTH.badge).setVisible(false);
    }

    // Three pulsing dots by the customer while they wait for their bag.
    private addWaiting(): GameObjects.Container {
        const x = 398;
        const y = 100 + WINDOW_DROP;
        const parts: GameObjects.GameObject[] = [
            this.add.rectangle(0, 0, 36, 16, colorNumber('ink')).setOrigin(0),
            this.add.rectangle(2, 2, 32, 12, colorNumber('whiteCream')).setOrigin(0)
        ];
        for (let i = 0; i < 3; i++) {
            const dot = this.add.rectangle(7 + i * 9, 6, 4, 4, colorNumber('ink')).setOrigin(0);
            this.waitDots.push(dot);
            parts.push(dot);
        }
        return this.add.container(x, y, parts).setDepth(DEPTH.bubble).setVisible(false);
    }

    // Title and place; the level as 6 pips; 5 green dots for perfect bags and 2 red ones for upsets in a row.
    private addHud(): void {
        const x = HUD.x + 7;
        const levelX = HUD.x + HUD.width - 7 - 58;

        new Panel(this, HUD.x, HUD.y, HUD.width, HUD.height, { shadow: true }).setDepth(DEPTH.hud);
        addPixelText(this, x, HUD.y + 7, "COCO'S CANDY", 'ink').setDepth(DEPTH.hud);
        addPixelText(this, x, HUD.y + 19, 'MAIN ST', 'wood').setDepth(DEPTH.hud);

        this.levelText = addPixelText(this, levelX, HUD.y + 6, '', 'ink').setDepth(DEPTH.hud);
        for (let i = 0; i < CANDY_SHOP.topPlayerLevel; i++) {
            const pip = this.add.rectangle(levelX + i * 10, HUD.y + 16, 8, 6, colorNumber('parchment')).setOrigin(0);
            this.pips.push(pip.setStrokeStyle(1, colorNumber('ink')).setDepth(DEPTH.hud));
        }
        for (let i = 0; i < CANDY_SHOP.perfectsToLevelUp; i++) {
            this.perfectDots.push(this.add.rectangle(levelX + i * 6, HUD.y + 25, 4, 4, colorNumber('paver')).setOrigin(0).setDepth(DEPTH.hud));
        }
        for (let i = 0; i < CANDY_SHOP.upsetsInARowToLevelDown; i++) {
            this.upsetDots.push(this.add.rectangle(levelX + 36 + i * 6, HUD.y + 25, 4, 4, colorNumber('paver')).setOrigin(0).setDepth(DEPTH.hud));
        }
    }

    private addShiftPanel(): void {
        new Panel(this, SHIFT.x, SHIFT.y, SHIFT.width, SHIFT.height, { shadow: true }).setDepth(DEPTH.hud);
        this.timeText = addPixelText(this, SHIFT.x + 7, SHIFT.y + 19, '', 'ink').setDepth(DEPTH.hud);
        this.payText = addPixelText(this, SHIFT.x + 7, SHIFT.y + 31, '', 'teal').setDepth(DEPTH.hud);
        addWeekday(this, SHIFT.x + 7, SHIFT.y + 7, 'ink').setDepth(DEPTH.hud);
    }

    // Ending

    // The end-of-shift card: Perfect, OK and Upset counts, the pay, and the level, then back to the map.
    private end(): void {
        this.ended = true;
        const { counts, payCents, progress } = this.state;
        bankPay(this, payCents);
        const width = 224;
        const height = 96;
        const left = Math.round((GAME_WIDTH - width) / 2);
        const top = 64;
        const centerX = GAME_WIDTH / 2;
        const lines = [
            `PERFECT ${counts.perfect}  OK ${counts.ok}  UPSET ${counts.upset}`,
            `PAY ${dollars(payCents)}`,
            `LEVEL ${progress.level}`
        ];

        new Panel(this, left, top, width, height, { shadow: true }).setDepth(DEPTH.end);
        addPixelText(this, centeredX('SHIFT OVER', centerX), top + 9, 'SHIFT OVER', 'brick').setDepth(DEPTH.end);
        lines.forEach((line, i) => addPixelText(this, centeredX(line, centerX), top + 25 + i * 12, line, 'ink').setDepth(DEPTH.end));
        new Button(this, centerX - 40, top + height - 30, 80, 24, '[A] DONE', 'primary', () => this.finish(true)).setDepth(DEPTH.end);
        this.shiftOver = true;
    }

    // Back to the map with the level to save and the pay for the candy maker to mention.
    private finish(finished: boolean): void {
        if (this.leaving) {
            return;
        }
        this.leaving = true;

        const { level, perfects } = this.tutorial ? this.saved : this.state.progress;
        const good = finished && this.state.counts.perfect >= CANDY_SHOP.perfectsForGoodShift;
        const result: CandyShopResult = { level, perfects, payCents: this.tutorial ? 0 : this.state.payCents, finished, good };
        this.scene.start('Overworld', { candyShopResult: result });
    }
}
