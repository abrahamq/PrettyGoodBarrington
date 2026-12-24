// Steam noodle bar (playable prototype: docs/mocks/SteamNoodles.html). The rules live in src/logic/noodleShop.ts;
// this scene draws the current state every frame and passes on input.
// One step is on screen at a time, with the ticket top left and the clock top right:
//   pull: tap (or press Space) when the dough goes tight and TAP shows.
//   pour: hold anywhere (or hold Space) to push the jug right; let go and it drifts left.
//   top:  tap an ingredient in the row (or press 1-8) to drop it into the sliding bowl.
// Until the player has worked a shift to the end, the first bowl has no time limit. Once one is served, a hand points at
// the patience strip on a regular's ticket and then on a New Yorker's, and the shift starts with that New Yorker.
// Quit: tap [B] QUIT, or press Escape, Backspace, X, or B.
// Back on the street, the noodle cook names the pay after a full shift (NoodleShopResult).
import { Scene, type GameObjects, type Input } from 'phaser';
import { playKitchenSound } from '../../audio/kitchenSounds.ts';
import { BOWL_ORIGIN, JUG_ORIGIN_X, JUG_SPOUT, SIGN, flower } from '../../art/noodleShop.ts';
import { drawLayers, graphicsTarget } from '../../art/paint.ts';
import { INGREDIENT_TEXTURES, TEXTURES } from '../../art/textures.ts';
import { INGREDIENTS, INGREDIENT_NAMES, NOODLE_SHOP } from '../../data/noodleShop.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../../layout.ts';
import {
    dropIngredient, gradeName, hangTicket, isTight, newNoodleShop, slotAt, slotLeft, stretchOf, tapPull, updateNoodleShop,
    wantedItems, withoutHurry, type NoodleEvent, type NoodleShopState, type Ticket
} from '../../logic/noodleShop.ts';
import { dayKind } from '../../logic/day.ts';
import { colorHex, colorNumber, type ColorName } from '../../palette.ts';
import type { NoodleShopResult } from '../../state/progress.ts';
import { bankPay, currentSave } from '../../state/session.ts';
import { Button } from '../../ui/Button.ts';
import { addCenteredWeekday } from '../../ui/WeekdayLabel.ts';
import { HandSign, type SignSpec } from '../../ui/HandSign.ts';
import { addPixelText, centeredX } from '../../ui/text.ts';

type Mode = 'title' | 'play' | 'end';

const DEPTH = { back: 1, bowl: 2, over: 3, items: 4, jug: 5, ticket: 6, hud: 7, pop: 9, overlay: 20 };
const MAX_FRAME_MS = 100;

const HOLD_KEYS = ['Space'];
const START_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyA'];
const QUIT_KEYS = ['Escape', 'Backspace', 'KeyX', 'KeyB'];
const DROP_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];

const TICKET = { x: 12, y: 12, width: 112, height: 76 };
const STEPS = [{ id: 'pull', label: 'PULL' }, { id: 'pour', label: 'POUR' }, { id: 'top', label: 'TOP' }];
const HELP: Record<string, string> = {
    pull: 'TAP TO PULL NOODLES',
    drop: 'TAP TO PULL NOODLES',
    pour: 'PRESS AND HOLD TO KEEP\n    BROTH IN BOWL',
    top: 'TAP TO ADD INGREDIENTS'
};
const HELP_CENTER_X = 226;

// The two messages after the first bowl. The hand points at the strip along the ticket's bottom edge.
type Lesson = 'patience' | 'newYorker';
const STRIP_HAND = { x: TICKET.x + TICKET.width + 4, y: TICKET.y + TICKET.height - 3, points: 'left' } as const;
const SIGNS: Record<Lesson, SignSpec> = {
    patience: {
        words: ["BE MINDFUL OF CUSTOMERS'", 'PATIENCE. FINISH BEFORE', 'THEY LEAVE.'],
        centerX: 240, y: 108, size: 8, hand: STRIP_HAND
    },
    newYorker: { words: ['NEW YORKERS HAVE', 'EVEN LESS PATIENCE.'], centerX: 240, y: 108, size: 8, hand: STRIP_HAND }
};

const PULL_CENTER = { x: 240, y: 168 };
const PULL_AREA_TOP = 92;
const COUNTER_Y = NOODLE_SHOP.bowl.counterY;
const RIM_Y = NOODLE_SHOP.bowl.rimY;
const QUIT_BUTTON = { x: GAME_WIDTH - 8 - 80, y: GAME_HEIGHT - 8 - 26, width: 80, height: 26 };
const START_BUTTON = { x: 170, y: 116, width: 140, height: 38 };

interface Pop {
    text: GameObjects.Text;
    lifeMs: number;
}

interface Speck {
    x: number;
    y: number;
    vx: number;
    vy: number;
    lifeMs: number;
}

function dollars(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
}

interface NoodleShopData {
    // The player's saved level (1-6), and the perfect bowls so far toward the next one.
    level?: number;
    progress?: number;
    skipTutorial?: boolean;
}

export class NoodleShop extends Scene {
    private state!: NoodleShopState;
    private mode: Mode = 'title';
    // The first shift: no hurry until a bowl is served and both messages are read.
    private warmUp = false;
    private bowlServed = false;
    private lesson: { kind: Lesson; sign: HandSign } | null = null;
    private holdingPointer = false;
    private holdingKey = false;
    private best = 0;

    private back!: GameObjects.Graphics;
    private over!: GameObjects.Graphics;
    private hands!: GameObjects.Graphics;
    private bowl!: GameObjects.Image;
    private jug!: GameObjects.Image;
    private bowlItems: GameObjects.Image[] = [];
    private fallingItems: GameObjects.Image[] = [];
    private slots: GameObjects.Image[] = [];
    private slotBoxes!: GameObjects.Graphics;

    private ticket!: GameObjects.Container;
    private ticketBox!: GameObjects.Graphics;
    private ticketId = 0;

    private stepBoxes!: GameObjects.Graphics;
    private stepTexts: GameObjects.Text[] = [];
    private help!: GameObjects.Text;
    private grade!: GameObjects.Text;
    private tap!: GameObjects.Text;
    private hold!: GameObjects.Text;
    private clock!: GameObjects.Text;
    private pay!: GameObjects.Text;

    private overlay!: GameObjects.Container;
    private pops: Pop[] = [];
    private spills: { x: number; width: number }[] = [];
    private drops: Speck[] = [];
    private steam: Speck[] = [];
    private splats: { item: string; x: number; lifeMs: number }[] = [];

    constructor() {
        super('NoodleShop');
    }

    create(data: NoodleShopData): void {
        this.state = newNoodleShop(Date.now() | 0, dayKind(currentSave(this).dayMinutes), data?.level ?? 1, data?.progress ?? 0);
        this.warmUp = !data?.skipTutorial && !currentSave(this).jobs.worked.steam?.shifts;
        this.bowlServed = false;
        this.lesson = null;
        this.mode = 'title';
        this.holdingPointer = false;
        this.holdingKey = false;
        this.bowlItems = [];
        this.fallingItems = [];
        this.slots = [];
        this.stepTexts = [];
        this.pops = [];
        this.spills = [];
        this.drops = [];
        this.steam = [];
        this.splats = [];
        this.ticketId = 0;

        this.add.image(0, 0, TEXTURES.noodleShopBackground).setOrigin(0);
        this.back = this.add.graphics().setDepth(DEPTH.back);
        this.bowl = this.add.image(0, 0, TEXTURES.noodleBowl).setOrigin(0).setDepth(DEPTH.bowl).setVisible(false);
        this.over = this.add.graphics().setDepth(DEPTH.over);
        this.hands = this.add.graphics().setDepth(DEPTH.over);
        this.jug = this.add.image(0, 0, TEXTURES.noodleJug).setOrigin(0).setDepth(DEPTH.jug).setVisible(false);
        this.slotBoxes = this.add.graphics().setDepth(DEPTH.items);
        INGREDIENTS.forEach((item, index) => {
            this.slots.push(this.add.image(slotLeft(index) + 6, NOODLE_SHOP.toppings.slotY + 3, INGREDIENT_TEXTURES[item])
                .setOrigin(0).setScale(2).setDepth(DEPTH.items).setVisible(false));
        });

        this.addHud();
        this.ticket = this.add.container(0, 0).setDepth(DEPTH.ticket);
        this.ticketBox = this.add.graphics();
        this.overlay = this.add.container(0, 0).setDepth(DEPTH.overlay);
        new Button(this, QUIT_BUTTON.x, QUIT_BUTTON.y, QUIT_BUTTON.width, QUIT_BUTTON.height, '[B] QUIT', 'secondary', () => this.finish(false));

        this.input.keyboard?.on('keydown', this.handleKeyDown);
        this.input.keyboard?.on('keyup', this.handleKeyUp);
        this.input.on('pointerdown', this.handlePointerDown);
        this.input.on('pointerup', this.handlePointerUp);
        this.events.once('shutdown', () => {
            this.input.keyboard?.off('keydown', this.handleKeyDown);
            this.input.keyboard?.off('keyup', this.handleKeyUp);
            this.input.off('pointerdown', this.handlePointerDown);
            this.input.off('pointerup', this.handlePointerUp);
        });

        this.showTitle();
        this.render(0);
    }

    update(_time: number, deltaMs: number): void {
        const dt = Math.min(deltaMs, MAX_FRAME_MS);
        if (this.mode === 'play') {
            if (this.lesson) {
                this.updateLesson(dt);
            } else {
                this.state = updateNoodleShop(this.state, dt, this.holdingPointer || this.holdingKey);
                this.handleEvents(this.state.events);
                this.keepWarmUp();
            }
            if (this.state.stage === 'done') {
                this.showEnd();
            }
        }
        this.render(dt);
    }

    // Input

    private readonly handleKeyDown = (event: KeyboardEvent): void => {
        if (this.mode !== 'play') {
            if (!event.repeat && START_KEYS.includes(event.code)) {
                this.mode === 'title' ? this.start() : this.finish(true);
            } else if (!event.repeat && QUIT_KEYS.includes(event.code)) {
                this.finish(this.mode === 'end');
            }
            return;
        }
        if (this.lesson && !QUIT_KEYS.includes(event.code)) {
            if (!event.repeat && START_KEYS.includes(event.code)) {
                this.dismissLesson();
            }
            return;
        }
        if (HOLD_KEYS.includes(event.code)) {
            event.preventDefault();
            if (this.state.stage === 'pour') {
                this.holdingKey = true;
            } else if (!event.repeat) {
                this.act(tapPull(this.state));
            }
        } else if (!event.repeat && DROP_KEYS.includes(event.code)) {
            this.act(dropIngredient(this.state, DROP_KEYS.indexOf(event.code)));
        } else if (!event.repeat && QUIT_KEYS.includes(event.code)) {
            this.finish(false);
        }
    };

    private readonly handleKeyUp = (event: KeyboardEvent): void => {
        if (HOLD_KEYS.includes(event.code)) {
            this.holdingKey = false;
        }
    };

    // Buttons handle their own taps; everything else comes here.
    private readonly handlePointerDown = (pointer: Input.Pointer, tappedObjects: GameObjects.GameObject[]): void => {
        if (tappedObjects.length > 0) {
            return;
        }
        const { x, y } = pointer;
        if (this.mode === 'title') {
            const b = START_BUTTON;
            if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) {
                this.start();
            }
            return;
        }
        if (this.mode !== 'play') {
            return;
        }
        if (this.lesson) {
            this.dismissLesson();
            return;
        }
        switch (this.state.stage) {
            case 'pull':
                if (y > PULL_AREA_TOP && y < COUNTER_Y + 20) {
                    this.act(tapPull(this.state));
                }
                break;
            case 'pour':
                this.holdingPointer = true;
                break;
            case 'top': {
                const slot = slotAt(x, y);
                if (slot >= 0) {
                    this.act(dropIngredient(this.state, slot));
                }
                break;
            }
        }
    };

    private readonly handlePointerUp = (): void => {
        this.holdingPointer = false;
    };

    private act(next: NoodleShopState): void {
        this.state = next;
        this.handleEvents(next.events);
    }

    private start(): void {
        this.state = newNoodleShop(Date.now() | 0, dayKind(currentSave(this).dayMinutes), this.state.level, this.state.perfects);
        if (this.warmUp) {
            this.state = hangTicket(this.state, false);
        }
        this.mode = 'play';
        this.overlay.removeAll(true);
        this.spills = [];
    }

    // The first shift's messages

    private keepWarmUp(): void {
        if (!this.warmUp) {
            return;
        }
        this.bowlServed ||= this.state.events.some((event) => event.kind === 'served' && event.result.payCents > 0);
        this.state = withoutHurry(this.state);
        if (this.state.ticket) {
            return;
        }
        // The first ticket is off the rail: another regular, with the message once a bowl has been served.
        this.state = hangTicket(this.state, false);
        if (this.bowlServed) {
            this.teach('patience');
        }
    }

    private teach(kind: Lesson): void {
        this.lesson?.sign.destroy();
        this.lesson = { kind, sign: new HandSign(this, SIGNS[kind]) };
    }

    // The game holds still; the regular's strip runs down to show what it does.
    private updateLesson(dt: number): void {
        const lesson = this.lesson!;
        lesson.sign.update(dt);
        const { ticket } = this.state;
        if (ticket) {
            const left = lesson.kind === 'patience' ? 1 - 0.8 * lesson.sign.readShare : 1;
            this.state = { ...this.state, ticket: { ...ticket, ageMs: ticket.ageMs + dt, patienceLeftMs: ticket.patienceMs * left } };
        }
        if (lesson.sign.readLongEnough) {
            this.nextLesson();
        }
    }

    private dismissLesson(): void {
        if (this.lesson?.sign.canDismiss) {
            this.nextLesson();
        }
    }

    // From the regular to the New Yorker, then the real shift, starting with that New Yorker's bowl.
    private nextLesson(): void {
        if (this.lesson?.kind === 'patience') {
            this.state = hangTicket(this.state, true);
            this.teach('newYorker');
            return;
        }
        this.lesson?.sign.destroy();
        this.lesson = null;
        this.warmUp = false;
        this.holdingPointer = false;
        this.holdingKey = false;
    }

    private finish(finished: boolean): void {
        // The end box has banked the pay already; a quit during play banks it here.
        if (this.mode === 'play') {
            bankPay(this, this.state.payCents);
        }
        const { level, perfects, perfectBowls, payCents } = this.state;
        const good = finished && perfectBowls >= NOODLE_SHOP.perfectsForGoodShift;
        const result: NoodleShopResult = { level, perfects, payCents, finished, good };
        this.scene.start('Overworld', { noodleShopResult: result });
    }

    // Events: sounds and pop-up words

    private handleEvents(events: NoodleEvent[]): void {
        for (const event of events) {
            switch (event.kind) {
                case 'goodPull':
                    playKitchenSound(this, 'pop');
                    break;
                case 'snap':
                    playKitchenSound(this, 'trash');
                    this.pop('SNAP!', PULL_CENTER.x, 112, 'ink');
                    break;
                case 'silky':
                    this.pop('SILKY!', PULL_CENTER.x, 124, 'taxiYellow');
                    break;
                case 'pourStart':
                    playKitchenSound(this, 'toasterDown');
                    this.spills = [];
                    break;
                case 'spill':
                    this.spill(event.x);
                    break;
                case 'pourDone':
                    this.pop(event.quality === 'clean' ? 'CLEAN POUR!' : event.quality === 'ok' ? 'OK POUR' : 'MESSY POUR',
                        this.state.bowl.x, 130, event.quality === 'messy' ? 'red' : 'whiteCream');
                    break;
                case 'landed':
                    playKitchenSound(this, 'sizzle');
                    break;
                case 'missed':
                    playKitchenSound(this, 'trash');
                    this.splats.push({ item: event.item, x: event.x - 16, lifeMs: 600 });
                    this.pop('MISS', event.x, COUNTER_Y - 30, 'ink');
                    break;
                case 'alreadyIn':
                    this.pop('ALREADY IN', slotLeft(INGREDIENTS.indexOf(event.item)) + 22, 150, 'whiteCream');
                    break;
                case 'served': {
                    const { right, payCents, tipCents, timeUp } = event.result;
                    playKitchenSound(this, 'bell');
                    if (timeUp) {
                        this.pop("TIME'S UP!", 240, 120, 'taxiYellow');
                    }
                    const label = right === 3 ? `PERFECT! +${dollars(payCents + tipCents)}`
                        : payCents > 0 ? `+${dollars(payCents)} NO TIP` : 'NO PAY';
                    this.pop(label, TICKET.x + TICKET.width / 2 + 20, TICKET.y + 30, payCents > 0 ? 'whiteCream' : 'red');
                    break;
                }
                case 'left':
                    this.pop('THEY LEFT!', TICKET.x + TICKET.width / 2 + 20, TICKET.y + 30, 'red');
                    break;
                case 'levelUp':
                    this.pop(`LEVEL ${event.level}!`, SIGN.x + SIGN.width / 2, 80, 'taxiYellow');
                    break;
                case 'newTicket':
                    break;
            }
        }
    }

    private pop(text: string, centerX: number, y: number, color: ColorName): void {
        // Dark words get a white outline so they stay readable; light words get an ink one.
        const object = addPixelText(this, centeredX(text, centerX), y, text, color)
            .setStroke(colorHex(color === 'ink' ? 'whiteCream' : 'ink'), 4).setDepth(DEPTH.pop);
        this.pops.push({ text: object, lifeMs: 1000 });
    }

    private spill(x: number): void {
        if (Math.random() < 0.35) {
            for (let k = 0; k < 3; k++) {
                this.drops.push({ x, y: COUNTER_Y - 2, vx: (Math.random() - 0.5) * 100, vy: -30 - Math.random() * 50, lifeMs: 350 });
            }
            if (this.spills.length < 50) {
                this.spills.push({ x: x + (Math.random() - 0.5) * 10, width: 4 + Math.round(Math.random() * 5) });
            }
        }
    }

    // HUD

    private addHud(): void {
        addPixelText(this, centeredX('STEAM', SIGN.x + SIGN.width / 2, 16), 22, 'STEAM', 'whiteCream', 16).setDepth(DEPTH.hud);
        addPixelText(this, centeredX('HAND-PULLED', SIGN.x + SIGN.width / 2), 40, 'HAND-PULLED', 'steamOrangeLight').setDepth(DEPTH.hud);
        this.clock = addPixelText(this, 0, 56, '2:00', 'whiteCream', 16).setDepth(DEPTH.hud);
        this.pay = addPixelText(this, 0, 78, '', 'steamOrange').setDepth(DEPTH.hud);
        addCenteredWeekday(this, SIGN.x + SIGN.width / 2, 10, 'whiteCream').setDepth(DEPTH.hud);

        this.stepBoxes = this.add.graphics().setDepth(DEPTH.hud);
        STEPS.forEach((step, i) => {
            const x = 140 + i * 62;
            this.stepTexts.push(addPixelText(this, centeredX(step.label, x + 28), 22, step.label, 'ink').setDepth(DEPTH.hud));
        });
        this.help = addPixelText(this, 0, 50, '', 'ink').setLineSpacing(4).setDepth(DEPTH.hud);
        this.grade = addPixelText(this, 0, 100, '', 'ink', 16).setDepth(DEPTH.hud);
        this.tap = addPixelText(this, centeredX('TAP', PULL_CENTER.x, 16), 0, 'TAP', 'ink', 16).setDepth(DEPTH.hud);
        this.hold = addPixelText(this, centeredX('HOLD', PULL_CENTER.x, 16), 140, 'HOLD', 'whiteCream', 16)
            .setStroke(colorHex('ink'), 3).setDepth(DEPTH.hud);
    }

    // Overlays

    private showTitle(): void {
        this.overlay.removeAll(true);
        this.overlay.add(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('ink'), 0.6).setOrigin(0));
        this.addStartButton(START_BUTTON.x, START_BUTTON.y, START_BUTTON.width, START_BUTTON.height, 'START');
    }

    private addStartButton(x: number, y: number, width: number, height: number, label: string): void {
        const shapes = [
            this.add.rectangle(x - 1, y - 1, width + 2, height + 2, colorNumber('ink')).setOrigin(0),
            this.add.rectangle(x, y, width, height, colorNumber('steamOrange')).setOrigin(0),
            this.add.rectangle(x, y + height - 3, width, 3, colorNumber('steamOrangeDark')).setOrigin(0),
            addPixelText(this, centeredX(label, x + width / 2, 16), y + Math.round(height / 2) - 9, label, 'whiteCream', 16)
        ];
        this.overlay.add(shapes);
    }

    private showEnd(): void {
        if (this.mode === 'end') {
            return;
        }
        this.mode = 'end';
        this.holdingPointer = false;
        this.holdingKey = false;
        this.best = Math.max(this.best, this.state.payCents);
        bankPay(this, this.state.payCents);

        const x = 104;
        const y = 30;
        const width = 272;
        const height = 210;
        this.overlay.removeAll(true);
        this.overlay.add([
            this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('ink'), 0.6).setOrigin(0),
            this.add.rectangle(x - 3, y - 3, width + 6, height + 6, colorNumber('ink')).setOrigin(0),
            this.add.rectangle(x - 2, y - 2, width + 4, height + 4, colorNumber('whiteCream')).setOrigin(0),
            this.add.rectangle(x, y, width, 30, colorNumber('steamOrange')).setOrigin(0),
            this.add.rectangle(x, y + 30, width, 2, colorNumber('ink')).setOrigin(0),
            addPixelText(this, centeredX('SHIFT OVER', x + width / 2, 16), y + 7, 'SHIFT OVER', 'whiteCream', 16)
        ]);
        const rows: [string, string][] = [
            ['BOWLS SERVED', String(this.state.served)],
            ['TIPS', dollars(this.state.tipCents)],
            ['EARNED', dollars(this.state.payCents)],
            ['BEST SHIFT', dollars(this.best)]
        ];
        rows.forEach(([label, value], i) => {
            const rowY = y + 46 + i * 24;
            this.overlay.add([
                addPixelText(this, x + 24, rowY, label, 'ink'),
                addPixelText(this, x + width - 24 - value.length * 8, rowY, value, i === 2 ? 'steamOrangeDark' : 'ink'),
                this.add.rectangle(x + 24, rowY + 14, width - 48, 1, colorNumber('steamTileLine')).setOrigin(0)
            ]);
        });
        new Button(this, x + width / 2 - 50, y + height - 42, 100, 28, '[A] DONE', 'primary', () => this.finish(true)).setDepth(DEPTH.overlay + 1);
    }

    // Drawing

    private render(dt: number): void {
        const state = this.state;
        this.back.clear();
        this.over.clear();
        this.hands.clear();
        this.tap.setVisible(false);
        this.renderHud();
        this.renderTicket(state.ticket);

        const stage = this.mode === 'title' ? 'pull' : state.stage;
        const showBowl = stage === 'drop' || stage === 'pour' || stage === 'top';
        this.bowl.setVisible(showBowl).setPosition(Math.round(state.bowl.x) - BOWL_ORIGIN.x, RIM_Y - BOWL_ORIGIN.y);

        if (stage === 'pull' || stage === 'drop') {
            const sink = stage === 'drop' ? Math.max(0, (state.stageMs - 450) / 450) : 0;
            if (sink < 1) {
                this.drawHands(sink);
            }
        }
        if (showBowl) {
            this.drawBowlContents();
        }

        this.renderPour(stage === 'pour');
        this.renderToppings(stage === 'top', dt);
        this.renderBowlItems(showBowl);
        this.renderEffects(dt);

        this.grade.setVisible(stage === 'pull' && this.mode === 'play' && !this.lesson);
        const name = gradeName(state.pull.strands);
        this.grade.setText(name).setX(centeredX(name, PULL_CENTER.x, 16))
            .setColor(colorHex(state.pull.strands >= 64 ? 'whiteCream' : 'ink'));
        this.hold.setVisible(stage === 'pour' && state.stageMs < 2500);
    }

    private renderHud(): void {
        const state = this.state;
        const seconds = Math.ceil(state.shiftLeftMs / 1000);
        const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
        this.clock.setText(clock).setX(centeredX(clock, SIGN.x + SIGN.width / 2, 16))
            .setColor(colorHex(seconds <= 15 && this.mode === 'play' ? 'taxiYellow' : 'whiteCream'));
        const pay = `${dollars(state.payCents)}  LV ${state.level}`;
        this.pay.setText(pay).setX(centeredX(pay, SIGN.x + SIGN.width / 2));

        const current = state.stage === 'drop' ? 'pour' : state.stage;
        this.stepBoxes.clear();
        STEPS.forEach((step, i) => {
            const x = 140 + i * 62;
            const on = step.id === current;
            this.stepBoxes.fillStyle(colorNumber('ink')).fillRect(x - 1, 15, 58, 22);
            this.stepBoxes.fillStyle(colorNumber(on ? 'whiteCream' : 'steamOrangeDark')).fillRect(x, 16, 56, 20);
            if (i < 2) {
                this.stepBoxes.fillStyle(colorNumber('ink')).fillRect(x + 57, 25, 4, 2);
            }
            this.stepTexts[i].setColor(colorHex(on ? 'ink' : 'steamOrange'));
        });
        const help = HELP[state.stage] ?? '';
        this.help.setText(help).setX(centeredX(help.split('\n')[0], HELP_CENTER_X)).setVisible(state.stage !== 'done' && !this.lesson);
    }

    private renderTicket(ticket: Ticket | null): void {
        this.ticket.setVisible(ticket !== null);
        if (!ticket) {
            return;
        }
        const { x, width, height } = TICKET;
        if (ticket.id !== this.ticketId) {
            this.ticketId = ticket.id;
            this.ticket.removeAll(true);
            this.ticketBox = this.add.graphics();
            this.ticket.add(this.ticketBox);
            this.ticket.add(addPixelText(this, x + 5, 4, `NO. ${ticket.id}`, 'steel'));
            if (ticket.nyVisitor) {
                const tag = this.add.rectangle(x + width - 30, 3, 25, 11, colorNumber('taxiYellow')).setOrigin(0);
                this.ticket.add([tag, addPixelText(this, x + width - 29, 5, 'NYC', 'ink')]);
            }
            wantedItems(ticket).forEach((item, k) => {
                const rowY = 18 + k * 17;
                this.ticket.add(this.add.image(x + 4, rowY, INGREDIENT_TEXTURES[item]).setOrigin(0));
                this.ticket.add(addPixelText(this, x + 22, rowY + 4, INGREDIENT_NAMES[item], k === 0 ? 'steamOrangeDark' : 'ink'));
            });
        }

        let y = TICKET.y;
        let alpha = 1;
        if (ticket.leaving?.kind === 'served') {
            y -= ticket.leaving.ms * 0.06;
            alpha = Math.max(0, 1 - ticket.leaving.ms / NOODLE_SHOP.servedLeaveMs);
        }
        if (ticket.ageMs < 250 && !ticket.leaving) {
            y -= (250 - ticket.ageMs) * 0.12;
        }
        this.ticket.setPosition(0, Math.round(y)).setAlpha(alpha);

        const box = this.ticketBox.clear();
        const flashing = ticket.leaving?.kind === 'gone' && Math.floor(ticket.leaving.ms / 150) % 2 === 0;
        box.fillStyle(colorNumber(flashing ? 'red' : 'ink')).fillRect(x - 2, -2, width + 4, height + 4);
        box.fillStyle(colorNumber('whiteCream')).fillRect(x, 0, width, height);
        box.fillStyle(colorNumber('ink')).fillRect(x + width / 2 - 5, -5, 10, 7);
        box.fillStyle(colorNumber('steelLight')).fillRect(x + width / 2 - 4, -4, 8, 5);
        box.fillStyle(colorNumber('steamTileLine')).fillRect(x + 5, 34, width - 10, 1);
        // The patience tape: teal for regulars, taxi yellow for New Yorkers. Its marks tick away.
        box.fillStyle(colorNumber(ticket.nyVisitor ? 'taxiYellow' : 'teal')).fillRect(x, height - 7, width, 7);
        const marks = Math.ceil(14 * ticket.patienceLeftMs / ticket.patienceMs);
        box.fillStyle(colorNumber(ticket.nyVisitor ? 'ink' : 'whiteCream'));
        for (let i = 0; i < marks; i++) {
            box.fillRect(x + 2 + i * 8, height - 7 + (i % 2 ? 4 : 1), 4, 2);
        }
    }

    private drawHands(sink: number): void {
        const state = this.state;
        const pull = state.pull;
        const g = this.hands;
        const cx = PULL_CENTER.x;
        const y0 = PULL_CENTER.y + sink * 30;
        const s = pull.snapMs > 0 ? 0.55 : state.stage === 'drop' ? 0.15 : stretchOf(pull.phase);
        const half = 34 + 126 * s;
        const left = cx - half;
        const right = cx + half;
        const tight = this.mode === 'play' && isTight(state);
        g.setAlpha(1 - sink);

        if (pull.snapMs > 0) {
            const k = 1 - pull.snapMs / NOODLE_SHOP.pull.snapMs;
            for (let i = 0; i < 26; i++) {
                this.rect(g, left + 6 + i * 0.7, y0 + i + k * 8, 9, 3, 'dough');
                this.rect(g, right - 15 - i * 0.7, y0 + i + k * 8, 9, 3, 'doughShade');
            }
        } else {
            const n = pull.strands;
            const sag = 4 + 30 * (1 - s);
            const lines = n === 1 ? 1 : Math.min(n, 16);
            const thick = n === 1 ? 10 : n <= 4 ? 4 : n <= 16 ? 3 : n <= 32 ? 2 : 1;
            const band = n === 1 ? 0 : Math.min(16, 3 + Math.log2(n) * 2);
            for (let i = 0; i < lines; i++) {
                const offset = lines === 1 ? 0 : -band / 2 + band * i / (lines - 1);
                const color: ColorName = tight ? (i % 2 ? 'noodle' : 'white') : (i % 2 ? 'doughShade' : 'dough');
                for (let x = Math.round(left + 8); x <= right - 8; x++) {
                    const t = (x - left) / (right - left);
                    const bell = 4 * t * (1 - t);
                    const y = y0 + sag * bell + offset * (0.25 + 0.75 * bell);
                    if (n === 1) {
                        this.rect(g, x, y - 5, 1, 7, tight ? 'white' : 'dough');
                        this.rect(g, x, y + 2, 1, 3, tight ? 'noodle' : 'doughShade');
                    } else {
                        this.rect(g, x, y - thick / 2, 1, thick, color);
                    }
                }
            }
            if (tight) {
                for (let i = 0; i < 5; i++) {
                    this.rect(g, cx - 48 + i * 24 + Math.sin(pull.phase * 3 + i) * 3, y0 - 12 - (i % 2) * 4, 3, 3, 'white');
                }
            }
        }
        this.tap.setVisible(tight && sink === 0).setY(y0 - 40);

        // Orange sleeves with a black cuff and a white flower; plain fists with the thumb on top.
        for (const [handX, side] of [[left, -1], [right, 1]] as const) {
            const x = Math.round(handX - 10);
            const y = Math.round(y0 - 10);
            const sleeveX = side < 0 ? x - 28 : x + 20;
            this.rect(g, sleeveX - 1, y - 4, 30, 26, 'ink');
            this.rect(g, sleeveX, y - 3, 28, 24, 'steamOrangeDark');
            this.rect(g, side < 0 ? sleeveX + 23 : sleeveX, y - 3, 5, 24, 'ink');
            drawLayers(graphicsTarget(g), flower(0, 0, 'whiteCream', 'ink'), { x: sleeveX + (side < 0 ? 8 : 12), y: y + 5 });
            this.rect(g, x - 1, y - 1, 22, 22, 'ink');
            this.rect(g, x, y, 20, 20, 'skinLight');
            const thumbX = side < 0 ? x + 3 : x + 7;
            this.rect(g, thumbX - 1, y - 5, 12, 7, 'ink');
            this.rect(g, thumbX, y - 4, 10, 5, 'skinLight');
        }
    }

    private drawBowlContents(): void {
        const g = this.over;
        const bowl = this.state.bowl;
        const cx = Math.round(bowl.x);
        if (bowl.fill > 0) {
            const ry = Math.max(1, Math.round(5 * Math.min(1, bowl.fill + 0.2)));
            const rx = Math.round(NOODLE_SHOP.bowl.rimHalfWidth - 16 + 12 * bowl.fill);
            this.oval(g, cx, RIM_Y + 1, rx, ry, 'broth');
            this.rect(g, cx - rx + 8, RIM_Y + 3, rx * 2 - 16, 1, 'brothShade');
        }
        const n = bowl.noodles;
        if (n) {
            const lines = n >= 128 ? 14 : n >= 64 ? 11 : n >= 16 ? 8 : 5;
            const thick = n >= 32 ? 1 : 2;
            for (let i = 0; i < lines; i++) {
                const rowY = RIM_Y - 3 + i * (8 / lines);
                for (let x = cx - 46; x <= cx + 46; x++) {
                    const dy = rowY + Math.sin(x * 0.28 + i * 1.7) * 1.5 - RIM_Y - 1;
                    if ((x - cx) ** 2 / 48 ** 2 + dy ** 2 / 25 > 1) {
                        continue;
                    }
                    this.rect(g, x, RIM_Y + 1 + dy, 1, thick, i % 3 === 0 ? 'noodleShade' : 'noodle');
                }
            }
        }
    }

    private renderPour(visible: boolean): void {
        const pour = this.state.pour;
        this.jug.setVisible(visible && pour !== null);
        for (const spill of this.spills) {
            this.rect(this.back, spill.x - spill.width / 2, COUNTER_Y - 2, spill.width, 2, 'brothShade');
        }
        if (!visible || !pour) {
            return;
        }
        const left = Math.round(pour.jugX) - JUG_ORIGIN_X;
        this.jug.setPosition(left, 92);
        const streamX = left + JUG_SPOUT.x;
        const bottom = pour.onTarget ? RIM_Y - 1 : COUNTER_Y;
        const wave = this.time.now / 60;
        for (let y = 92 + JUG_SPOUT.y; y < bottom; y++) {
            this.rect(this.over, streamX + Math.round(Math.sin(y * 0.5 + wave) * 0.7), y, 4, 1, y % 5 ? 'broth' : 'brothLight');
        }
    }

    private renderToppings(visible: boolean, dt: number): void {
        const state = this.state;
        const box = this.slotBoxes.clear();
        const { slotY, slotWidth, slotHeight } = NOODLE_SHOP.toppings;
        INGREDIENTS.forEach((item, index) => {
            const used = state.bowl.items.includes(item) || state.falling.some((falling) => falling.item === item);
            this.slots[index].setVisible(visible).setAlpha(used ? 0.35 : 1);
            if (!visible) {
                return;
            }
            const x = slotLeft(index);
            box.fillStyle(colorNumber('ink')).fillRect(x - 1, slotY - 1, slotWidth + 2, slotHeight + 2);
            box.fillStyle(colorNumber(used ? 'steamOrangeDark' : 'whiteCream')).fillRect(x, slotY, slotWidth, slotHeight);
            if (index < 3) {
                box.fillStyle(colorNumber('steamOrange')).fillRect(x, slotY + slotHeight - 3, slotWidth, 3);
            }
        });

        while (this.fallingItems.length < state.falling.length) {
            this.fallingItems.push(this.add.image(0, 0, TEXTURES.noodleJug).setOrigin(0).setScale(2).setDepth(DEPTH.items));
        }
        this.fallingItems.forEach((image, i) => {
            const falling = state.falling[i];
            image.setVisible(visible && falling !== undefined);
            if (falling) {
                image.setTexture(INGREDIENT_TEXTURES[falling.item]).setPosition(Math.round(falling.x), Math.round(falling.y));
            }
        });

        // Steam rises off the full bowl.
        if (visible && Math.random() < 4 * dt / 1000) {
            this.steam.push({ x: state.bowl.x + (Math.random() - 0.5) * 60, y: RIM_Y - 4, vx: (Math.random() - 0.5) * 8, vy: -16, lifeMs: 800 + Math.random() * 600 });
        }
    }

    private renderBowlItems(visible: boolean): void {
        const bowl = this.state.bowl;
        const slots = [[-44, -24], [-16, -27], [12, -24], [-30, -16], [-2, -16], [26, -16]];
        while (this.bowlItems.length < bowl.items.length) {
            this.bowlItems.push(this.add.image(0, 0, TEXTURES.noodleJug).setOrigin(0).setScale(2).setDepth(DEPTH.items));
        }
        this.bowlItems.forEach((image, i) => {
            const item = bowl.items[i];
            image.setVisible(visible && item !== undefined);
            if (item) {
                const [dx, dy] = slots[i % slots.length];
                image.setTexture(INGREDIENT_TEXTURES[item]).setPosition(Math.round(bowl.x) + dx, RIM_Y + dy);
            }
        });
    }

    private renderEffects(dt: number): void {
        const seconds = dt / 1000;
        for (const drop of this.drops) {
            drop.x += drop.vx * seconds;
            drop.y += drop.vy * seconds;
            drop.vy += 300 * seconds;
            drop.lifeMs -= dt;
            this.rect(this.over, drop.x, drop.y, 2, 2, 'broth');
        }
        this.drops = this.drops.filter((drop) => drop.lifeMs > 0);

        for (const puff of this.steam) {
            puff.x += puff.vx * seconds;
            puff.y += puff.vy * seconds;
            puff.lifeMs -= dt;
            this.back.fillStyle(colorNumber('white'), Math.min(0.5, puff.lifeMs / 2000)).fillRect(Math.round(puff.x), Math.round(puff.y), 3, 3);
        }
        this.steam = this.steam.filter((puff) => puff.lifeMs > 0 && this.state.stage === 'top');

        for (const splat of this.splats) {
            splat.lifeMs -= dt;
            this.rect(this.back, splat.x + 2, COUNTER_Y - 4, 28, 4, 'ink');
        }
        this.splats = this.splats.filter((splat) => splat.lifeMs > 0);

        for (const pop of this.pops) {
            pop.lifeMs -= dt;
            pop.text.setY(pop.text.y - seconds * 14).setAlpha(Math.min(1, pop.lifeMs / 500));
            if (pop.lifeMs <= 0) {
                pop.text.destroy();
            }
        }
        this.pops = this.pops.filter((pop) => pop.lifeMs > 0);
    }

    private rect(g: GameObjects.Graphics, x: number, y: number, width: number, height: number, color: ColorName): void {
        g.fillStyle(colorNumber(color)).fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
    }

    private oval(g: GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number, color: ColorName): void {
        for (let dy = -ry; dy <= ry; dy++) {
            const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2)));
            this.rect(g, cx - w, cy + dy, 2 * w, 1, color);
        }
    }
}
