// Burst Pipe, the handyman's side game in a flooding basement. The rules live in src/logic/pipeBurst.ts and the art in
// src/art/pipes.ts; this scene passes on taps, draws the leaks and the water, and hands back the result.
// Fix: tap or click a leak. Or, with a keyboard, move the frame with the arrow keys or WASD and press Space, Enter, or Z.
// Quit: tap [B] QUIT, or press Escape, Backspace, X, or B. Quitting pays nothing and keeps the level.
import { Scene, type GameObjects, type Input } from 'phaser';
import { JOINT_HEIGHT, JOINT_WIDTH, LADDER_TOP, WRENCH } from '../../art/pipes.ts';
import { HANDYMAN_KEY } from '../../art/people.ts';
import { TEXTURES } from '../../art/textures.ts';
import { pipeBurstPay } from '../../data/extrasPay.ts';
import { PIPE_BURST, PIPE_ROOM } from '../../data/pipeBurst.ts';
import {
    isLowWater, jointAt, levelAfter, newPipeBurst, pipeScore, tapJoint, timeLeftMs, updatePipeBurst, type PipeBurstState
} from '../../logic/pipeBurst.ts';
import { CENTER_X, GAME_HEIGHT, GAME_WIDTH } from '../../layout.ts';
import { colorHex, colorNumber, type ColorName } from '../../palette.ts';
import type { SideGameResult } from '../../state/progress.ts';
import { bankPay, currentSave } from '../../state/session.ts';
import { Button } from '../../ui/Button.ts';
import { Panel } from '../../ui/Panel.ts';
import { addPixelText, centeredX, type PixelSize } from '../../ui/text.ts';
import { addWeekday } from '../../ui/WeekdayLabel.ts';

const MAX_FRAME_MS = 50;
const END_DELAY_MS = 1800;
const LOW_TIME_MS = 10_000;
const MAX_DROPS = 400;
const GRAVITY = 260;
const QUIT_KEYS = ['Escape', 'Backspace', 'KeyX', 'KeyB'];
const FIX_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ'];
const STEPS: Record<string, [number, number]> = {
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0]
};

const DEPTH = { man: 1, joints: 2, cracks: 3, drops: 4, water: 5, tools: 6, hud: 10, hint: 11, cover: 20, results: 30 };

const LEVEL = { x: 284, y: 8, width: 80, height: 20 };
const STATS = { x: 372, y: 8, width: 100, height: 34 };
const QUIT = { x: GAME_WIDTH - 4 - 72, y: GAME_HEIGHT - 4 - 24, width: 72, height: 24 };
const HINT_Y = 256;

interface Drop {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: ColorName;
}

export class PipeBurst extends Scene {
    private state!: PipeBurstState;
    private ended = false;
    private clockMs = 0;
    private joints: { base: GameObjects.Image; crack: GameObjects.Image }[] = [];
    private man!: GameObjects.Image;
    private dropArt!: GameObjects.Graphics;
    private waterArt!: GameObjects.Graphics;
    private drops: Drop[] = [];
    private timeText!: GameObjects.Text;
    private hint!: GameObjects.Text;
    // The joint the keyboard is on, or -1 until an arrow key is pressed.
    private cursor = -1;
    private cursorFrame!: GameObjects.Rectangle;

    constructor() {
        super('PipeBurst');
    }

    create(): void {
        this.state = newPipeBurst(currentSave(this).pipeLevel, Date.now() | 0);
        this.ended = false;
        this.clockMs = 0;
        this.drops = [];
        this.cursor = -1;

        this.add.image(0, 0, TEXTURES.basement).setOrigin(0);
        this.man = this.add.image(LADDER_TOP.x, LADDER_TOP.y, HANDYMAN_KEY).setOrigin(0.5, 1).setScale(2).setDepth(DEPTH.man);
        this.joints = this.state.joints.map(({ x, y }) => ({
            base: this.add.image(x - JOINT_WIDTH / 2, y - JOINT_HEIGHT / 2, TEXTURES.pipeJoint).setOrigin(0).setDepth(DEPTH.joints),
            crack: this.add.image(x - JOINT_WIDTH / 2, y - JOINT_HEIGHT / 2, TEXTURES.pipeSmallCrack).setOrigin(0).setDepth(DEPTH.cracks).setVisible(false)
        }));
        this.dropArt = this.add.graphics().setDepth(DEPTH.drops);
        this.waterArt = this.add.graphics().setDepth(DEPTH.water);
        this.cursorFrame = this.add.rectangle(0, 0, JOINT_WIDTH + 8, JOINT_HEIGHT + 8).setStrokeStyle(2, colorNumber('gold')).setDepth(DEPTH.tools).setVisible(false);

        this.addHud();
        this.setUpInput();
        this.render();
    }

    update(_time: number, deltaMs: number): void {
        const frameMs = Math.min(deltaMs, MAX_FRAME_MS);
        this.clockMs += frameMs;
        this.state = updatePipeBurst(this.state, frameMs);
        this.moveDrops(frameMs / 1000);
        this.render();

        if (this.state.status !== 'playing' && !this.ended) {
            this.end();
        }
    }

    // Input

    private setUpInput(): void {
        this.input.keyboard?.on('keydown', this.handleKey);
        this.input.on('pointerdown', this.handlePointerDown);
        this.events.once('shutdown', () => {
            this.input.keyboard?.off('keydown', this.handleKey);
            this.input.off('pointerdown', this.handlePointerDown);
        });
    }

    private readonly handlePointerDown = (pointer: Input.Pointer, tappedObjects: GameObjects.GameObject[]): void => {
        if (tappedObjects.length === 0) {
            this.fix(jointAt(this.state, pointer.x, pointer.y));
        }
    };

    private readonly handleKey = (event: KeyboardEvent): void => {
        const step = STEPS[event.code];

        if (step) {
            this.moveCursor(...step);
        } else if (event.repeat) {
            return;
        } else if (FIX_KEYS.includes(event.code)) {
            this.fix(this.cursor);
        } else if (QUIT_KEYS.includes(event.code)) {
            this.quit();
        }
    };

    private moveCursor(dx: number, dy: number): void {
        const cols = PIPE_ROOM.cols.length;
        const rows = PIPE_ROOM.rows.length;
        const from = this.cursor < 0 ? { col: 2, row: 1 } : { col: this.cursor % cols, row: Math.floor(this.cursor / cols) };
        const col = Math.max(0, Math.min(cols - 1, from.col + dx));
        const row = Math.max(0, Math.min(rows - 1, from.row + dy));

        this.cursor = row * cols + col;
        this.cursorFrame.setPosition(PIPE_ROOM.cols[col], PIPE_ROOM.rows[row]).setVisible(!this.ended);
    }

    private fix(index: number): void {
        if (this.ended || index < 0) {
            return;
        }

        const { x, y } = this.state.joints[index];
        const fixedBefore = this.state.fixed;
        this.state = tapJoint(this.state, index);
        this.swingWrench(x, y);
        if (this.state.fixed > fixedBefore) {
            this.sayFixed(x, y);
        }
    }

    private quit(): void {
        if (!this.ended) {
            this.ended = true;
            this.finish({ sideGameId: 'pipeBurst', passed: false, score: 0, payCents: 0 });
        }
    }

    // Drawing

    private render(): void {
        const { joints, elapsedMs, fixed, firstBigMs, status } = this.state;

        joints.forEach((joint, i) => {
            const { base, crack } = this.joints[i];
            const shake = joint.leak === 'rattling' ? (Math.floor(this.clockMs / 33) % 2 === 0 ? -1 : 1)
                : joint.leak === 'big' ? (Math.floor(this.clockMs / 42) % 3) - 1 : 0;
            const x = joint.x - JOINT_WIDTH / 2 + shake;

            base.setTexture(joint.taped ? TEXTURES.pipeTapedJoint : TEXTURES.pipeJoint).setX(x);
            crack.setTexture(joint.leak === 'big' ? TEXTURES.pipeBigCrack : TEXTURES.pipeSmallCrack).setX(x)
                .setVisible(joint.leak === 'small' || joint.leak === 'big');
        });
        this.man.setY(LADDER_TOP.y + (status === 'lost' ? 0 : Math.floor(this.clockMs / 333) % 2));
        this.drawDrops();
        this.drawWater();

        const secondsLeft = Math.ceil(timeLeftMs(this.state) / 1000);
        this.timeText.setText(`0:${String(secondsLeft).padStart(2, '0')}`).setColor(colorHex(timeLeftMs(this.state) <= LOW_TIME_MS ? 'red' : 'ink'));

        const isBigNew = firstBigMs !== null && elapsedMs - firstBigMs < 2600;
        const words = status !== 'playing' ? '' : isBigNew ? `BIG LEAKS TAKE ${PIPE_BURST.bigTaps} TAPS` : fixed < 3 && elapsedMs < 8000 ? 'TAP THE LEAKS' : '';
        if (this.hint.text !== words) {
            this.hint.setText(words).setX(centeredX(words, CENTER_X));
        }
    }

    private moveDrops(seconds: number): void {
        const surface = PIPE_ROOM.floorY - this.state.water;

        for (const drop of this.drops) {
            drop.x += drop.vx * seconds;
            drop.y += drop.vy * seconds;
            drop.vy += GRAVITY * seconds;
        }
        this.drops = this.drops.filter((drop) => drop.y < surface);

        if (this.state.status !== 'playing') {
            return;
        }
        // About 60 drops a second from a small leak and 180 from a big one, whatever the frame rate.
        for (const joint of this.state.joints) {
            const rate = { none: 0, rattling: 12, small: 60, big: 180 }[joint.leak] * seconds;
            const count = Math.floor(rate) + Number(Math.random() < rate % 1);
            for (let i = 0; i < count && this.drops.length < MAX_DROPS; i++) {
                this.drops.push(this.newDrop(joint.x, joint.y, joint.leak === 'big', joint.leak === 'rattling'));
            }
        }
    }

    private newDrop(x: number, y: number, isBig: boolean, isDrip: boolean): Drop {
        const side = (Math.random() - 0.5) * 2;
        const roll = Math.random();

        return {
            x: x + side * 4,
            y: isDrip ? y + 8 : y - 4,
            vx: side * (isBig ? 95 : 55),
            vy: isDrip ? 10 : -30 - Math.random() * (isBig ? 85 : 45),
            size: isBig && Math.random() < 0.6 ? 3 : 2,
            color: roll < 0.35 ? 'floodShine' : roll < 0.67 ? 'floodLight' : 'flood'
        };
    }

    private drawDrops(): void {
        this.dropArt.clear();
        for (const drop of this.drops) {
            this.dropArt.fillStyle(colorNumber(drop.color)).fillRect(Math.round(drop.x), Math.round(drop.y), drop.size, drop.size);
        }
    }

    private drawWater(): void {
        this.waterArt.clear();
        if (this.state.water <= 0.5) {
            return;
        }

        const top = PIPE_ROOM.floorY - this.state.water;
        for (let x = 0; x < GAME_WIDTH; x += 4) {
            const y = Math.round(top + Math.sin(x * 0.05 + (this.clockMs / 1000) * 3) * 1.5);
            this.waterArt.fillStyle(colorNumber('flood'), 0.72).fillRect(x, y + 2, 4, GAME_HEIGHT - y - 2);
            this.waterArt.fillStyle(colorNumber('floodShine')).fillRect(x, y, 4, 2);
        }
    }

    private swingWrench(x: number, y: number): void {
        const wrench = this.add.image(x + 8, y + 2, TEXTURES.wrench)
            .setOrigin(WRENCH.gripX / WRENCH.width, WRENCH.gripY / WRENCH.height).setRotation(-0.5).setDepth(DEPTH.tools);

        this.tweens.add({ targets: wrench, rotation: 0.25, duration: 90, yoyo: true, hold: 30, onComplete: () => wrench.destroy() });
    }

    private sayFixed(x: number, y: number): void {
        const words = this.addOutlined('FIXED', x, y - 22, 8, DEPTH.tools);

        this.tweens.add({ targets: words, y: y - 30, duration: 500, onComplete: () => words.destroy() });
    }

    private addOutlined(text: string, middle: number, y: number, size: PixelSize, depth: number): GameObjects.Text {
        return addPixelText(this, centeredX(text, middle, size), y, text, 'ink', size).setStroke(colorHex('white'), size === 8 ? 4 : 6).setDepth(depth);
    }

    private addHud(): void {
        new Panel(this, LEVEL.x, LEVEL.y, LEVEL.width, LEVEL.height, { shadow: true }).setDepth(DEPTH.hud);
        addPixelText(this, LEVEL.x + 12, LEVEL.y + 6, `LEVEL ${this.state.level}`, 'ink').setDepth(DEPTH.hud);
        new Panel(this, STATS.x, STATS.y, STATS.width, STATS.height, { shadow: true }).setDepth(DEPTH.hud);
        addWeekday(this, STATS.x + 10, STATS.y + 6, 'ink').setDepth(DEPTH.hud);
        addPixelText(this, STATS.x + 10, STATS.y + 20, 'TIME', 'ink').setDepth(DEPTH.hud);
        this.timeText = addPixelText(this, STATS.x + 58, STATS.y + 20, '', 'ink').setDepth(DEPTH.hud);
        this.hint = this.addOutlined('', CENTER_X, HINT_Y, 8, DEPTH.hint);
        new Button(this, QUIT.x, QUIT.y, QUIT.width, QUIT.height, '[B] QUIT', 'secondary', () => this.quit()).setDepth(DEPTH.hud);
    }

    // Ending

    private end(): void {
        this.ended = true;
        this.cursorFrame.setVisible(false);

        const passed = this.state.status === 'won';
        const payCents = passed ? pipeBurstPay(isLowWater(this.state)) : 0;
        bankPay(this, payCents);

        if (passed) {
            this.addOutlined('ALL PATCHED', CENTER_X, 120, 16, DEPTH.results);
        } else {
            this.goDark();
        }
        this.time.delayedCall(END_DELAY_MS, () => this.finish({
            sideGameId: 'pipeBurst', passed, score: pipeScore(this.state), payCents, pipeLevel: levelAfter(this.state.level, passed)
        }));
    }

    // The fuse box sparks one time, then the lights go out.
    private goDark(): void {
        const cover = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('spotlight'), 0.55).setOrigin(0).setDepth(DEPTH.cover);

        this.time.delayedCall(140, () => cover.setFillStyle(colorNumber('nightCard'), 0.8));
        this.time.delayedCall(500, () => this.addOutlined('LIGHTS OUT', CENTER_X, 120, 16, DEPTH.results));
    }

    private finish(sideGameResult: SideGameResult): void {
        this.scene.start('Overworld', { sideGameResult });
    }
}
