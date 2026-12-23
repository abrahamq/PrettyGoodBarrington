// Breakfast Rush, the GB Eats minigame (docs/mocks/GBEats.dc.html). The rules live in src/logic/breakfast.ts and
// the hit testing in src/logic/breakfastTargets.ts; this scene draws the kitchen, tickets and HUD, and turns
// pointer presses and drags into rule actions.
// Touch and mouse: press on food or a source and drag it where it goes, or tap it once and tap where it goes.
// Tap the carton, bacon pack or sausage tray to start cooking; tap a toaster lever to pop a slice up or push it
// down; drag a finished plate into the serve pass along the bottom. It goes to the ticket it matches best, which
// lights up gold while the plate is held.
// Keyboard: Escape, Backspace, X, or B quits. On the end box, Space, Enter, Z, or A plays again.
// A HOW TO PLAY box covers the kitchen when the player walks in; any tap, or Space, Enter, Z, or A, closes it.
// The shift clock starts on the first press after that. PLAY AGAIN skips the box.
// The shift's pay joins the player's money when the end box opens, or at a quit before that.
import { Scene, type GameObjects, type Input } from 'phaser';
import { breakfastTexture, TEXTURES } from '../../art/textures.ts';
import type { BreakfastSpriteName } from '../../art/breakfast.ts';
import { playKitchenSound } from '../../audio/kitchenSounds.ts';
import { BREAKFAST, BREAKFAST_HOW_TO, HOW_TO_BOX, KITCHEN } from '../../data/breakfast.ts';
import type { StopId } from '../../data/stops.ts';
import {
    drop, dropTargets, eggStage, flashOn, friesStage, meatStage, matchTicket, newBreakfast, newYorkerChanceFor, pickUp, shiftPay, sizzleFrame, smokeFor, start, tap, taxiMarks, timeLeft, update,
    type BreakfastEvent, type BreakfastState, type Held, type Meat, type Plate, type PlateResult, type Target, type Ticket
} from '../../logic/breakfast.ts';
import { dropBox, dropCandidates, pickTarget, pressCandidates, type Box } from '../../logic/breakfastTargets.ts';
import { weekdayName } from '../../logic/clock.ts';
import { formatDollars } from '../../logic/money.ts';
import { colorNumber, type ColorName } from '../../palette.ts';
import { bankPay, currentSave } from '../../state/session.ts';
import type { MinigameResult } from '../../state/progress.ts';
import { Button } from '../../ui/Button.ts';
import { addGameClock } from '../../ui/GameClock.ts';
import { Panel } from '../../ui/Panel.ts';
import { floatText } from '../../ui/Popup.ts';
import { ProgressBar } from '../../ui/ProgressBar.ts';
import { addPixelText, centeredX } from '../../ui/text.ts';

interface BreakfastData {
    stopId?: StopId;
    skipHowTo?: boolean;
}

const MAX_FRAME_MS = 100;
// A press that moves farther than this (in game pixels; 8 screen pixels) is a drag, not a tap.
const DRAG_DISTANCE = 4;
// On touch, the held item floats this far above the finger, so the finger doesn't hide it.
const TOUCH_LIFT = 12;
const ACT_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyA'];
const QUIT_KEYS = ['Escape', 'Backspace', 'KeyX', 'KeyB'];
const DEPTH = { food: 1, basket: 2, smoke: 3, plate: 4, plateFood: 5, ticket: 10, hud: 12, outline: 14, held: 16, end: 30 };

const TITLE = { x: 8, y: 7, width: 145, height: 70 };
const TICKET = { x: 165, y: 11, width: 94, height: 64, gap: 6, drop: [0, 2, 1] };
const TAPE_CELLS = 20;
const START_WIDTH = 104;
const STAMPS: Record<PlateResult, { word: string; color: ColorName }> = {
    perfect: { word: 'PERFECT!', color: 'teal' },
    small: { word: 'TIP', color: 'stageFrame' },
    noTip: { word: 'NO TIP', color: 'ticketBrown' },
    noPay: { word: 'NO PAY', color: 'red' }
};

interface TicketView {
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
    private sprites: GameObjects.Image[] = [];
    private spriteCount = 0;
    private tickets: TicketView[] = [];
    private glows!: GameObjects.Graphics;
    private outlines!: GameObjects.Graphics;
    private frame!: GameObjects.Graphics;
    private payText!: GameObjects.Text;
    private servedText!: GameObjects.Text;
    private timeBar!: ProgressBar;
    private closeHowTo: (() => void) | null = null;

    // The pointer being followed, and what its press did.
    private pointerId: number | null = null;
    private pointer = { x: 0, y: 0, touch: false };
    private pressAt = { x: 0, y: 0 };
    private moved = false;
    private pickedThisPress = false;
    private pendingTap: Target | null = null;

    constructor() {
        super('BreakfastRush');
    }

    create(data: BreakfastData): void {
        this.stopId = data?.stopId ?? 'gbeats';
        this.state = newBreakfast(Date.now() >>> 0, newYorkerChanceFor(weekdayName(currentSave(this).dayMinutes)));
        this.ended = false;
        this.sprites = [];
        this.tickets = [];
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

        this.setUpInput();
        this.render();
        this.closeHowTo = data?.skipHowTo ? null : this.showHowTo();
    }

    update(_time: number, deltaMs: number): void {
        if (this.ended) {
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
        } else if (this.closeHowTo && ACT_KEYS.includes(event.code)) {
            this.dismissHowTo();
        } else if (this.ended && ACT_KEYS.includes(event.code)) {
            this.playAgain();
        }
    };

    // Only one finger at a time; a press on a button (QUIT) is the button's.
    private readonly handlePointerDown = (pointer: Input.Pointer, tappedObjects: GameObjects.GameObject[]): void => {
        if (this.ended || tappedObjects.length > 0 || this.pointerId !== null) {
            return;
        }
        if (this.closeHowTo) {
            this.dismissHowTo();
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
        const target = pickTarget(pressCandidates(this.state), pointer.x, pointer.y);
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
            this.apply(drop(this.state, pickTarget(dropCandidates(this.state), pointer.x, pointer.y)));
        } else if (this.pendingTap && !this.moved) {
            this.apply(tap(this.state, this.pendingTap));
        }
        this.pendingTap = null;
    };

    private trackPointer(pointer: Input.Pointer): void {
        this.pointer = { x: pointer.x, y: pointer.y, touch: pointer.wasTouch };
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
                    floatText(this, KITCHEN.plateX[event.plate] + 48, 190, event.cents > 0 ? `+${formatDollars(event.cents)}` : 'NO PAY', color);
                    break;
                }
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
        this.tickets.forEach((view, i) => this.renderTicket(view, state.tickets[i], i));

        this.payText.setText(`PAY ${formatDollars(shiftPay(state))}`);
        this.servedText.setText(`SERVED ${state.served}`);
        this.timeBar.setFraction(timeLeft(state) / BREAKFAST.roundSec);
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
        for (const target of dropTargets(this.state)) {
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

    private renderTicket(view: TicketView, ticket: Ticket, index: number): void {
        const state = this.state;
        const stamp = state.stamps[index];
        const flashing = flashOn(ticket, state.time);
        const marks = taxiMarks(ticket, state.time);

        view.border.setFillStyle(colorNumber(flashing ? 'ticketFlash' : 'ink'));
        view.tape.forEach((cell, k) => {
            cell.setVisible(ticket.newYorker);
            cell.setFillStyle(colorNumber(k % 2 === 1 && (k - 1) / 2 < marks ? 'ink' : 'taxiYellow'));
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
            const pay = stamp.cents > 0 ? `+${formatDollars(stamp.cents)}` : '';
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

        return { x, y, shadow, border, paper, tape, number, where, icons, veil, stampBox, stampWord, stampPay };
    }

    private addTitlePanel(): void {
        const { x, y, width, height } = TITLE;
        new Panel(this, x, y, width, height, { shadow: true }).setDepth(DEPTH.hud);
        addPixelText(this, x + 7, y + 19, 'BREAKFAST RUSH', 'ink').setDepth(DEPTH.hud);
        this.timeBar = new ProgressBar(this, x + 7, y + 31, width - 14, 6, 'teal').setDepth(DEPTH.hud);
        this.payText = addPixelText(this, x + 7, y + 42, '', 'teal').setDepth(DEPTH.hud);
        this.servedText = addPixelText(this, x + 7, y + 54, '', 'ink').setDepth(DEPTH.hud);
        addGameClock(this, x + 7, y + 7, 'ink').setDepth(DEPTH.hud);
    }

    private showHowTo(): () => void {
        const { width, height, margin, lineHeight } = HOW_TO_BOX;
        const x = (480 - width) / 2;
        const y = Math.round((270 - height) / 2);

        const veil = this.add.rectangle(0, 0, 480, 270, colorNumber('ink'), 0.6).setOrigin(0).setDepth(DEPTH.end);
        const panel = new Panel(this, x, y, width, height, { shadow: true }).setDepth(DEPTH.end);
        const texts = [
            addPixelText(this, centeredX('HOW TO PLAY', 240, 16), y + 12, 'HOW TO PLAY', 'red', 16),
            ...BREAKFAST_HOW_TO.map((line, i) => addPixelText(this, x + margin, y + 40 + i * lineHeight, line, 'ink'))
        ];
        texts.forEach((text) => text.setDepth(DEPTH.end));
        const startButton = new Button(
            this, 240 - START_WIDTH / 2, y + height - 36, START_WIDTH, 24, '[A] START', 'primary', () => this.dismissHowTo()
        ).setDepth(DEPTH.end);

        return () => {
            veil.destroy();
            panel.destroy();
            texts.forEach((text) => text.destroy());
            startButton.destroy();
        };
    }

    private dismissHowTo(): void {
        this.closeHowTo?.();
        this.closeHowTo = null;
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
            ['SHIFT PAY', formatDollars(shiftPay(state)), 'teal']
        ];
        rows.forEach(([label, value, color], i) => {
            addPixelText(this, x + 14, y + 36 + i * 14, label, color).setDepth(DEPTH.end);
            addPixelText(this, right - value.length * 8, y + 36 + i * 14, value, color).setDepth(DEPTH.end);
        });

        new Button(this, x + 14, y + height - 36, 128, 24, '[A] PLAY AGAIN', 'primary', () => this.playAgain()).setDepth(DEPTH.end);
        new Button(this, x + width - 14 - 72, y + height - 36, 72, 24, '[B] DONE', 'secondary', () => this.finish()).setDepth(DEPTH.end);
    }

    private playAgain(): void {
        this.scene.restart({ stopId: this.stopId, skipHowTo: true });
    }

    private quit(): void {
        if (!this.ended) {
            bankPay(this, this.state.payCents);
        }
        this.finish();
    }

    // Hands back plates served as the score.
    private finish(): void {
        this.ended = true;
        const result: MinigameResult = { stopId: this.stopId, passed: false, score: this.state.served };
        this.scene.start('Overworld', { result });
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

