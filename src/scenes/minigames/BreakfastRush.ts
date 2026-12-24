// Breakfast Rush, the GB Eats minigame (docs/mocks/GBEats.dc.html). The rules live in src/logic/breakfast.ts and
// the hit testing in src/logic/breakfastTargets.ts; this scene draws the kitchen, tickets and HUD, and turns
// pointer presses and drags into rule actions.
// Touch and mouse: press on food or a source and drag it where it goes, or tap it once and tap where it goes.
// Tap the carton, bacon pack or sausage tray to start cooking; tap a toaster lever to pop a slice up or push it
// down; drag a finished plate into the serve pass along the bottom. It goes to the ticket it matches best, which
// lights up gold while the plate is held.
// Keyboard: Escape, Backspace, X, or B quits. On the end box, Space, Enter, Z, or A plays again.
// Until the player has served a plate in a real shift, a practice order comes first (src/logic/breakfastTutorial.ts):
// one ticket, a pop-up of each food's stages, and a red circle on the next thing to press. SKIP or S leaves it.
// The shift clock starts on the first press after that.
// The shift's pay joins the player's money when the end box opens, or at a quit before that.
import { Scene, type GameObjects, type Input } from 'phaser';
import { breakfastTexture, TEXTURES } from '../../art/textures.ts';
import type { BreakfastSpriteName } from '../../art/breakfast.ts';
import { playKitchenSound } from '../../audio/kitchenSounds.ts';
import { BREAKFAST, KITCHEN } from '../../data/breakfast.ts';
import type { StopId } from '../../data/stops.ts';
import { shiftGameMinutes } from '../../data/shiftTimes.ts';
import {
    drop, dropTargets, eggStage, flashOn, friesStage, meatStage, matchTicket, newBreakfast, pickUp, shiftPay, sizzleFrame, smokeFor, start, tap, taxiMarks, timeLeft, update,
    type BreakfastEvent, type BreakfastState, type Held, type Meat, type Plate, type PlateResult, type Target, type Ticket
} from '../../logic/breakfast.ts';
import { dropBox, dropCandidates, pickTarget, pressCandidates, type Box, type Candidate } from '../../logic/breakfastTargets.ts';
import { allowed, newTutorial, nextStep, updateTutorial, type Card, type Learned, type Lesson, type TutorialStep } from '../../logic/breakfastTutorial.ts';
import { formatDollars } from '../../logic/money.ts';
import { dayKind, fitsBeforeBed } from '../../logic/day.ts';
import { colorNumber, type ColorName } from '../../palette.ts';
import { bankPay, currentSave, endShift, startSession, startShift } from '../../state/session.ts';
import { applyResult, type MinigameResult } from '../../state/progress.ts';
import { Button } from '../../ui/Button.ts';
import { addWeekday } from '../../ui/WeekdayLabel.ts';
import { Panel } from '../../ui/Panel.ts';
import { floatText } from '../../ui/Popup.ts';
import { ProgressBar } from '../../ui/ProgressBar.ts';
import { addPixelText, centeredX } from '../../ui/text.ts';

// A ticket on its way to its place: how far off it starts, and the seconds since (negative while it waits its turn).
interface Slide {
    slot: number;
    x: number;
    y: number;
    age: number;
}

interface BreakfastData {
    stopId?: StopId;
    skipTutorial?: boolean;
    goodEarlier?: boolean;
    // The player's saved level (1-5), and the tipped plates in a row so far toward the next one.
    level?: number;
    progress?: number;
}

const MAX_FRAME_MS = 100;
// A press that moves farther than this (in game pixels; 8 screen pixels) is a drag, not a tap.
const DRAG_DISTANCE = 4;
// On touch, the held item floats this far above the finger, so the finger doesn't hide it.
const TOUCH_LIFT = 12;
const ACT_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyA'];
const QUIT_KEYS = ['Escape', 'Backspace', 'KeyX', 'KeyB'];
const DEPTH = { food: 1, basket: 2, smoke: 3, plate: 4, plateFood: 5, ticket: 10, hud: 12, outline: 14, held: 16, veil: 9, card: 26, end: 30 };

// Ends above the potato basket (y 70).
const TITLE = { x: 8, y: 7, width: 145, height: 61 };
const TICKET = { x: 165, y: 11, width: 94, height: 64, gap: 6, drop: [0, 2, 1] };
const TAPE_CELLS = 20;
// The practice order's words hang on the rail where the second and third tickets go.
const NOTE = { x: 265, y: 13, width: 194, height: 60 };
// Each food's stages, left to right from raw to burnt, drawn at twice their size.
const CARDS: Record<Lesson, { title: string; rows: { sprites: string[]; labels: string[] }[] }> = {
    toast: {
        title: 'TOAST',
        rows: [
            { sprites: ['slice_white_plain', 'slice_white_toasted', 'slice_white_burnt'], labels: [] },
            { sprites: ['slice_wheat_plain', 'slice_wheat_toasted', 'slice_wheat_burnt'], labels: [] },
            { sprites: ['slice_pumpernickel_plain', 'slice_pumpernickel_toasted', 'slice_pumpernickel_burnt'], labels: ['PLAIN', 'TOASTED', 'BURNT'] }
        ]
    },
    egg: {
        title: 'EGGS',
        rows: [{ sprites: ['egg_raw', 'egg_easy', 'egg_medium', 'egg_hard'], labels: ['RAW', 'EASY', 'MEDIUM', 'HARD'] }]
    },
    meat: {
        title: 'SAUSAGE AND BACON',
        rows: [
            { sprites: ['sausage_raw', 'sausage_browned', 'sausage_burnt'], labels: ['RAW', 'COOKED', 'BURNT'] },
            { sprites: ['baconc_raw', 'baconc_crispy', 'baconc_burnt'], labels: ['RAW', 'COOKED', 'BURNT'] }
        ]
    },
    fries: {
        title: 'HOME FRIES',
        rows: [{ sprites: ['fries_raw', 'fries_golden', 'fries_burnt'], labels: ['RAW', 'GOLDEN', 'BURNT'] }]
    }
};
// The stage the practice ticket asks for: what to look for while waiting, and where it is on the ticket.
const WANTED: Record<Lesson, { sprite: string; icon: number }> = {
    toast: { sprite: 'slice_white_toasted', icon: 1 },
    egg: { sprite: 'egg_easy', icon: 0 },
    meat: { sprite: 'baconc_crispy', icon: 2 },
    fries: { sprite: 'fries_golden', icon: 3 }
};
// The ticket hangs alone this long before the first pop-up.
const FIRST_LOOK_SEC = 1.2;
// How long a ticket takes to slide to its place on the rail. A new one follows a little after the others.
const LEVEL_UP_MS = 2600;
const SLIDE_SEC = 0.5;
const SLIDE_GAP_SEC = 0.15;
const STAMPS: Record<PlateResult, { word: string; color: ColorName }> = {
    perfect: { word: 'PERFECT!', color: 'teal' },
    small: { word: 'TIP', color: 'stageFrame' },
    noTip: { word: 'NO TIP', color: 'ticketBrown' },
    noPay: { word: 'NO PAY', color: 'red' }
};

interface TicketView {
    // Holds every part, so the whole ticket can slide.
    group: GameObjects.Container;
    x: number;
    y: number;
    shadow: GameObjects.Rectangle;
    border: GameObjects.Rectangle;
    paper: GameObjects.Rectangle;
    tape: GameObjects.Rectangle[];
    number: GameObjects.Text;
    where: GameObjects.Text;
    icons: GameObjects.Image[];
    veil: GameObjects.Rectangle;
    stampBox: GameObjects.Rectangle;
    stampWord: GameObjects.Text;
    stampPay: GameObjects.Text;
}

export class BreakfastRush extends Scene {
    private state!: BreakfastState;
    private stopId: StopId = 'gbeats';
    private ended = false;
    // The level and progress this shift starts from.
    private saved = { level: 1, tipsInARow: 0 };
    private sprites: GameObjects.Image[] = [];
    private spriteCount = 0;
    private tickets: TicketView[] = [];
    // By ticket number.
    private slides = new Map<number, Slide>();
    private glows!: GameObjects.Graphics;
    private outlines!: GameObjects.Graphics;
    private frame!: GameObjects.Graphics;
    private payText!: GameObjects.Text;
    private servedText!: GameObjects.Text;
    private levelText!: GameObjects.Text;
    // One for each tipped plate in a row toward the next level.
    private tipPips: GameObjects.Rectangle[] = [];
    private timeBar!: ProgressBar;

    // The practice order; null in a real shift.
    private tutorial: { learned: Set<Learned>; clock: number; card: Card | null; closeCard: (() => void) | null } | null = null;
    private noteParts: { panel: Panel; lines: GameObjects.Text[]; skip: Button } | null = null;
    private circles!: GameObjects.Graphics;

    // The pointer being followed, and what its press did.
    private pointerId: number | null = null;
    private pointer = { x: 0, y: 0, touch: false };
    private pressAt = { x: 0, y: 0 };
    private moved = false;
    private pickedThisPress = false;
    private pendingTap: Target | null = null;
    private goodEarlier = false;
    private canPlayAgain = false;

    constructor() {
        super('BreakfastRush');
    }

    create(data: BreakfastData): void {
        this.stopId = data?.stopId ?? 'gbeats';
        this.saved = { level: data?.level ?? 1, tipsInARow: data?.progress ?? 0 };
        this.goodEarlier = data?.goodEarlier === true;
        const practice = !data?.skipTutorial && !currentSave(this).bestScores[this.stopId];
        this.tutorial = practice ? { learned: new Set(), clock: 0, card: null, closeCard: null } : null;
        this.noteParts = null;
        this.state = practice ? newTutorial() : this.newShift();
        this.ended = false;
        this.sprites = [];
        this.tickets = [];
        this.slides = new Map();
        this.pointerId = null;

        this.add.image(0, 0, TEXTURES.kitchenBackground).setOrigin(0);
        addPixelText(this, centeredX('TOAST-O 4', 408), 150, 'TOAST-O 4', 'red');

        this.glows = this.add.graphics().setDepth(DEPTH.smoke);
        this.frame = this.add.graphics().setDepth(DEPTH.plate);
        this.outlines = this.add.graphics().setDepth(DEPTH.outline);
        for (let i = 0; i < 3; i++) {
            this.tickets.push(this.addTicket(i));
        }
        this.addTitlePanel();
        new Button(this, 400, 236, 72, 28, '[B] QUIT', 'secondary', () => this.quit());

        this.circles = this.add.graphics().setDepth(DEPTH.outline);
        if (practice) {
            this.addNote();
        }

        this.setUpInput();
        this.render();
    }

    update(_time: number, deltaMs: number): void {
        if (this.ended) {
            return;
        }
        this.slides.forEach((slide) => { slide.age += Math.min(deltaMs, MAX_FRAME_MS) / 1000; });
        if (this.tutorial) {
            this.updateTutorial(Math.min(deltaMs, MAX_FRAME_MS));
            return;
        }
        this.state = update(this.state, Math.min(deltaMs, MAX_FRAME_MS));
        this.handleEvents(this.state.events);
        this.render();
        if (this.state.over) {
            this.showEndBox();
        }
    }

    // Input

    private setUpInput(): void {
        this.input.on('pointerdown', this.handlePointerDown);
        this.input.on('pointermove', this.handlePointerMove);
        this.input.on('pointerup', this.handlePointerUp);
        this.input.on('pointerupoutside', this.handlePointerUp);
        this.input.keyboard?.on('keydown', this.handleKey);
        this.events.once('shutdown', () => {
            this.input.off('pointerdown', this.handlePointerDown);
            this.input.off('pointermove', this.handlePointerMove);
            this.input.off('pointerup', this.handlePointerUp);
            this.input.off('pointerupoutside', this.handlePointerUp);
            this.input.keyboard?.off('keydown', this.handleKey);
        });
    }

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (event.repeat) {
            return;
        }
        if (QUIT_KEYS.includes(event.code)) {
            this.quit();
        } else if (this.tutorial?.closeCard && ACT_KEYS.includes(event.code)) {
            this.dismissCard();
        } else if (this.tutorial && event.code === 'KeyS') {
            this.endTutorial();
        } else if (this.ended && ACT_KEYS.includes(event.code)) {
            if (this.canPlayAgain) {
                this.playAgain();
            } else {
                this.finish();
            }
        }
    };

    // Only one finger at a time; a press on a button (QUIT) is the button's.
    private readonly handlePointerDown = (pointer: Input.Pointer, tappedObjects: GameObjects.GameObject[]): void => {
        if (this.ended || tappedObjects.length > 0 || this.pointerId !== null) {
            return;
        }
        if (this.tutorial?.closeCard) {
            this.dismissCard();
            return;
        }
        this.pointerId = pointer.id;
        this.trackPointer(pointer);
        this.pressAt = { x: pointer.x, y: pointer.y };
        this.moved = false;
        this.pickedThisPress = false;
        this.pendingTap = null;
        this.apply(start(this.state));

        // Holding something from an earlier tap: this press only aims; the drop happens on release.
        if (this.state.held) {
            return;
        }
        const target = pickTarget(this.pressable(), pointer.x, pointer.y);
        if (!target) {
            return;
        }
        if (target.kind === 'lever' || target.kind === 'trash') {
            this.pendingTap = target;
            return;
        }
        this.apply(pickUp(this.state, target));
        this.pickedThisPress = this.state.held !== null;
    };

    private readonly handlePointerMove = (pointer: Input.Pointer): void => {
        if (pointer.id !== this.pointerId) {
            if (this.pointerId === null) {
                this.trackPointer(pointer);
            }
            return;
        }
        this.trackPointer(pointer);
        if (Math.abs(pointer.x - this.pressAt.x) + Math.abs(pointer.y - this.pressAt.y) > DRAG_DISTANCE) {
            this.moved = true;
        }
    };

    private readonly handlePointerUp = (pointer: Input.Pointer): void => {
        if (pointer.id !== this.pointerId) {
            return;
        }
        this.pointerId = null;
        this.trackPointer(pointer);
        if (this.ended) {
            return;
        }

        if (this.state.held) {
            // Picked up by a tap: keep holding it until the next tap says where it goes.
            if (this.pickedThisPress && !this.moved) {
                return;
            }
            this.apply(drop(this.state, pickTarget(this.droppable(), pointer.x, pointer.y)));
        } else if (this.pendingTap && !this.moved) {
            this.apply(tap(this.state, this.pendingTap));
        }
        this.pendingTap = null;
    };

    private trackPointer(pointer: Input.Pointer): void {
        this.pointer = { x: pointer.x, y: pointer.y, touch: pointer.wasTouch };
    }

    // In the practice order only the step's own target answers.
    private pressable(): Candidate[] {
        const step = this.step();
        return step && step.kind !== 'alone' ? allowed(pressCandidates(this.state), step.kind === 'do' ? step.from : null) : pressCandidates(this.state);
    }

    private droppable(): Candidate[] {
        const step = this.step();
        return step && step.kind !== 'alone' ? allowed(dropCandidates(this.state), step.kind === 'do' ? step.to : null) : dropCandidates(this.state);
    }

    private apply(next: BreakfastState): void {
        if (next !== this.state) {
            this.state = next;
            this.handleEvents(next.events);
            this.render();
        }
    }

    private handleEvents(events: BreakfastEvent[]): void {
        for (const event of events) {
            if (event.kind === 'trash') {
                this.tutorial?.learned.add('trash');
            }
            switch (event.kind) {
                case 'sizzle':
                case 'toasterDown':
                case 'pop':
                case 'trash':
                    playKitchenSound(this, event.kind);
                    break;
                case 'served': {
                    playKitchenSound(this, 'bell');
                    const color: ColorName = event.result === 'noPay' ? 'pink' : 'mint';
                    floatText(this, KITCHEN.plateX[event.plate] + 48, 190, this.tutorial ? STAMPS[event.result].word : event.cents > 0 ? `+${formatDollars(event.cents)}` : 'NO PAY', color);
                    break;
                }
                case 'levelUp':
                    floatText(this, 243, 136, `LEVEL ${event.level}!`, 'gold', LEVEL_UP_MS);
                    BREAKFAST.levels[event.level - 1].news.forEach((line, i) =>
                        floatText(this, 243, 150 + i * 12, line, 'whiteCream', LEVEL_UP_MS));
                    break;
                case 'walkOut':
                    floatText(this, this.tickets[event.ticket].x + TICKET.width / 2, TICKET.y + TICKET.height + 4, 'WALKED OUT', 'pink');
                    break;
            }
        }
    }

    // Drawing

    private render(): void {
        const state = this.state;
        const frame = Math.floor(state.time * 2) % 2;
        this.spriteCount = 0;
        this.glows.clear();

        state.eggs.forEach((egg, i) => {
            if (egg) {
                const [x, y] = KITCHEN.eggSpots[i];
                this.sprite(`egg_${eggStage(state.time - egg.born)}`, x, y, DEPTH.food);
            }
        });
        state.meats.forEach((meat, i) => {
            if (meat) {
                const [x, y] = KITCHEN.meatRows[i];
                this.sprite(meatSprite({ kind: meat.kind, stage: meatStage(meat.kind, state.time - meat.born) }, false), x, y, DEPTH.food);
                // Oil flecks spray past the strip, so they draw above every row.
                const fleck = sizzleFrame(meat.kind, state.time - meat.born);
                if (fleck >= 0) {
                    this.sprite(`sizzle_${meat.kind}_${fleck}`, x - 10, y - (meat.kind === 'bacon' ? 16 : 14), DEPTH.food + 0.5);
                }
            }
        });
        state.baskets.forEach((basket, i) => {
            const x = KITCHEN.basketX[i];
            this.sprite(basket ? `basket_${friesStage(state.time - basket.born)}` : 'basket_empty', x, KITCHEN.basketY, DEPTH.basket);
            if (basket) {
                this.sprite(`bubbles_${frame}`, x, KITCHEN.basketY, DEPTH.basket + 0.5);
                const fleck = sizzleFrame('fries', state.time - basket.born);
                if (fleck >= 0) {
                    this.sprite(`sizzle_fries_${fleck}`, x - 10, KITCHEN.basketY - 16, DEPTH.basket + 0.6);
                }
            }
        });
        state.slots.forEach((slot, i) => {
            const x = KITCHEN.slotX[i];
            if (slot && !slot.down) {
                this.sprite(`peek_${slot.bread}_${slot.level}`, x + Math.floor((26 - SLICE_WIDTH) / 2), 130, DEPTH.food);
            }
            if (slot && slot.down) {
                this.glows.fillStyle(colorNumber('toasterGlow'), 0.35).fillRect(x - 1, 139, 28, 5);
                this.glows.fillStyle(colorNumber('toasterGlow'), 1).fillRect(x + 1, 142, 24, 1);
                const smoke = smokeFor(state.time - slot.born);
                if (smoke !== 'none') {
                    this.sprite(`smoke_${SMOKE_SPRITES[smoke]}_${frame}`, x - 1, 102, DEPTH.smoke);
                }
            }
            this.sprite('knob', x + 8, slot && slot.down ? 176 : 158, DEPTH.food);
        });

        const heldPlate = state.held?.cat === 'plate' ? state.held.index : -1;
        state.plates.forEach((plate, i) => {
            if (i !== heldPlate) {
                this.drawPlate(plate, KITCHEN.plateX[i], KITCHEN.plateY, DEPTH.plate);
            }
        });
        this.frame.clear().lineStyle(1, colorNumber('ink')).strokeRect(KITCHEN.plateX[state.active] - 4.5, 198.5, 105, 35);
        this.frame.lineStyle(2, colorNumber('gold')).strokeRect(KITCHEN.plateX[state.active] - 3, 200, 102, 32);

        this.drawHeld(state.held);
        this.drawOutlines();
        this.tickets.forEach((view, i) => {
            view.group.setVisible(i < state.tickets.length);
            if (i < state.tickets.length) {
                this.renderTicket(view, state.tickets[i], i);
            }
        });
        this.slideTickets();
        this.drawTutorial();

        this.payText.setText(this.tutorial ? 'PRACTICE' : `PAY ${formatDollars(shiftPay(state))}`);
        this.servedText.setText(this.tutorial ? '' : `SERVED ${state.served}`);
        this.levelText.setText(this.tutorial ? '' : `LV ${state.level}`);
        this.tipPips.forEach((pip, i) => pip.setVisible(!this.tutorial && state.level < BREAKFAST.levels.length)
            .setFillStyle(colorNumber(i < state.tipsInARow ? 'teal' : 'paver')));
        this.timeBar.setFraction(this.tutorial ? 1 : timeLeft(state) / BREAKFAST.roundSec);
        this.timeBar.setColor(timeLeft(state) < BREAKFAST.hurrySec ? 'hurryRed' : 'teal');

        for (let i = this.spriteCount; i < this.sprites.length; i++) {
            this.sprites[i].setVisible(false);
        }
    }

    // Takes the next image from the pool, so the scene never makes a new one per frame.
    private sprite(name: string, x: number, y: number, depth: number, alpha = 1): GameObjects.Image {
        let image = this.sprites[this.spriteCount];
        if (!image) {
            image = this.add.image(0, 0, breakfastTexture('plate')).setOrigin(0);
            this.sprites.push(image);
        }
        this.spriteCount++;
        return image.setTexture(breakfastTexture(name as BreakfastSpriteName)).setPosition(Math.round(x), Math.round(y))
            .setDepth(depth).setAlpha(alpha).setVisible(true);
    }

    private drawPlate(plate: Plate, x: number, y: number, depth: number): void {
        this.sprite('plate_shadow', x + 3, y + 3, depth, 0.22);
        // Pooled images at one depth draw in the order they were made, so each layer gets its own depth.
        this.sprite('plate', x, y, depth + 0.5);
        if (plate.egg) {
            this.sprite(`egg_${plate.egg}`, x + 4, y + 1, depth + 1);
        }
        if (plate.bread) {
            this.sprite(`slice_${plate.bread.kind}_${plate.bread.level}`, x + 33, y + 1, depth + 1);
        }
        if (plate.fries) {
            this.sprite(`fries_${plate.fries}`, x + 62, y + 2, depth + 1);
        }
        if (plate.meat) {
            this.sprite(meatSprite(plate.meat, true), x + 40, y + (plate.meat.kind === 'bacon' ? 8 : 11), depth + 1);
        }
    }

    private drawHeld(held: Held | null): void {
        if (!held) {
            return;
        }
        const x = this.pointer.x;
        const y = this.pointer.y - (this.pointer.touch ? TOUCH_LIFT : 0);

        if (held.cat === 'plate') {
            this.drawPlate(this.state.plates[held.index], x - 48, y - 12, DEPTH.held);
        } else {
            const name = heldSprite(this.state, held);
            const size = this.textures.get(breakfastTexture(name as BreakfastSpriteName)).getSourceImage();
            this.sprite(name, x - size.width / 2, y - size.height / 2, DEPTH.held);
        }
        this.sprite('hand', x + 2, y - 2, DEPTH.held + 2);
    }

    private drawOutlines(): void {
        this.outlines.clear();
        const held = this.state.held;
        if (!held) {
            return;
        }
        for (const target of this.tutorial ? this.droppable().map((c) => c.target) : dropTargets(this.state)) {
            dashedBox(this.outlines, outlineBox(target));
        }
        // While a plate is held, the ticket it would go to lights up gold.
        if (held.cat === 'plate') {
            const match = matchTicket(this.state, this.state.plates[held.index]);
            if (match) {
                const view = this.tickets[match.ticket];
                this.outlines.lineStyle(1, colorNumber('ink')).strokeRect(view.x - 3.5, view.y - 3.5, TICKET.width + 7, TICKET.height + 7);
                this.outlines.lineStyle(2, colorNumber('gold')).strokeRect(view.x - 2, view.y - 2, TICKET.width + 4, TICKET.height + 4);
            }
        }
    }

    // Tickets keep their identity as they move: each slides from where it was to its place, and a new one comes in
    // from the right edge of the screen.
    private slideTickets(): void {
        const tickets = this.state.tickets;
        let entering = 0;
        tickets.forEach((ticket, slot) => {
            const view = this.tickets[slot];
            const known = this.slides.get(ticket.number);
            if (!known) {
                entering++;
                this.slides.set(ticket.number, { slot, x: 480 - view.x, y: 0, age: -SLIDE_GAP_SEC * entering });
            } else if (known.slot !== slot) {
                const now = slideOffset(known);
                const old = this.tickets[known.slot];
                this.slides.set(ticket.number, { slot, x: old.x + now.x - view.x, y: old.y + now.y - view.y, age: 0 });
            }
            const { x, y } = slideOffset(this.slides.get(ticket.number)!);
            view.group.setPosition(Math.round(x), Math.round(y));
        });
        for (const number of this.slides.keys()) {
            if (!tickets.some((ticket) => ticket.number === number)) {
                this.slides.delete(number);
            }
        }
    }

    private renderTicket(view: TicketView, ticket: Ticket, index: number): void {
        const state = this.state;
        const stamp = state.stamps[index];
        const flashing = flashOn(ticket, state.time);
        const marks = taxiMarks(ticket, state.time);

        view.border.setFillStyle(colorNumber(flashing ? 'ticketFlash' : 'ink'));
        view.tape.forEach((cell, k) => {
            cell.setVisible(ticket.patienceSec !== null);
            cell.setFillStyle(colorNumber(k % 2 === 1 && (k - 1) / 2 < marks ? 'ink' : ticket.newYorker ? 'taxiYellow' : 'teal'));
        });
        view.number.setText(`#${ticket.number}`);
        view.where.setText(ticket.where).setX(view.x + TICKET.width - 4 - ticket.where.length * 8);

        const [egg, bread, meat, fries] = view.icons;
        const iconY = view.y + 22;
        egg.setTexture(breakfastTexture(`egg_${ticket.egg}`));
        bread.setTexture(breakfastTexture(`slice_${ticket.bread.kind}_${ticket.bread.level}` as BreakfastSpriteName));
        bread.setY(iconY + Math.round((20 - bread.height) / 2));
        meat.setTexture(breakfastTexture(meatSprite(ticket.meat, true) as BreakfastSpriteName));
        meat.setY(view.y + 46 + Math.round((12 - meat.height) / 2));
        fries.setTexture(breakfastTexture('fries_golden'));

        const showStamp = stamp !== null;
        [view.veil, view.stampBox, view.stampWord, view.stampPay].forEach((part) => part.setVisible(showStamp));
        if (stamp) {
            const style = STAMPS[stamp.result];
            const pay = stamp.cents > 0 && !this.tutorial ? `+${formatDollars(stamp.cents)}` : '';
            const width = Math.max(style.word.length, pay.length) * 8 + 10;
            const height = pay ? 28 : 18;
            const centerX = view.x + TICKET.width / 2;
            const top = view.y + Math.round((TICKET.height - height) / 2);
            view.stampBox.setPosition(Math.round(centerX - width / 2), top).setSize(width, height).setFillStyle(colorNumber(style.color));
            view.stampWord.setText(style.word).setPosition(centeredX(style.word, centerX), top + 5);
            view.stampPay.setText(pay).setPosition(centeredX(pay, centerX), top + 15);
        }
    }

    // Setup

    private addTicket(index: number): TicketView {
        const x = TICKET.x + index * (TICKET.width + TICKET.gap);
        const y = TICKET.y + TICKET.drop[index];
        const d = DEPTH.ticket;
        const rect = (rx: number, ry: number, w: number, h: number, color: ColorName, alpha = 1) =>
            this.add.rectangle(rx, ry, w, h, colorNumber(color), alpha).setOrigin(0).setDepth(d);

        const shadow = rect(x + 2, y + 2, TICKET.width, TICKET.height, 'ink', 0.25);
        const border = rect(x, y, TICKET.width, TICKET.height, 'ink');
        const paper = rect(x + 1, y + 1, TICKET.width - 2, TICKET.height - 2, 'whiteCream');
        const tapeLeft = x + Math.round((TICKET.width - TAPE_CELLS * 4) / 2);
        const tape = Array.from({ length: TAPE_CELLS }, (_unused, k) => rect(tapeLeft + k * 4, y + 3, 4, 4, 'taxiYellow'));
        const number = addPixelText(this, x + 4, y + 10, '', 'ink').setDepth(d);
        const where = addPixelText(this, x + 4, y + 10, '', 'ticketBrown').setDepth(d);
        const icons = [
            this.add.image(x + 6, y + 22, breakfastTexture('egg_easy')),
            this.add.image(x + 44, y + 22, breakfastTexture('slice_white_plain')),
            this.add.image(x + 6, y + 46, breakfastTexture('baconc_crispy')),
            this.add.image(x + 50, y + 46, breakfastTexture('fries_golden'))
        ].map((image) => image.setOrigin(0).setDepth(d));
        const veil = rect(x + 1, y + 1, TICKET.width - 2, TICKET.height - 2, 'whiteCream', 0.82);
        const stampBox = rect(x, y, 10, 10, 'teal');
        const stampWord = addPixelText(this, x, y, '', 'whiteCream').setDepth(d);
        const stampPay = addPixelText(this, x, y, '', 'whiteCream').setDepth(d);

        const parts = [shadow, border, paper, ...tape, number, where, ...icons, veil, stampBox, stampWord, stampPay];
        const group = this.add.container(0, 0, parts).setDepth(d);

        return { group, x, y, shadow, border, paper, tape, number, where, icons, veil, stampBox, stampWord, stampPay };
    }

    private addTitlePanel(): void {
        const { x, y, width, height } = TITLE;
        new Panel(this, x, y, width, height, { shadow: true }).setDepth(DEPTH.hud);
        addPixelText(this, x + 7, y + 17, 'BREAKFAST RUSH', 'ink').setDepth(DEPTH.hud);
        this.timeBar = new ProgressBar(this, x + 7, y + 28, width - 14, 6, 'teal').setDepth(DEPTH.hud);
        this.payText = addPixelText(this, x + 7, y + 38, '', 'teal').setDepth(DEPTH.hud);
        this.servedText = addPixelText(this, x + 7, y + 48, '', 'ink').setDepth(DEPTH.hud);
        this.levelText = addPixelText(this, x + width - 7 - 32, y + 48, '', 'ink').setDepth(DEPTH.hud);
        this.tipPips = Array.from({ length: BREAKFAST.tipsToLevelUp }, (_unused, i) =>
            this.add.rectangle(x + width - 7 - 32 + i * 10, y + 39, 7, 6, colorNumber('paver')).setOrigin(0).setDepth(DEPTH.hud));
        addWeekday(this, x + 7, y + 7, 'ink').setDepth(DEPTH.hud);
    }

    // The practice order

    private newShift(): BreakfastState {
        return newBreakfast(Date.now() >>> 0, { ...this.saved, day: dayKind(currentSave(this).dayMinutes) });
    }

    private step(): TutorialStep | null {
        return this.tutorial && nextStep(this.state, this.tutorial.learned);
    }

    private updateTutorial(deltaMs: number): void {
        const tutorial = this.tutorial!;
        tutorial.clock += deltaMs / 1000;
        // The kitchen stands still behind a pop-up.
        if (!tutorial.closeCard) {
            this.state = updateTutorial(this.state, deltaMs, tutorial.learned);
            this.handleEvents(this.state.events);
        }
        const step = nextStep(this.state, tutorial.learned);
        if (step.kind === 'over') {
            this.endTutorial();
            return;
        }
        // Drawn first, so a ticket that has just moved is seen sliding before its pop-up can open.
        this.render();
        if (step.kind === 'card' && !tutorial.closeCard && tutorial.clock >= FIRST_LOOK_SEC && this.ticketsSettled()) {
            tutorial.card = step.lesson;
            tutorial.closeCard = step.lesson === 'newYorker' ? this.showNewYorkerCard() : this.showCard(step.lesson);
        }
    }

    private ticketsSettled(): boolean {
        return [...this.slides.values()].every((slide) => slide.age >= SLIDE_SEC);
    }

    // Straight into the real shift, whose tickets slide in one by one. It has its own ticket numbers, whose clock starts on the player's next press.
    private endTutorial(): void {
        this.tutorial?.closeCard?.();
        this.tutorial = null;
        this.noteParts?.panel.destroy();
        this.noteParts?.lines.forEach((line) => line.destroy());
        this.noteParts?.skip.destroy();
        this.noteParts = null;
        this.circles.clear();
        this.pointerId = null;
        this.pendingTap = null;
        this.state = this.newShift();
        this.render();
        floatText(this, 243, 146, 'HERE COMES THE RUSH!', 'whiteCream');
    }

    private addNote(): void {
        const { x, y, width, height } = NOTE;
        const panel = new Panel(this, x, y, width, height, { shadow: true }).setDepth(DEPTH.ticket);
        const lines = [0, 1].map(() => addPixelText(this, x, y, '', 'ink').setDepth(DEPTH.ticket + 0.5));
        const skip = new Button(this, TITLE.x + 78, TITLE.y + 36, 60, 20, 'SKIP', 'secondary', () => this.endTutorial()).setDepth(DEPTH.hud);
        this.noteParts = { panel, lines, skip };
    }

    private drawTutorial(): void {
        this.circles.clear();
        const step = this.step();
        if (!this.tutorial || !this.noteParts || !step) {
            return;
        }
        const { clock } = this.tutorial;
        const { panel, lines } = this.noteParts;
        const waiting = step.kind === 'wait';
        const text = step.kind === 'do' || step.kind === 'wait' ? step.text : step.kind === 'alone' ? ['YOUR TURN! BEAT', 'THE TAXI TAPE'] : [];
        const picture = waiting && text.length === 1;
        const center = NOTE.x + NOTE.width / 2;

        panel.setVisible(text.length > 0);
        lines.forEach((line, i) => {
            const words = text[i] ?? '';
            line.setText(words).setPosition(centeredX(words, center), NOTE.y + (picture ? 11 : 18 + i * 15));
        });
        if (step.kind === 'wait' && picture) {
            const sprite = this.sprite(WANTED[step.lesson].sprite, 0, 0, DEPTH.ticket + 0.5);
            sprite.setPosition(Math.round(center - sprite.width / 2), NOTE.y + 26 + Math.round((22 - sprite.height) / 2));
        }

        // The ticket shows why: a red arrow nudges at the food this step is about, from the side with room for it.
        if ((step.kind === 'do' || waiting) && step.lesson !== 'serve') {
            const icon = this.tickets[0].icons[WANTED[step.lesson].icon];
            const nudge = Math.round(1 + Math.sin(clock * 6));
            const fromLeft = icon.x < this.tickets[0].x + TICKET.width / 2 - 10;
            const x = this.tickets[0].group.x + (fromLeft ? icon.x - 9 - nudge : icon.x + icon.width + 9 + nudge);
            this.circles.fillStyle(colorNumber('ticketFlash'));
            pixelArrow(this.circles, x, Math.round(icon.y + icon.height / 2), fromLeft ? 1 : -1);
        }

        const pulse = Math.round(2 + 1.5 * Math.sin(clock * 6));
        if (step.kind === 'wait') {
            this.circle(this.boxOf(step.watch), pulse);
        }
        if (step.kind !== 'do') {
            return;
        }
        if (this.state.held) {
            // The serving counter is a wide strip with its own dashed outline.
            if (step.to && step.to.kind !== 'pass') {
                this.circle(this.boxOf(step.to), pulse);
            }
            return;
        }
        const from = this.boxOf(step.from);
        this.circle(from, pulse);

        // A hand shows the move: a tap, or a drag from the circle to where the food goes.
        const start = middle(from);
        const end = step.to ? middle(this.boxOf(step.to)) : start;
        const t = Math.max(0, Math.min(1, ((clock % 1.8) - 0.3) / 1));
        const ease = t * t * (3 - 2 * t);
        const press = step.to ? 0 : Math.round(3 * Math.abs(Math.sin(clock * 4)));
        this.sprite('hand', start.x + (end.x - start.x) * ease, start.y + (end.y - start.y) * ease + press, DEPTH.held + 2);
    }

    // What to circle: the thing as it is drawn, where its hit box is much bigger.
    private boxOf(target: Target): Box {
        if (target.kind === 'loaf') {
            return { x: KITCHEN.loafX[target.bread] + 2, y: 80, width: 36, height: 24 };
        }
        if (target.kind === 'slot') {
            return { x: KITCHEN.slotX[target.index], y: 130, width: 26, height: 20 };
        }
        if (target.kind === 'trash') {
            return { x: 338, y: 220, width: 38, height: 40 };
        }
        if (target.kind === 'plate') {
            return dropBox(target);
        }
        return allowed(pressCandidates(this.state), target)[0]?.box ?? dropBox(target);
    }

    // A red ring with a cream edge, so it shows on every surface in the kitchen.
    private circle(box: Box, pad: number): void {
        const { x, y } = middle(box);
        const width = box.width * 1.15 + pad * 2 + 4;
        const height = box.height * 1.25 + pad * 2 + 4;
        this.circles.lineStyle(4, colorNumber('whiteCream')).strokeEllipse(x, y, width, height, 48);
        this.circles.lineStyle(2, colorNumber('ticketFlash')).strokeEllipse(x, y, width, height, 48);
    }

    private spriteSize(name: string): { width: number; height: number } {
        return this.textures.get(breakfastTexture(name as BreakfastSpriteName)).getSourceImage();
    }

    private showCard(lesson: Lesson): () => void {
        const { title, rows } = CARDS[lesson];
        const cell = rows[0].sprites.length === 4 ? 84 : 104;
        // A row is its food at twice its size, then its labels if it has any.
        const rowHeights = rows.map(({ sprites, labels }) =>
            Math.max(...sprites.map((name) => this.spriteSize(name).height)) * 2 + (labels.length ? 18 : 2));
        const width = rows[0].sprites.length * cell + 24;
        const height = 56 + rowHeights.reduce((sum, h) => sum + h, 0);
        const x = (480 - width) / 2;
        const y = Math.min(268 - height, 86 + Math.round((180 - height) / 2));

        const veil = this.add.rectangle(0, 0, 480, 270, colorNumber('ink'), 0.6).setOrigin(0).setDepth(DEPTH.veil);
        const panel = new Panel(this, x, y, width, height, { shadow: true }).setDepth(DEPTH.card);
        const heading = addPixelText(this, centeredX(title, 240, 16), y + 8, title, 'red', 16).setDepth(DEPTH.card);
        const parts: { destroy(): void }[] = [veil, panel, heading];
        const arrows = this.add.graphics().setDepth(DEPTH.card).fillStyle(colorNumber('ticketFlash'));
        parts.push(arrows);

        let top = y + 29;
        rows.forEach(({ sprites, labels }, row) => {
            const rowTop = top;
            top += rowHeights[row];
            const foodHeight = rowHeights[row] - (labels.length ? 18 : 2);
            sprites.forEach((name, i) => {
                const centerX = x + 12 + cell * (i + 0.5);
                const size = this.spriteSize(name);
                parts.push(this.add.image(centerX - size.width, rowTop + Math.round(foodHeight / 2) - size.height, breakfastTexture(name as BreakfastSpriteName))
                    .setOrigin(0).setScale(2).setDepth(DEPTH.card));
                if (labels[i]) {
                    parts.push(addPixelText(this, centeredX(labels[i], centerX), rowTop + foodHeight + 4, labels[i], 'ink').setDepth(DEPTH.card));
                }
                // An arrow to the next stage, midway between the two.
                if (i > 0) {
                    pixelArrow(arrows, x + 12 + cell * i, rowTop + Math.round(foodHeight / 2));
                }
            });
        });
        parts.push(new Button(this, 240 - 32, y + height - 25, 64, 20, '[A] OK', 'primary', () => this.dismissCard()).setDepth(DEPTH.card));

        return () => parts.forEach((part) => part.destroy());
    }

    private showNewYorkerCard(): () => void {
        const width = 336;
        const height = 148;
        const x = (480 - width) / 2;
        const y = 104;
        const text = (words: string, top: number) => addPixelText(this, centeredX(words, 240), y + top, words, 'ink').setDepth(DEPTH.card);

        const veil = this.add.rectangle(0, 0, 480, 270, colorNumber('ink'), 0.6).setOrigin(0).setDepth(DEPTH.veil);
        const panel = new Panel(this, x, y, width, height, { shadow: true }).setDepth(DEPTH.card);
        const art = this.add.graphics().setDepth(DEPTH.card);
        const parts: { destroy(): void }[] = [
            veil, panel, art,
            addPixelText(this, centeredX('NEW YORKERS', 240, 16), y + 10, 'NEW YORKERS', 'red', 16).setDepth(DEPTH.card),
            text('NEW YORKERS ARE IMPATIENT', 34),
            text('(BUT TIP WELL).', 46),
            text('FINISH THEIR ORDER BEFORE THE', 88),
            text('TIME RUNS OUT OR THEY WILL WALK OUT.', 100),
            new Button(this, 240 - 32, y + height - 27, 64, 20, '[A] OK', 'primary', () => this.dismissCard()).setDepth(DEPTH.card)
        ];

        // The taxi tape running out, left to right, as it is drawn on a ticket.
        [10, 5, 0].forEach((marks, i) => {
            const left = 240 + (i - 1) * 106 - TAPE_CELLS * 2;
            art.fillStyle(colorNumber('ink')).fillRect(left - 1, y + 66, TAPE_CELLS * 4 + 2, 10);
            for (let k = 0; k < TAPE_CELLS; k++) {
                art.fillStyle(colorNumber(k % 2 === 1 && (k - 1) / 2 < marks ? 'ink' : 'taxiYellow')).fillRect(left + k * 4, y + 67, 4, 8);
            }
            if (i > 0) {
                art.fillStyle(colorNumber('ticketFlash'));
                pixelArrow(art, 240 + (i - 1.5) * 106, y + 71);
            }
        });

        return () => parts.forEach((part) => part.destroy());
    }

    private dismissCard(): void {
        const tutorial = this.tutorial;
        if (tutorial?.card) {
            tutorial.closeCard?.();
            tutorial.closeCard = null;
            tutorial.learned.add(tutorial.card);
            tutorial.card = null;
            this.render();
        }
    }

    // Ending

    private showEndBox(): void {
        this.ended = true;
        this.outlines.clear();
        const state = this.state;
        bankPay(this, state.payCents);
        const width = 232;
        const height = 128;
        const x = (480 - width) / 2;
        const y = (270 - height) / 2;
        const right = x + width - 14;

        this.add.rectangle(0, 0, 480, 270, colorNumber('ink'), 0.6).setOrigin(0).setDepth(DEPTH.end);
        new Panel(this, x, y, width, height, { shadow: true }).setDepth(DEPTH.end);
        addPixelText(this, centeredX('TIME UP!', 240, 16), y + 10, 'TIME UP!', 'red', 16).setDepth(DEPTH.end);

        const rows: [string, string, ColorName][] = [
            ['PLATES SERVED', String(state.served), 'ink'],
            ['UNPAID PLATES', String(state.unpaid), 'red'],
            ['SHIFT PAY', formatDollars(shiftPay(state)), 'teal'],
            ['LEVEL', String(state.level), 'ink']
        ];
        rows.forEach(([label, value, color], i) => {
            addPixelText(this, x + 14, y + 36 + i * 14, label, color).setDepth(DEPTH.end);
            addPixelText(this, right - value.length * 8, y + 36 + i * 14, value, color).setDepth(DEPTH.end);
        });

        // Late in the evening there is no time for another shift.
        this.canPlayAgain = fitsBeforeBed(currentSave(this).dayMinutes + shiftGameMinutes(this.scene.key), shiftGameMinutes(this.scene.key));
        if (!this.canPlayAgain) {
            new Button(this, 240 - 40, y + height - 36, 80, 24, '[A] DONE', 'primary', () => this.finish()).setDepth(DEPTH.end);
            return;
        }
        new Button(this, x + 14, y + height - 36, 128, 24, '[A] PLAY AGAIN', 'primary', () => this.playAgain()).setDepth(DEPTH.end);
        new Button(this, x + width - 14 - 72, y + height - 36, 72, 24, '[B] DONE', 'secondary', () => this.finish()).setDepth(DEPTH.end);
    }

    // Another round is another shift, so the clock moves on first.
    private playAgain(): void {
        startSession(this, applyResult(currentSave(this), this.result()));
        endShift(this);
        startShift(this, this.scene.key);
        this.scene.restart({ stopId: this.stopId, skipTutorial: true, goodEarlier: this.goodEarlier || this.result().passed, level: this.state.level, progress: this.state.tipsInARow });
    }

    private quit(): void {
        // The practice order pays nothing.
        if (!this.ended && !this.tutorial) {
            bankPay(this, this.state.payCents);
        }
        this.finish();
    }

    private finish(): void {
        const result = this.result();
        this.ended = true;
        this.scene.start('Overworld', { result });
    }

    // Plates served as the score, the level, and whether a shift played to the end was a good one (passed). The
    // practice order changes none of them.
    private result(): MinigameResult {
        return {
            stopId: this.stopId, passed: this.ended && this.state.tipped >= BREAKFAST.tipsForGoodShift, finished: this.ended,
            goodEarlier: this.goodEarlier, score: this.tutorial ? 0 : this.state.served,
            breakfastLevel: this.tutorial ? this.saved.level : this.state.level,
            breakfastTips: this.tutorial ? this.saved.tipsInARow : this.state.tipsInARow
        };
    }
}

// Every bread's slice is the same width; its peek is centered in a toaster slot.
const SLICE_WIDTH = 22;
const SMOKE_SPRITES = { white: 'toasted', grey: 'warn', black: 'burnt' } as const;

function meatSprite(meat: Meat, crop: boolean): string {
    return meat.kind === 'bacon' ? `${crop ? 'baconc' : 'bacon'}_${meat.stage}` : `sausage_${meat.stage}`;
}

function heldSprite(state: BreakfastState, held: Exclude<Held, { cat: 'plate' }>): string {
    switch (held.cat) {
        case 'egg':
            return `egg_${eggStage(state.time - held.born)}`;
        case 'meat':
            return meatSprite({ kind: held.kind, stage: meatStage(held.kind, state.time - held.born) }, false);
        case 'fries':
            return `fries_${friesStage(state.time - held.born)}`;
        case 'potato':
            return 'potato_hand';
        case 'bread':
            return `slice_${held.bread}_${held.level}`;
    }
}

// Outlines are drawn a little outside the drop area, as in the prototype.
function outlineBox(target: Target): Box {
    switch (target.kind) {
        case 'slot':
            return { x: KITCHEN.slotX[target.index] - 4, y: 136, width: 34, height: 14 };
        case 'basket':
            return { x: KITCHEN.basketX[target.index] - 2, y: 130, width: 48, height: 62 };
        case 'plate':
            return { x: KITCHEN.plateX[target.index] - 2, y: 202, width: 100, height: 28 };
        case 'trash':
            return { x: 333, y: 206, width: 46, height: 62 };
        default:
            return dropBox(target);
    }
}

// A dashed gold outline: 4 pixels on, 3 off, 2 pixels thick.
function dashedBox(graphics: GameObjects.Graphics, box: Box): void {
    graphics.fillStyle(colorNumber('gold'), 1);
    const dash = (x: number, y: number, w: number, h: number) => graphics.fillRect(x, y, w, h);
    for (let x = box.x; x < box.x + box.width; x += 7) {
        const w = Math.min(4, box.x + box.width - x);
        dash(x, box.y, w, 2);
        dash(x, box.y + box.height - 2, w, 2);
    }
    for (let y = box.y; y < box.y + box.height; y += 7) {
        const h = Math.min(4, box.y + box.height - y);
        dash(box.x, y, 2, h);
        dash(box.x + box.width - 2, y, 2, h);
    }
}

function middle(box: Box): { x: number; y: number } {
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// An arrow in the graphics' fill color, 15x9 game pixels, centered on (x, y). It points right (1) or left (-1).
function pixelArrow(graphics: GameObjects.Graphics, x: number, y: number, direction: 1 | -1 = 1): void {
    graphics.fillRect(direction === 1 ? x - 7 : x - 2, y - 1, 10, 3);
    for (let i = 0; i < 5; i++) {
        graphics.fillRect(direction === 1 ? x + 3 + i : x - 3 - i, y - 4 + i, 1, 9 - i * 2);
    }
}

// How far a sliding ticket still is from its place: fast at first, then settling.
function slideOffset({ x, y, age }: Slide): { x: number; y: number } {
    const left = (1 - Math.max(0, Math.min(1, age / SLIDE_SEC))) ** 3;
    return { x: x * left, y: y * left };
}
