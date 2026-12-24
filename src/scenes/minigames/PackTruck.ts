// Pack the Truck, the junk guy's side game: he is clearing out a house. The rules live in src/logic/packTruck.ts; this
// scene passes on drags and taps, moves the junk around, and hands back the result.
// Load: drag a piece into the truck. Turn: tap a piece on the sidewalk, or press R or Space while dragging it (on a
// phone, tap with a second finger). Leave: tap GO once everything is in.
// Quit: tap [B] QUIT, or press Escape, Backspace, X, or B. Quitting pays nothing and keeps the level.
import { Math as PhaserMath, Scene, type GameObjects, type Input } from 'phaser';
import { JUNK_GUY_KEY } from '../../art/people.ts';
import { PACK_STREET_KEY, junkKey, packTruckKey } from '../../art/packTruck.ts';
import { packTruckPay } from '../../data/extrasPay.ts';
import { PACK, PACK_STREET } from '../../data/packTruck.ts';
import {
    canLift, driveOff, isAllAboard, landingRow, leftBehind, levelAfterPacking, liftPiece, newPackTruck, packLevel, packScore, putDown,
    sizeOf, squaresOf, sticksOut, timeLeftMs, turnPiece, updatePackTruck, type PackTruckState
} from '../../logic/packTruck.ts';
import { CENTER_X, GAME_HEIGHT, GAME_WIDTH } from '../../layout.ts';
import { formatDollars } from '../../logic/money.ts';
import { shortDollars } from '../../logic/rent.ts';
import { colorHex, colorNumber } from '../../palette.ts';
import type { SideGameResult } from '../../state/progress.ts';
import { bankPay, currentSave } from '../../state/session.ts';
import { Button } from '../../ui/Button.ts';
import { Panel } from '../../ui/Panel.ts';
import { addPixelText, centeredX, type PixelSize } from '../../ui/text.ts';
import { addWeekday } from '../../ui/WeekdayLabel.ts';

const MAX_FRAME_MS = 50;
// The truck shakes, drives off, and then the words stay up for a moment.
const SHAKE_MS = 800;
const DRIVE_MS = 1900;
const END_DELAY_MS = 1800;
const LOW_TIME_MS = 12_000;
// A press that moves less than this is a tap.
const DRAG_PX = 5;
// On a phone, the piece is held above the finger.
const TOUCH_LIFT = 22;
const GRAVITY = 500;
const ROAD_Y = 252;
const QUIT_KEYS = ['Escape', 'Backspace', 'KeyX', 'KeyB'];
const TURN_KEYS = ['KeyR', 'Space'];

const DEPTH = { street: 0, man: 1, truck: 2, loaded: 3, rail: 4, waiting: 5, falling: 6, ghost: 7, held: 8, hud: 10, results: 30 };

const TIME = { x: 8, y: 8, width: 150, height: 16 };
const PRIZE = { x: 164, y: 8, width: 40, height: 16 };
const LEVEL = { x: 284, y: 8, width: 80, height: 20 };
const DAY = { x: 372, y: 8, width: 100, height: 20 };
const QUIT = { x: GAME_WIDTH - 8 - 72, y: 34, width: 72, height: 24 };
const GO = { x: 408, y: 176, width: 52, height: 22 };
const MORE = { x: 16, y: 96, width: 54, height: 18 };
const HINT = { x: 120, y: 248 };

// A piece's picture. x and y are the middle of it.
interface Picture {
    image: GameObjects.Image;
    x: number;
    y: number;
    vx: number;
    vy: number;
    falling: boolean;
    // Counts down after the player tugs at a piece that is stuck under another.
    stuckMs: number;
}

interface Drag {
    index: number;
    pointerId: number;
    // From the pointer to the middle of the piece.
    dx: number;
    dy: number;
    startX: number;
    startY: number;
    moved: boolean;
    lift: number;
}

export class PackTruck extends Scene {
    private state!: PackTruckState;
    private pictures: Picture[] = [];
    private drag: Drag | null = null;
    private phase: 'packing' | 'shaking' | 'driving' | 'over' = 'packing';
    private phaseMs = 0;
    private quitting = false;
    private hasLoaded = false;
    private hasTurned = false;
    private truck!: GameObjects.Image;
    private lines!: GameObjects.Graphics;
    private ghost!: GameObjects.Graphics;
    private timeArt!: GameObjects.Graphics;
    private prizeText!: GameObjects.Text;
    private more!: { panel: Panel; text: GameObjects.Text };
    private go!: Button;
    private hint!: GameObjects.Text;

    constructor() {
        super('PackTruck');
    }

    create(): void {
        this.state = newPackTruck(currentSave(this).packLevel, Date.now() | 0);
        this.drag = null;
        this.phase = 'packing';
        this.phaseMs = 0;
        this.quitting = false;
        this.hasLoaded = false;
        this.hasTurned = false;

        this.add.image(0, 0, PACK_STREET_KEY).setOrigin(0).setDepth(DEPTH.street);
        this.add.image(16, PACK_STREET.walkY + 2, JUNK_GUY_KEY).setOrigin(0.5, 1).setScale(2).setDepth(DEPTH.man);
        this.truck = this.add.image(PACK_STREET.truckX, PACK_STREET.truckY, packTruckKey(this.state.level)).setOrigin(0).setDepth(DEPTH.truck);
        this.lines = this.add.graphics().setDepth(DEPTH.rail);
        this.ghost = this.add.graphics().setDepth(DEPTH.ghost);
        this.pictures = this.state.pieces.map(({ kind }) => ({
            image: this.add.image(0, 0, junkKey(kind)), x: -60, y: 180, vx: 0, vy: 0, falling: false, stuckMs: 0
        }));

        this.addHud();
        this.setUpInput();
        this.render();
    }

    update(_time: number, deltaMs: number): void {
        const frameMs = Math.min(deltaMs, MAX_FRAME_MS);
        this.phaseMs += frameMs;

        if (this.phase === 'packing') {
            this.state = updatePackTruck(this.state, frameMs);
            if (this.state.status !== 'packing') {
                this.leave();
            }
        } else if (this.phase === 'shaking' && this.phaseMs >= SHAKE_MS) {
            this.startDriving();
        } else if (this.phase === 'driving' && this.phaseMs >= DRIVE_MS) {
            this.end();
        }
        this.movePictures(frameMs / 1000);
        this.render();
    }

    // Input

    private setUpInput(): void {
        this.input.keyboard?.on('keydown', this.handleKey);
        this.input.on('pointerdown', this.handlePointerDown);
        this.input.on('pointermove', this.handlePointerMove);
        this.input.on('pointerup', this.handlePointerUp);
        this.input.on('pointerupoutside', this.handlePointerUp);
        this.events.once('shutdown', () => {
            this.input.keyboard?.off('keydown', this.handleKey);
            this.input.off('pointerdown', this.handlePointerDown);
            this.input.off('pointermove', this.handlePointerMove);
            this.input.off('pointerup', this.handlePointerUp);
            this.input.off('pointerupoutside', this.handlePointerUp);
        });
    }

    private readonly handlePointerDown = (pointer: Input.Pointer, tappedObjects: GameObjects.GameObject[]): void => {
        if (this.phase !== 'packing' || tappedObjects.length > 0) {
            return;
        }
        if (this.drag) {
            // A second finger, or another mouse button.
            this.turnHeld();
            return;
        }

        const index = this.pieceAt(pointer.x, pointer.y);
        if (index < 0) {
            return;
        }

        const picture = this.pictures[index];
        if (!canLift(this.state, index)) {
            picture.stuckMs = 300;
            return;
        }
        this.drag = {
            index, pointerId: pointer.id, dx: picture.x - pointer.x, dy: picture.y - pointer.y,
            startX: pointer.x, startY: pointer.y, moved: false, lift: pointer.wasTouch ? TOUCH_LIFT : 0
        };
    };

    private readonly handlePointerMove = (pointer: Input.Pointer): void => {
        const { drag } = this;
        if (!drag || pointer.id !== drag.pointerId || this.phase !== 'packing') {
            return;
        }
        // The button was let go somewhere the game could not see.
        if (!pointer.isDown) {
            this.letGo();
            return;
        }
        if (!drag.moved) {
            if (Math.hypot(pointer.x - drag.startX, pointer.y - drag.startY) < DRAG_PX) {
                return;
            }
            drag.moved = true;
            this.state = liftPiece(this.state, drag.index);
        }

        const picture = this.pictures[drag.index];
        picture.x = pointer.x + drag.dx;
        picture.y = pointer.y + drag.dy - drag.lift;
    };

    private readonly handlePointerUp = (pointer: Input.Pointer): void => {
        if (this.drag && pointer.id === this.drag.pointerId) {
            this.letGo();
        }
    };

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (event.repeat) {
            return;
        }
        if (TURN_KEYS.includes(event.code)) {
            this.turnHeld();
        } else if (QUIT_KEYS.includes(event.code)) {
            this.quit();
        }
    };

    private turnHeld(): void {
        if (this.drag?.moved) {
            this.state = turnPiece(this.state, this.drag.index);
            this.hasTurned = true;
            // The piece turns around the pointer from here on.
            this.drag.dx = 0;
            this.drag.dy = 0;
        }
    }

    private letGo(): void {
        const { drag } = this;
        this.drag = null;
        if (!drag || this.phase !== 'packing') {
            return;
        }

        if (!drag.moved) {
            const turned = turnPiece(this.state, drag.index);
            this.hasTurned ||= turned !== this.state;
            this.state = turned;
            return;
        }

        this.state = putDown(this.state, this.columnUnder(drag.index));
        this.hasLoaded ||= this.state.pieces[drag.index].place.at === 'truck';
    }

    // The nearest piece the pointer is on: its squares in the truck, or anywhere around it on the sidewalk.
    private pieceAt(x: number, y: number): number {
        return this.state.pieces.findIndex(({ kind, turn, place }, i) => {
            const picture = this.pictures[i];
            const { width, height } = this.pixelSize(i);
            const left = picture.x - width / 2;
            const top = picture.y - height / 2;

            if (place.at === 'sidewalk') {
                return x >= left - 7 && x < left + width + 7 && y >= top - 7 && y < top + height + 7;
            }
            const row = Math.floor((y - top) / PACK.cell);
            const col = Math.floor((x - left) / PACK.cell);
            return place.at === 'truck' && squaresOf(kind, turn).some(([r, c]) => r === row && c === col);
        });
    }

    // The column a dragged piece would drop into, or null when it is not over the truck.
    private columnUnder(index: number): number | null {
        const { x } = this.pictures[index];
        const { kind, turn } = this.state.pieces[index];
        const { cols } = packLevel(this.state);
        if (x < this.bedLeft() - PACK.cell || x > PACK_STREET.bedRight + PACK.cell) {
            return null;
        }

        const col = Math.round((x - this.pixelSize(index).width / 2 - this.bedLeft()) / PACK.cell);
        return Math.max(0, Math.min(cols - sizeOf(kind, turn).cols, col));
    }

    private quit(): void {
        if (this.phase === 'packing' && !this.quitting) {
            this.quitting = true;
            this.finish({ sideGameId: 'packTruck', passed: false, score: 0, payCents: 0 });
        }
    }

    // Drawing

    private bedLeft(): number {
        return PACK_STREET.bedRight - packLevel(this.state).cols * PACK.cell;
    }

    private railY(): number {
        return PACK_STREET.floorY - packLevel(this.state).rows * PACK.cell;
    }

    private pixelSize(index: number): { width: number; height: number } {
        const { kind, turn } = this.state.pieces[index];
        const { cols, rows } = sizeOf(kind, turn);

        return { width: cols * PACK.cell, height: rows * PACK.cell };
    }

    // How far the truck has driven.
    private driven(): number {
        return this.phase === 'driving' ? Math.round((this.phaseMs / 1000) ** 2 * 190) : this.phase === 'over' ? GAME_WIDTH : 0;
    }

    private movePictures(seconds: number): void {
        const pull = 1 - Math.exp(-seconds * 18);

        this.state.pieces.forEach(({ place }, i) => {
            const picture = this.pictures[i];
            const { width, height } = this.pixelSize(i);
            picture.stuckMs = Math.max(0, picture.stuckMs - seconds * 1000);

            if (picture.falling) {
                picture.vy += GRAVITY * seconds;
                picture.x += picture.vx * seconds;
                picture.y += picture.vy * seconds;
                if (picture.y > ROAD_Y - height / 2) {
                    picture.y = ROAD_Y - height / 2;
                    picture.vx *= 0.8;
                    picture.vy *= -0.25;
                }
                return;
            }
            if (place.at === 'hand') {
                return;
            }

            const [x, y] = place.at === 'truck'
                ? [this.bedLeft() + place.col * PACK.cell + width / 2, this.railY() + place.row * PACK.cell + height / 2]
                : [place.at === 'sidewalk' ? PACK_STREET.slotX[place.slot] : -60, PACK_STREET.walkY - height / 2];
            picture.x = Math.abs(x - picture.x) < 0.6 ? x : PhaserMath.Linear(picture.x, x, pull);
            picture.y = Math.abs(y - picture.y) < 0.6 ? y : PhaserMath.Linear(picture.y, y, pull);
        });
    }

    private render(): void {
        const driven = this.driven();
        const shake = this.phase === 'shaking' ? Math.round(Math.sin(this.phaseMs / 20)) : 0;

        this.truck.setPosition(PACK_STREET.truckX + driven, PACK_STREET.truckY + shake);
        this.state.pieces.forEach((piece, i) => {
            const picture = this.pictures[i];
            const inTruck = piece.place.at === 'truck' && !picture.falling;
            const tug = picture.stuckMs > 0 ? Math.round(Math.sin(picture.stuckMs / 16) * 2) : 0;
            const depth = picture.falling ? DEPTH.falling : inTruck ? DEPTH.loaded : piece.place.at === 'hand' ? DEPTH.held : DEPTH.waiting;

            picture.image.setAngle(piece.turn * 90).setDepth(depth)
                .setPosition(Math.round(picture.x) + tug + (inTruck ? driven : 0), Math.round(picture.y) + (inTruck ? shake * (sticksOut(piece) ? 2 : 1) : 0));
        });
        this.drawRail();
        this.drawGhost();
        this.renderHud();
    }

    // The red line. It flashes while something sticks out above it.
    private drawRail(): void {
        this.lines.clear();
        if (this.phase !== 'packing') {
            return;
        }

        const flash = this.state.pieces.some(sticksOut) && Math.floor(this.phaseMs / 250) % 2 === 1;
        this.lines.fillStyle(colorNumber(flash ? 'whiteCream' : 'spillRed'));
        for (let x = this.bedLeft(); x < PACK_STREET.bedRight; x += 8) {
            this.lines.fillRect(x, this.railY() - 1, Math.min(5, PACK_STREET.bedRight - x), 2);
        }
    }

    // Where the piece in the hand would land. Squares above the line are red.
    private drawGhost(): void {
        this.ghost.clear();
        if (!this.drag?.moved || this.phase !== 'packing') {
            return;
        }

        const { index } = this.drag;
        const col = this.columnUnder(index);
        const row = col === null ? null : landingRow(this.state, index, col);
        if (col === null || row === null) {
            return;
        }

        const { kind, turn } = this.state.pieces[index];
        for (const [r, c] of squaresOf(kind, turn)) {
            this.ghost.fillStyle(colorNumber(row + r < 0 ? 'spillRed' : 'whiteCream'), 0.55)
                .fillRect(this.bedLeft() + (col + c) * PACK.cell + 1, this.railY() + (row + r) * PACK.cell + 1, PACK.cell - 2, PACK.cell - 2);
        }
    }

    private addHud(): void {
        new Panel(this, LEVEL.x, LEVEL.y, LEVEL.width, LEVEL.height, { shadow: true }).setDepth(DEPTH.hud);
        addPixelText(this, LEVEL.x + 12, LEVEL.y + 6, `LEVEL ${this.state.level}`, 'ink').setDepth(DEPTH.hud);
        new Panel(this, DAY.x, DAY.y, DAY.width, DAY.height, { shadow: true }).setDepth(DEPTH.hud);
        addWeekday(this, DAY.x + 10, DAY.y + 6, 'ink').setDepth(DEPTH.hud);
        new Panel(this, TIME.x, TIME.y, TIME.width, TIME.height, { shadow: true }).setDepth(DEPTH.hud);
        this.timeArt = this.add.graphics().setDepth(DEPTH.hud);
        new Panel(this, PRIZE.x, PRIZE.y, PRIZE.width, PRIZE.height, { shadow: true }).setDepth(DEPTH.hud);
        this.prizeText = addPixelText(this, 0, PRIZE.y + 4, '', 'teal').setDepth(DEPTH.hud);
        this.more = {
            panel: new Panel(this, MORE.x, MORE.y, MORE.width, MORE.height, { shadow: true }).setDepth(DEPTH.man),
            text: addPixelText(this, 0, MORE.y + 5, '', 'ink').setDepth(DEPTH.man)
        };
        this.go = new Button(this, GO.x, GO.y, GO.width, GO.height, 'GO!', 'primary', () => this.leaveNow()).setDepth(DEPTH.hud);
        this.go.setVisible(false);
        this.hint = addPixelText(this, 0, HINT.y, '', 'whiteCream').setDepth(DEPTH.hud);
        new Button(this, QUIT.x, QUIT.y, QUIT.width, QUIT.height, '[B] QUIT', 'secondary', () => this.quit()).setDepth(DEPTH.hud);
    }

    private renderHud(): void {
        const { timeMs } = packLevel(this.state);
        const left = timeLeftMs(this.state);
        const width = TIME.width - 8;
        const low = left < LOW_TIME_MS && Math.floor(left / 333) % 2 === 1;

        // The teal strip of the shops' tickets, with a mark where the pay drops.
        this.timeArt.clear().fillStyle(colorNumber('parchment')).fillRect(TIME.x + 4, TIME.y + 4, width, 8)
            .fillStyle(colorNumber(low ? 'spillRed' : 'teal')).fillRect(TIME.x + 4, TIME.y + 4, Math.round((width * left) / timeMs), 8)
            .fillStyle(colorNumber('ink'));
        for (const mark of [PACK.fastMs, PACK.quickMs]) {
            this.timeArt.fillRect(TIME.x + 3 + Math.round((width * (timeMs - mark)) / timeMs), TIME.y + 3, 2, 10);
        }
        this.setCentered(this.prizeText, shortDollars(this.state.status === 'lost' ? 0 : packTruckPay(this.state.elapsedMs)), PRIZE.x + PRIZE.width / 2);

        const inHouse = this.state.pieces.filter(({ place }) => place.at === 'house').length;
        this.more.panel.setVisible(inHouse > 0);
        this.setCentered(this.more.text, inHouse > 0 ? `+${inHouse}` : '', MORE.x + MORE.width / 2);

        const ready = this.phase === 'packing' && isAllAboard(this.state);
        this.go.setVisible(ready);
        this.setCentered(this.hint, this.phase !== 'packing' ? ''
            : !this.hasLoaded ? 'DRAG JUNK INTO THE TRUCK'
                : !this.hasTurned ? 'TAP JUNK TO TURN IT'
                    : ready && this.state.pieces.some(sticksOut) ? 'JUNK OVER THE RED LINE FALLS OFF' : '', HINT.x + (ready ? 20 : 0));
    }

    private setCentered(label: GameObjects.Text, words: string, middle: number): void {
        if (label.text !== words) {
            label.setText(words).setX(centeredX(words, middle));
        }
    }

    // Ending

    private leaveNow(): void {
        if (this.phase === 'packing' && isAllAboard(this.state)) {
            this.state = driveOff(this.state);
            this.leave();
        }
    }

    // The round is decided here, so the pay is banked before the truck moves.
    private leave(): void {
        this.phase = 'shaking';
        this.phaseMs = 0;
        // A piece that was still in the hand drops back to the sidewalk.
        this.drag = null;
        this.state = putDown(this.state, null);
        bankPay(this, this.payCents());
    }

    private payCents(): number {
        return this.state.status === 'won' ? packTruckPay(this.state.elapsedMs) : 0;
    }

    private startDriving(): void {
        this.phase = 'driving';
        this.phaseMs = 0;
        this.state.pieces.forEach((piece, i) => {
            if (sticksOut(piece)) {
                Object.assign(this.pictures[i], { falling: true, vx: -70 - Math.random() * 70, vy: -120 });
            }
        });
    }

    private end(): void {
        this.phase = 'over';
        const passed = this.state.status === 'won';
        const payCents = this.payCents();
        const lost = leftBehind(this.state);

        if (passed) {
            this.addOutlined('ALL PACKED', 112, 16);
            this.addOutlined(`${formatDollars(payCents)} IN ${Math.floor(this.state.elapsedMs / 1000)} SECONDS`, 138, 8);
        } else {
            this.addOutlined(`${lost} LEFT BEHIND`, 112, 16);
        }
        this.time.delayedCall(END_DELAY_MS, () => this.finish({
            sideGameId: 'packTruck', passed, score: packScore(this.state), payCents, packLevel: levelAfterPacking(this.state.level, passed)
        }));
    }

    private addOutlined(text: string, y: number, size: PixelSize): void {
        addPixelText(this, centeredX(text, CENTER_X, size), Math.min(y, GAME_HEIGHT - size), text, 'ink', size)
            .setStroke(colorHex('white'), size === 8 ? 4 : 6).setDepth(DEPTH.results);
    }

    private finish(sideGameResult: SideGameResult): void {
        this.scene.start('Overworld', { sideGameResult });
    }
}
