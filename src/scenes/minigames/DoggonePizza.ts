// Doggone Pizza, the platformer at Baba Louie's. The rules live in src/logic/doggonePizza.ts; this scene draws the
// run every frame, passes on input, and shows the cards between orders. A shift is three orders, one in each room.
// Run: Left and Right, or A and D. Jump: Space, Up, W, or Z (hold for a higher jump). Drop from a shelf: Down or S.
// Toss a crust: X or E. Touch: the buttons at the bottom of the screen.
// Pause: P or Escape, or the button by the pay. The pause card has the sound switch and [B] QUIT (B or Backspace).
// The room is drawn at 1.5 times the size of the interface. So that both keep whole pixels, the game's canvas is
// twice as large while this scene runs: a room pixel is 3 canvas pixels and an interface pixel is 2.
import { Scene, Scenes, type Cameras, type GameObjects, type Input } from 'phaser';
import { pickCustomerLook } from '../../art/candyShop.ts';
import { drawLayers, graphicsTarget, type PixelTarget } from '../../art/paint.ts';
import { CHARACTER_HEIGHT, CHARACTER_WIDTH, customerLayers, playerTextureKey, type CustomerLook, type Mood } from '../../art/people.ts';
import { ROOM_HEIGHT, paintRoom } from '../../art/pizzaRoom.ts';
import {
    DOG_BODY_HEIGHT, DOG_LEG_SWING, DOG_LEG_XS, DOG_TEXTURES, OVEN_WIDTH, TAPE_CELL, TAPE_CELLS, TOPPING_DOTS, drawAlert, drawFire, drawHeart,
    drawPizza, drawTape, drawTray
} from '../../art/pizzaShop.ts';
import { PIZZA_ICON_TEXTURES, PIZZA_PICKUP_TEXTURES, TEXTURES } from '../../art/textures.ts';
import { PizzaTune, playPizzaSound } from '../../audio/pizzaSounds.ts';
import { DOGGONE_PIZZA, PIZZA_LEVELS, type DogKind, type ToppingId } from '../../data/doggonePizza.ts';
import { newYorkerChance } from '../../data/newYorkers.ts';
import type { StopId } from '../../data/stops.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../../layout.ts';
import { dayKind } from '../../logic/day.ts';
import {
    FLOOR_Y, countOf, missingToppings, newPizzaRun, orderPay, stepRun, tapeMarksLeft, type Dog, type PizzaEvent, type PizzaInput, type PizzaRun
} from '../../logic/doggonePizza.ts';
import { formatDollars } from '../../logic/money.ts';
import { colorHex, colorNumber, type ColorName } from '../../palette.ts';
import type { MinigameResult } from '../../state/progress.ts';
import { bankPay, currentSave } from '../../state/session.ts';
import { loadSettings, saveSettings } from '../../state/settings.ts';
import { Button } from '../../ui/Button.ts';
import { Panel } from '../../ui/Panel.ts';
import { addPixelText, centeredX, pixelTextWidth } from '../../ui/text.ts';
import { addWeekday } from '../../ui/WeekdayLabel.ts';

interface DoggonePizzaData {
    stopId?: StopId;
    // For a dev build: makes every customer a New Yorker, or none of them.
    newYorker?: boolean;
}

type Stage = 'ticket' | 'play' | 'won' | 'lost' | 'late' | 'done';
type Part = GameObjects.GameObject & GameObjects.Components.Depth & GameObjects.Components.Visible & GameObjects.Components.AlphaSingle;

const RESOLUTION = 2;
const ROOM_SCALE = 1.5;
// The part of the room on screen: 320 room pixels wide, from just above the highest shelf to a strip of floor.
const VIEW = { width: GAME_WIDTH / ROOM_SCALE, height: GAME_HEIGHT / ROOM_SCALE, top: 8 };
const ROOM_CHUNK = 512;
const HILLS_Y = -105;
const STEP_SEC = 1 / 60;
const MAX_FRAME_SEC = 0.1;
const CARD_GUARD_SEC = 0.35;

const ROOM_DEPTH = { hills: 0, room: 1, under: 2, actors: 3, items: 4, dogs: 5, player: 6, over: 7, words: 8 };
const DEPTH = { dim: 9, hud: 10, touch: 12, card: 21 };

const MOVE_KEYS: Record<string, 'left' | 'right' | 'down'> = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down'
};
const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW', 'KeyZ'];
const TOSS_KEYS = ['KeyX', 'KeyE'];
const PAUSE_KEYS = ['KeyP', 'Escape'];
const CONFIRM_KEYS = ['Enter', 'NumpadEnter', 'Space', 'KeyZ'];
const QUIT_KEYS = ['KeyB', 'Backspace'];

const HUD = { x: 6, y: 4, width: 228, height: 34 };
const SHIFT = { x: GAME_WIDTH - 6 - 112, y: 4, width: 112, height: 46 };
const PAUSE = { x: SHIFT.x - 6 - 30, y: 4, width: 30, height: 34 };
const ORDER = { x: HUD.x, y: 42, height: 26, newYorkerHeight: 39 };
const HINT = { y: 92, height: 26 };
const CARD = { x: 128, y: 76, width: 224, height: 124 };
const GO = { x: 180, y: 166, width: 120, height: 24 };
const CENTER_X = GAME_WIDTH / 2;

// Touch buttons, on the strip of floor at the bottom of the screen.
const TOUCH_Y = 223;
const TOUCH_HEIGHT = 43;
const PAD = { x: 8, width: 56 };
const TOSS = { x: GAME_WIDTH - 8 - 62 - 6 - 62, width: 62 };
const JUMP = { x: GAME_WIDTH - 8 - 62, width: 62 };

const WALK_FRAMES = [1, 0, 2, 0];
const PLAYER_ROW = { down: 0, left: 1, right: 2 };
const EVENT_WORDS: Partial<Record<PizzaEvent['kind'], { text: string; color: ColorName; up: number }>> = {
    boop: { text: 'BOOP!', color: 'gold', up: 12 },
    bite: { text: 'CHOMP!', color: 'pink', up: 16 },
    bark: { text: 'WOOF!', color: 'cream', up: 14 },
    hurry: { text: 'HURRY UP!', color: 'taxiYellow', up: 42 },
    late: { text: "TIME'S UP!", color: 'taxiYellow', up: 42 },
    empty: { text: 'NO CRUSTS', color: 'cream', up: 40 }
};

interface DogParts {
    body: GameObjects.Image;
    legs: GameObjects.Image[];
}

interface Spark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    leftSec: number;
    color: ColorName;
}

function timerText(seconds: number): string {
    const whole = Math.max(0, Math.ceil(seconds));

    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function soundLabel(): string {
    return loadSettings().sound ? 'SOUND ON' : 'SOUND OFF';
}

export class DoggonePizza extends Scene {
    private run!: PizzaRun;
    private stage: Stage = 'ticket';
    private paused = false;
    private leaving = false;
    private stopId: StopId = 'baba';
    private forcedNewYorker?: boolean;
    private ordersDone = 0;
    private totalCents = 0;
    private clockSec = 0;
    private stepDebt = 0;
    private cardSec = 0;
    private cameraX = 0;
    private shakeSec = 0;
    private keys: PizzaInput = { left: false, right: false, down: false, jumpHeld: false, jumpPressed: false, tossPressed: false };
    private padPointer: number | null = null;
    private jumpPointer: number | null = null;

    private uiCamera!: Cameras.Scene2D.Camera;
    private makingRoom = false;
    private collecting: Part[] | null = null;
    private tune!: PizzaTune;

    private roomParts: { destroy(): void }[] = [];
    private hills: GameObjects.Image[] = [];
    private under!: GameObjects.Graphics;
    private over!: GameObjects.Graphics;
    private player!: GameObjects.Sprite;
    private itemImages: GameObjects.Image[] = [];
    private dogParts: DogParts[] = [];
    private baitImages: GameObjects.Image[] = [];
    private visitor: { art: GameObjects.Graphics; sign: GameObjects.Rectangle[]; label: GameObjects.Text; look: CustomerLook; mood: Mood | null } | null = null;
    private sparks: Spark[] = [];

    private levelText!: GameObjects.Text;
    private pips: GameObjects.Rectangle[] = [];
    private sliceDots: GameObjects.Rectangle[] = [];
    private crustsText!: GameObjects.Text;
    private payText!: GameObjects.Text;
    private pauseParts: Part[] = [];
    private touchParts: Part[] = [];
    private padSides: GameObjects.Rectangle[] = [];
    private jumpFace!: GameObjects.Rectangle;
    private order: { panel: Panel; parts: Part[]; counts: GameObjects.Text[]; pizza: GameObjects.Graphics; tape: GameObjects.Graphics; clock: GameObjects.Text; width: number; height: number; shown: string } | null = null;
    private hint: { parts: Part[]; shown: string } | null = null;
    private dim!: GameObjects.Rectangle;
    private cardParts: Part[] = [];
    private cardAction: (() => void) | null = null;
    private cardQuit: (() => void) | null = null;

    constructor() {
        super('DoggonePizza');
    }

    create(data: DoggonePizzaData): void {
        this.stopId = data?.stopId ?? 'baba';
        this.forcedNewYorker = data?.newYorker;
        this.stage = 'ticket';
        this.paused = false;
        this.leaving = false;
        this.ordersDone = 0;
        this.totalCents = 0;
        this.clockSec = 0;
        this.stepDebt = 0;
        this.shakeSec = 0;
        this.keys = { left: false, right: false, down: false, jumpHeld: false, jumpPressed: false, tossPressed: false };
        this.padPointer = null;
        this.jumpPointer = null;
        this.roomParts = [];
        this.sparks = [];
        this.pips = [];
        this.sliceDots = [];
        this.pauseParts = [];
        this.touchParts = [];
        this.padSides = [];
        this.order = null;
        this.hint = null;
        this.cardParts = [];
        this.collecting = null;
        this.makingRoom = false;
        this.tune = new PizzaTune(this);

        this.setUpCameras();
        this.addDogFrames();
        this.inRoom(() => {
            this.hills = [0, 1].map(() => this.add.image(0, HILLS_Y, TEXTURES.titleBackground).setOrigin(0).setDepth(ROOM_DEPTH.hills));
            this.under = this.add.graphics().setDepth(ROOM_DEPTH.under);
            this.over = this.add.graphics().setDepth(ROOM_DEPTH.over);
            this.player = this.add.sprite(0, 0, playerTextureKey(currentSave(this).character), 0).setOrigin(0.5, 1).setDepth(ROOM_DEPTH.player);
        });
        this.addHud();
        this.addTouchControls();
        this.dim = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, colorNumber('stageDark'), 0.45).setOrigin(0).setDepth(DEPTH.dim);

        this.input.addPointer(2);
        this.input.keyboard?.on('keydown', this.handleKeyDown);
        this.input.keyboard?.on('keyup', this.handleKeyUp);
        this.input.on('pointermove', this.handlePointerMove);
        this.input.on('pointerup', this.handlePointerUp);
        this.input.on('pointerupoutside', this.handlePointerUp);
        this.game.events.on('blur', this.pauseForBlur);
        this.game.events.on('hidden', this.pauseForBlur);
        this.events.once('shutdown', () => {
            this.input.keyboard?.off('keydown', this.handleKeyDown);
            this.input.keyboard?.off('keyup', this.handleKeyUp);
            this.input.off('pointermove', this.handlePointerMove);
            this.input.off('pointerup', this.handlePointerUp);
            this.input.off('pointerupoutside', this.handlePointerUp);
            this.game.events.off('blur', this.pauseForBlur);
            this.game.events.off('hidden', this.pauseForBlur);
            this.events.off(Scenes.Events.ADDED_TO_SCENE, this.sortToCamera);
            this.clearRoom();
            this.scale.setGameSize(GAME_WIDTH, GAME_HEIGHT);
        });

        this.startOrder(0, this.rollNewYorker(0));
    }

    update(_time: number, deltaMs: number): void {
        if (this.leaving) {
            return;
        }
        const dtSec = Math.min(deltaMs / 1000, MAX_FRAME_SEC);

        this.clockSec += dtSec;
        this.cardSec += dtSec;
        if (!this.paused) {
            if (this.stage === 'play') {
                this.stepDebt += dtSec;
                while (this.stepDebt >= STEP_SEC) {
                    this.stepDebt -= STEP_SEC;
                    this.run = stepRun(this.run, this.keys, STEP_SEC);
                    this.keys.jumpPressed = false;
                    this.keys.tossPressed = false;
                    this.react(this.run.events);
                }
                this.endOrderWhenOver();
            }
            this.moveSparks(dtSec);
            this.shakeSec -= dtSec;
            if (this.stage !== 'lost' && this.stage !== 'late') {
                this.tune.update(this.stage !== 'play' ? 0.19 : this.run.newYorker ? 0.135 : 0.155);
            }
        }

        this.renderRoom(dtSec);
        this.renderHud();
    }

    // Two cameras share the enlarged canvas: one follows the player through the room, the other holds the interface
    // still. Everything made inside inRoom() belongs to the room; everything else belongs to the interface.
    private setUpCameras(): void {
        this.scale.setGameSize(GAME_WIDTH * RESOLUTION, GAME_HEIGHT * RESOLUTION);
        this.cameras.main.setViewport(0, 0, GAME_WIDTH * RESOLUTION, GAME_HEIGHT * RESOLUTION).setZoom(ROOM_SCALE * RESOLUTION);
        this.uiCamera = this.cameras.add(0, 0, GAME_WIDTH * RESOLUTION, GAME_HEIGHT * RESOLUTION).setZoom(RESOLUTION);
        this.uiCamera.centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
        this.events.on(Scenes.Events.ADDED_TO_SCENE, this.sortToCamera);
    }

    private readonly sortToCamera = (object: GameObjects.GameObject): void => {
        (this.makingRoom ? this.uiCamera : this.cameras.main).ignore(object);
        this.collecting?.push(object as Part);
    };

    private inRoom<T>(make: () => T): T {
        this.makingRoom = true;
        try {
            return make();
        } finally {
            this.makingRoom = false;
        }
    }

    // Makes interface parts and returns them all, at one depth, so they can be shown, faded, and removed together.
    private collect(depth: number, make: () => void): Part[] {
        const parts: Part[] = [];

        this.collecting = parts;
        try {
            make();
        } finally {
            this.collecting = null;
        }
        parts.forEach((part) => part.setDepth(depth));

        return parts;
    }

    // Input

    private readonly handleKeyDown = (event: KeyboardEvent): void => {
        if (event.repeat || this.leaving) {
            return;
        }
        if (PAUSE_KEYS.includes(event.code) && this.stage === 'play') {
            this.setPaused(!this.paused);
        } else if (this.stage !== 'play' || this.paused) {
            if (CONFIRM_KEYS.includes(event.code)) {
                this.pressCard(this.cardAction);
            } else if (QUIT_KEYS.includes(event.code)) {
                this.pressCard(this.cardQuit);
            }
        } else if (event.code in MOVE_KEYS) {
            this.keys[MOVE_KEYS[event.code]] = true;
        } else if (JUMP_KEYS.includes(event.code)) {
            this.pressJump();
        } else if (TOSS_KEYS.includes(event.code)) {
            this.keys.tossPressed = true;
        }
    };

    private readonly handleKeyUp = (event: KeyboardEvent): void => {
        if (event.code in MOVE_KEYS) {
            this.keys[MOVE_KEYS[event.code]] = false;
        } else if (JUMP_KEYS.includes(event.code)) {
            this.keys.jumpHeld = false;
        }
    };

    private pressJump(): void {
        this.keys.jumpPressed = !this.keys.jumpHeld;
        this.keys.jumpHeld = true;
    }

    private readonly handlePointerMove = (pointer: Input.Pointer): void => {
        if (pointer.id === this.padPointer) {
            this.steer(pointer);
        }
    };

    private readonly handlePointerUp = (pointer: Input.Pointer): void => {
        if (pointer.id === this.padPointer) {
            this.padPointer = null;
            this.keys.left = false;
            this.keys.right = false;
        }
        if (pointer.id === this.jumpPointer) {
            this.jumpPointer = null;
            this.keys.jumpHeld = false;
        }
    };

    // The left half of the pad runs left and the right half runs right. A thumb can slide from one to the other.
    private steer(pointer: Input.Pointer): void {
        const x = pointer.positionToCamera(this.uiCamera) as { x: number };

        this.keys.left = x.x < PAD.x + PAD.width;
        this.keys.right = !this.keys.left;
    }

    private readonly pauseForBlur = (): void => {
        if (this.stage === 'play' && !this.leaving) {
            this.setPaused(true);
        }
    };

    private releaseAll(): void {
        this.keys = { left: false, right: false, down: false, jumpHeld: false, jumpPressed: false, tossPressed: false };
        this.padPointer = null;
        this.jumpPointer = null;
    }

    // The orders

    private rollNewYorker(levelIndex: number): boolean {
        const chance = newYorkerChance(dayKind(currentSave(this).dayMinutes), levelIndex === PIZZA_LEVELS.length - 1);

        return this.forcedNewYorker ?? Math.random() < chance;
    }

    private startOrder(levelIndex: number, newYorker: boolean): void {
        this.run = newPizzaRun(levelIndex, newYorker);
        this.buildRoom();
        this.cameraX = 0;
        this.sparks = [];
        this.shakeSec = 0;
        this.stepDebt = 0;
        this.showTicket();
    }

    private setStage(stage: Stage): void {
        this.stage = stage;
        this.releaseAll();
    }

    private setPaused(paused: boolean): void {
        this.paused = paused && this.stage === 'play';
        this.releaseAll();
        if (this.paused) {
            this.showPauseCard();
        } else {
            this.closeCard();
        }
    }

    // A moment after the pizza is in the oven, or gone, the card for it comes up.
    private endOrderWhenOver(): void {
        const { mode, modeSec } = this.run;

        if (mode === 'won' && modeSec > 2.2) {
            const pay = orderPay(this.run).total;
            this.totalCents += pay;
            this.ordersDone++;
            bankPay(this, pay);
            this.setStage('won');
            this.showPayCard();
        } else if (mode === 'lost' && modeSec > 1.1) {
            this.setStage('lost');
            this.showLostCard();
        } else if (mode === 'late' && modeSec > 1.4) {
            this.setStage('late');
            this.showLateCard();
        }
    }

    private nextOrder(): void {
        const next = this.run.levelIndex + 1;

        if (next < PIZZA_LEVELS.length) {
            this.startOrder(next, this.rollNewYorker(next));
        } else {
            this.setStage('done');
            this.showDoneCard();
        }
    }

    // The same room and the same customer again.
    private retryOrder(): void {
        this.startOrder(this.run.levelIndex, this.run.newYorker);
        this.play();
    }

    private play(): void {
        this.closeCard();
        this.setStage('play');
    }

    private finish(): void {
        if (this.leaving) {
            return;
        }
        this.leaving = true;

        const passed = this.ordersDone === PIZZA_LEVELS.length;
        const result: MinigameResult = { stopId: this.stopId, passed, score: this.totalCents, payCents: this.totalCents };
        this.scale.setGameSize(GAME_WIDTH, GAME_HEIGHT);
        this.scene.start('Overworld', { result });
    }

    // What the rules say happened: a sound for each, and words or sparks for some.
    private react(events: PizzaEvent[]): void {
        for (const event of events) {
            playPizzaSound(this, event.kind);

            const words = EVENT_WORDS[event.kind];
            if (words) {
                this.say(event.x, event.y - words.up + (event.kind === 'bite' ? 20 : 0), words.text, words.color);
            }
            if (event.kind === 'get') {
                this.spark(event.x, event.y, event.item && event.item !== 'crust' ? TOPPING_DOTS[event.item] : 'gold', 7);
                if (event.item === 'crust') {
                    this.say(event.x, event.y - 10, '+1 CRUST', 'gold');
                }
            } else if (event.kind === 'bite') {
                this.shakeSec = 0.25;
                this.spark(event.x, event.y, 'ochre', 10);
            } else if (event.kind === 'fall') {
                this.shakeSec = 0.25;
                this.say(this.run.player.x, 100, 'DROPPED A SLICE!', 'pink');
            }
        }
    }

    // Words that rise from a spot in the room, kept inside the screen.
    private say(x: number, y: number, text: string, color: ColorName): void {
        const half = pixelTextWidth(text) / 2;
        const left = Math.round(Math.max(this.viewLeft() + 2, Math.min(this.viewLeft() + VIEW.width - half * 2 - 2, x - half)));
        const texts = this.inRoom(() => [
            addPixelText(this, left + 1, Math.round(y) + 1, text, 'ink').setDepth(ROOM_DEPTH.words),
            addPixelText(this, left, Math.round(y), text, color).setDepth(ROOM_DEPTH.words)
        ]);

        this.roomParts.push(...texts);
        this.tweens.add({ targets: texts, y: '-=24', duration: 1100, onComplete: () => texts.forEach((word) => word.destroy()) });
    }

    private spark(x: number, y: number, color: ColorName, count: number): void {
        for (let i = 0; i < count; i++) {
            this.sparks.push({ x, y, vx: Math.cos(i * 2.4) * 50, vy: Math.sin(i * 2.4) * 50 - 30, leftSec: 0.45, color });
        }
    }

    private moveSparks(dtSec: number): void {
        for (const spark of this.sparks) {
            spark.leftSec -= dtSec;
            spark.x += spark.vx * dtSec;
            spark.y += spark.vy * dtSec;
            spark.vy += 200 * dtSec;
        }
        this.sparks = this.sparks.filter((spark) => spark.leftSec > 0);
    }

    // The room

    private clearRoom(): void {
        this.roomParts.forEach((part) => part.destroy());
        this.roomParts = [];
        this.itemImages = [];
        this.dogParts = [];
        this.baitImages = [];
        this.visitor = null;
        for (let chunk = 0; this.textures.exists(`pizza-room-${chunk}`); chunk++) {
            this.textures.remove(`pizza-room-${chunk}`);
        }
    }

    // Paints the room onto a canvas and cuts it into textures no wider than a phone's graphics chip takes.
    private buildRoom(): void {
        const level = this.run.level;
        const canvas = document.createElement('canvas');
        canvas.width = level.length;
        canvas.height = ROOM_HEIGHT;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('This browser has no 2D canvas to paint the room on.');
        }

        this.clearRoom();
        paintRoom(context, level);
        this.inRoom(() => {
            for (let x = 0, chunk = 0; x < level.length; x += ROOM_CHUNK, chunk++) {
                const width = Math.min(ROOM_CHUNK, level.length - x);
                const texture = this.textures.createCanvas(`pizza-room-${chunk}`, width, ROOM_HEIGHT);
                texture?.context.drawImage(canvas, x, 0, width, ROOM_HEIGHT, 0, 0, width, ROOM_HEIGHT);
                texture?.refresh();
                this.roomParts.push(this.add.image(x, 0, `pizza-room-${chunk}`).setOrigin(0).setDepth(ROOM_DEPTH.room));
            }

            this.roomParts.push(this.add.image(level.length - 116, FLOOR_Y - CHARACTER_HEIGHT, 'npc-pizzaiolo').setOrigin(0).setDepth(ROOM_DEPTH.actors));
            if (level.theme === 'dining') {
                this.roomParts.push(this.add.image(level.gaps[1][1] + 20, FLOOR_Y - 14, 'npc-cats').setOrigin(0).setDepth(ROOM_DEPTH.actors));
            }
            if (this.run.newYorker) {
                this.addVisitor();
            }

            this.itemImages = this.run.items.map((item) =>
                this.add.image(0, 0, PIZZA_PICKUP_TEXTURES[item.kind]).setOrigin(0).setDepth(ROOM_DEPTH.items));
            this.dogParts = this.run.dogs.map((dog) => ({
                body: this.add.image(0, 0, DOG_TEXTURES[dog.kind], 'body').setOrigin(0).setDepth(ROOM_DEPTH.dogs),
                legs: [0, 1].map((leg) => this.add.image(0, 0, DOG_TEXTURES[dog.kind], `leg${leg}`).setOrigin(0).setDepth(ROOM_DEPTH.dogs))
            }));
            this.roomParts.push(...this.itemImages, ...this.dogParts.flatMap((dog) => [dog.body, ...dog.legs]));
        });
        this.buildOrder();
    }

    // The New Yorker waits by the oven under a yellow NY sign.
    private addVisitor(): void {
        const [look] = pickCustomerLook(true, (Date.now() * 7) | 0);
        const art = this.add.graphics().setDepth(ROOM_DEPTH.actors);
        const sign = [
            this.add.rectangle(0, FLOOR_Y - 37, 20, 11, colorNumber('ink')).setOrigin(0).setDepth(ROOM_DEPTH.actors),
            this.add.rectangle(0, FLOOR_Y - 36, 18, 9, colorNumber('taxiYellow')).setOrigin(0).setDepth(ROOM_DEPTH.actors)
        ];
        const label = addPixelText(this, 0, FLOOR_Y - 35, 'NY', 'ink').setDepth(ROOM_DEPTH.actors);

        this.visitor = { art, sign, label, look, mood: null };
        this.roomParts.push(art, ...sign, label);
    }

    // A dog's picture is cut into its body and two legs, which swing on their own.
    private addDogFrames(): void {
        for (const kind of Object.keys(DOG_TEXTURES) as DogKind[]) {
            const texture = this.textures.get(DOG_TEXTURES[kind]);
            const legHeight = kind === 'pup' ? 2 : 3;

            if (!texture.has('body')) {
                texture.add('body', 0, 0, 0, CHARACTER_WIDTH, DOG_BODY_HEIGHT);
                DOG_LEG_XS.forEach((x, leg) => texture.add(`leg${leg}`, 0, x, DOG_BODY_HEIGHT, 3, legHeight));
            }
        }
    }

    private viewLeft(): number {
        return Math.round(this.cameraX);
    }

    private renderRoom(dtSec: number): void {
        const run = this.run;
        const level = run.level;
        const person = run.player;
        const playing = run.mode === 'play';

        // The camera looks a little ahead of the player and eases after them.
        const target = Math.max(0, Math.min(level.length - VIEW.width, person.x - VIEW.width / 2 + person.facing * VIEW.width * 0.11));
        this.cameraX += (target - this.cameraX) * (1 - 0.91 ** (dtSec * 60));
        const left = this.viewLeft();
        const shake = this.shakeSec > 0 ? (Math.floor(this.clockSec * 60) % 2) * 2 - 1 : 0;
        this.cameras.main.centerOn(left + VIEW.width / 2 + shake, VIEW.top + VIEW.height / 2);

        // The hills go by behind the windows at a quarter of the speed.
        const drift = Math.round(left * 0.25) % GAME_WIDTH;
        this.hills.forEach((hill, i) => hill.setX(left - drift + i * GAME_WIDTH));

        const under = graphicsTarget(this.under.clear());
        const over = graphicsTarget(this.over.clear());
        const ovenX = level.length - OVEN_WIDTH;
        drawFire(under, ovenX, this.clockSec);

        this.renderVisitor();
        this.renderItems(over);
        this.renderBait();
        run.dogs.forEach((dog, i) => this.renderDog(dog, this.dogParts[i], under, over));

        const moving = Math.abs(person.vx) > 8;
        const frame = !person.onGround ? 1 : moving ? WALK_FRAMES[Math.floor(person.stepPx / 9) % 4] : 0;
        const row = run.mode === 'lost' ? PLAYER_ROW.down : run.mode === 'won' || person.facing > 0 ? PLAYER_ROW.right : PLAYER_ROW.left;
        const blinking = person.safeSec > 0 && playing && Math.floor(this.clockSec * 14) % 2 === 1;
        const x = Math.round(person.x);
        const y = Math.round(person.y);

        this.player.setPosition(x, y).setFrame(row * 3 + (run.mode === 'won' ? 0 : frame)).setVisible(!blinking);
        if (run.mode === 'won') {
            this.renderDelivery(over, ovenX);
        } else if (!blinking) {
            if (person.onGround) {
                under.fillRect(x - 6, y - 1, 12, 1, colorNumber('ink'), 0.35);
            }
            drawTray(over, Math.round(person.x - person.vx * 0.025), y - 26 - (person.onGround && moving && frame ? 1 : 0), run.slices, run.eaten);
        }

        for (const spark of this.sparks) {
            over.fillRect(Math.floor(spark.x), Math.floor(spark.y), 2, 2, colorNumber(spark.color), 1);
        }
    }

    // The pizza flies from the player's hands to the oven's ledge, and then it steams.
    private renderDelivery(over: PixelTarget, ovenX: number): void {
        const { player: person, slices, eaten, modeSec } = this.run;
        const k = Math.min(1, modeSec / 0.9);
        const fromY = person.y - 28;

        if (k < 1) {
            const x = person.x + (ovenX + 39 - person.x) * k;
            const y = fromY + (FLOOR_Y - 30 - fromY) * k - Math.sin(k * Math.PI) * 24;
            drawTray(over, Math.round(x), Math.round(y), slices, eaten);
            return;
        }
        drawTray(over, ovenX + 39, 124, slices, eaten);
        if (Math.floor(this.clockSec * 5) % 2 === 1) {
            for (let i = 0; i < 3; i++) {
                over.fillRect(ovenX + 30 + i * 9, Math.floor(104 - ((this.clockSec * 20 + i * 5) % 10)), 1, 4, colorNumber('whiteCream'), 1);
            }
        }
    }

    private renderVisitor(): void {
        const visitor = this.visitor;
        if (!visitor) {
            return;
        }
        const run = this.run;
        const hurried = run.leftSec < DOGGONE_PIZZA.hurrySec;
        const walkedOut = run.mode === 'late' ? run.modeSec * 70 : 0;
        const mood: Mood = run.mode === 'won' ? 'happy' : hurried ? 'upset' : 'neutral';
        const hop = walkedOut > 0 || (hurried && run.mode === 'play') ? Math.floor(this.clockSec * 6) % 2 : 0;
        const x = Math.round(run.level.length - 152 - walkedOut);

        if (mood !== visitor.mood) {
            visitor.mood = mood;
            drawLayers(graphicsTarget(visitor.art.clear()), customerLayers(visitor.look, mood), { width: CHARACTER_WIDTH, height: CHARACTER_HEIGHT });
        }
        visitor.art.setPosition(x - CHARACTER_WIDTH / 2, FLOOR_Y - CHARACTER_HEIGHT - hop);
        visitor.sign[0].setX(x - 10);
        visitor.sign[1].setX(x - 9);
        visitor.label.setX(x - 8);
    }

    // Each topping bobs in the air. One the order still needs twinkles now and then.
    private renderItems(over: PixelTarget): void {
        this.run.items.forEach((item, i) => {
            const image = this.itemImages[i];
            const y = item.y - 5 + Math.round(Math.sin(this.clockSec * 4 + item.x) * 1.5);

            image.setVisible(!item.taken).setPosition(Math.round(item.x) - 7, y - 1);
            const needed = item.kind === 'crust' || countOf(this.run, item.kind) < DOGGONE_PIZZA.toppingsNeeded;
            if (!item.taken && needed && (this.clockSec * 2 + item.x * 0.01) % 1.6 < 0.25) {
                over.fillRect(item.x + 6, y - 3, 1, 3, colorNumber('whiteCream'), 1);
                over.fillRect(item.x + 5, y - 2, 3, 1, colorNumber('whiteCream'), 1);
            }
        });
    }

    private renderBait(): void {
        const bait = this.run.bait;

        while (this.baitImages.length < bait.length) {
            const image = this.inRoom(() => this.add.image(0, 0, PIZZA_ICON_TEXTURES.crust).setOrigin(0).setDepth(ROOM_DEPTH.items));
            this.baitImages.push(image);
            this.roomParts.push(image);
        }
        this.baitImages.forEach((image, i) => {
            image.setVisible(i < bait.length);
            if (i < bait.length) {
                image.setPosition(Math.round(bait[i].x) - 6, Math.round(bait[i].y) - 4);
            }
        });
    }

    private renderDog(dog: Dog, parts: DogParts, under: PixelTarget, over: PixelTarget): void {
        const running = dog.speed > 0;
        const step = running ? Math.floor(dog.stepPx / 9) % 4 : 0;
        const lift = running && step % 2 === 0 ? 1 : 0;
        const nodding = (dog.mood === 'chew' || (dog.mood === 'eat' && !running)) && Math.floor(this.clockSec * 8) % 2 === 1;
        const x = Math.round(dog.x);
        const y = Math.round(dog.y) + (nodding ? 1 : 0);
        const top = y - 23 - lift;
        const facingRight = dog.facing > 0;
        const shortLegs = dog.kind === 'pup' ? 1 : 0;

        under.fillRect(x - 7, FLOOR_Y - 1, 14, 1, colorNumber('ink'), 0.35);
        parts.body.setPosition(x - CHARACTER_WIDTH / 2, top).setFlipX(facingRight);
        parts.legs.forEach((leg, i) => {
            const offset = DOG_LEG_XS[i] - CHARACTER_WIDTH / 2 + (running ? DOG_LEG_SWING[step][i] : 0);
            leg.setPosition(facingRight ? x - offset - 3 : x + offset, top + DOG_BODY_HEIGHT + shortLegs).setFlipX(facingRight);
        });

        if (dog.mood === 'spot') {
            drawAlert(over, x, Math.round(dog.y) - 33);
        }
        if (dog.mood === 'sit' || dog.mood === 'chew') {
            drawHeart(over, x, Math.round(dog.y) - 22 - (Math.floor(this.clockSec * 4) % 3));
        }
        if (dog.mood === 'pant' && Math.floor(this.clockSec * 6) % 2 === 1) {
            over.fillRect(x + dog.facing * 9, Math.round(dog.y) - 9, 1, 2, colorNumber('pink'), 1);
        }
        if (dog.mood === 'eat' && nodding) {
            over.fillRect(x + dog.facing * 10, Math.round(dog.y) - 5, 1, 1, colorNumber('ochre'), 1);
        }
    }

    // The interface

    // Top left: the title, the street, and the level, as in CandyShop.addHud(). The dots are the slices left.
    // Top right: the weekday, the crusts in hand, and the pay, as in CandyShop.addShiftPanel().
    private addHud(): void {
        const x = HUD.x + 7;
        const levelX = HUD.x + HUD.width - 7 - 58;
        const add = <T extends Part>(part: T): T => part.setDepth(DEPTH.hud) as T;

        new Panel(this, HUD.x, HUD.y, HUD.width, HUD.height, { shadow: true }).setDepth(DEPTH.hud);
        add(addPixelText(this, x, HUD.y + 7, 'DOGGONE PIZZA', 'ink'));
        add(addPixelText(this, x, HUD.y + 19, 'MAIN ST', 'wood'));
        this.levelText = add(addPixelText(this, levelX, HUD.y + 6, '', 'ink'));
        for (let i = 0; i < PIZZA_LEVELS.length; i++) {
            const pip = this.add.rectangle(levelX + i * 10, HUD.y + 16, 8, 6, colorNumber('parchment')).setOrigin(0);
            this.pips.push(add(pip.setStrokeStyle(1, colorNumber('ink'))));
        }
        for (let i = 0; i < DOGGONE_PIZZA.slices; i++) {
            this.sliceDots.push(add(this.add.rectangle(levelX + i * 6, HUD.y + 25, 4, 4, colorNumber('paver')).setOrigin(0)));
        }

        new Panel(this, SHIFT.x, SHIFT.y, SHIFT.width, SHIFT.height, { shadow: true }).setDepth(DEPTH.hud);
        add(addWeekday(this, SHIFT.x + 7, SHIFT.y + 7, 'ink'));
        this.crustsText = add(addPixelText(this, SHIFT.x + 7, SHIFT.y + 19, '', 'ink'));
        this.payText = add(addPixelText(this, SHIFT.x + 7, SHIFT.y + 31, '', 'teal'));

        this.pauseParts = this.collect(DEPTH.hud, () => {
            new Button(this, PAUSE.x, PAUSE.y, PAUSE.width, PAUSE.height, '', 'secondary', () => this.setPaused(true));
            this.add.rectangle(PAUSE.x + 10, PAUSE.y + 11, 4, 11, colorNumber('ink')).setOrigin(0);
            this.add.rectangle(PAUSE.x + 16, PAUSE.y + 11, 4, 11, colorNumber('ink')).setOrigin(0);
        });
    }

    // The order hangs under the title: the pizza so far, and how many of each topping are on it. A New Yorker's
    // order also shows their clock.
    private buildOrder(): void {
        const run = this.run;
        const toppings = run.level.toppings;
        const width = toppings.length * 42 + 34;
        const height = run.newYorker ? ORDER.newYorkerHeight : ORDER.height;
        const counts: GameObjects.Text[] = [];
        let panel!: Panel;
        let pizza!: GameObjects.Graphics;
        let tape!: GameObjects.Graphics;
        let clock!: GameObjects.Text;

        this.order?.parts.forEach((part) => part.destroy());
        this.hint?.parts.forEach((part) => part.destroy());
        this.hint = null;
        const parts = this.collect(DEPTH.hud, () => {
            panel = new Panel(this, ORDER.x, ORDER.y, width, height, { shadow: true });
            pizza = this.add.graphics();
            toppings.forEach((topping, i) => {
                const x = ORDER.x + 31 + i * 42;
                this.add.image(x, ORDER.y + 7, PIZZA_ICON_TEXTURES[topping]).setOrigin(0);
                counts.push(addPixelText(this, x + 13, ORDER.y + 9, '', 'ink'));
            });
            tape = this.add.graphics();
            clock = addPixelText(this, ORDER.x + 8 + TAPE_CELLS * TAPE_CELL + 7, ORDER.y + 26, '', 'ink');
        });
        this.order = { panel, parts, counts, pizza, tape, clock, width, height, shown: '' };
    }

    private renderHud(): void {
        const run = this.run;
        const playing = this.stage === 'play' && !this.paused;
        const needed = DOGGONE_PIZZA.toppingsNeeded;

        this.levelText.setText(`LEVEL ${run.levelIndex + 1}`);
        this.pips.forEach((pip, i) => pip.setFillStyle(colorNumber(i <= run.levelIndex ? 'brick' : 'parchment')));
        this.sliceDots.forEach((dot, i) => dot.setFillStyle(colorNumber(i >= run.slices ? 'paver' : run.slices === 1 ? 'red' : 'teal')));
        this.crustsText.setText(`CRUSTS ${run.crusts}`);
        // An extra topping pays at once; the rest of an order's pay comes at the oven.
        const extrasSoFar = this.stage === 'play' || this.stage === 'ticket' ? DOGGONE_PIZZA.extraPayCents * run.extras : 0;
        this.payText.setText(`PAY ${formatDollars(this.totalCents + extrasSoFar)}`);
        this.pauseParts.forEach((part) => part.setVisible(playing));
        this.touchParts.forEach((part) => part.setVisible(playing));
        this.padSides[0]?.setFillStyle(colorNumber(this.keys.left ? 'amber' : 'cream'));
        this.padSides[1]?.setFillStyle(colorNumber(this.keys.right ? 'amber' : 'cream'));
        this.jumpFace?.setFillStyle(colorNumber(this.keys.jumpHeld ? 'shutter' : 'teal'));
        this.dim.setVisible(!playing);

        const order = this.order;
        if (!order) {
            return;
        }
        // The order fades while the player stands behind it.
        const person = run.player;
        const behind = (person.x - this.viewLeft()) * ROOM_SCALE < order.width + 24 && (person.y - 32 - VIEW.top) * ROOM_SCALE < ORDER.y + 4 + order.height;
        const alpha = playing && behind ? 0.4 : 1;
        order.parts.forEach((part) => part.setVisible(playing).setAlpha(alpha));
        order.panel.setAlpha(alpha);

        run.level.toppings.forEach((topping, i) => {
            const have = countOf(run, topping);
            order.counts[i].setText(have >= needed ? 'OK' : `${have}/${needed}`).setColor(colorHex(have >= needed ? 'teal' : 'ink'));
        });
        const shown = `${run.slices} ${run.eaten.length}`;
        if (shown !== order.shown) {
            order.shown = shown;
            drawPizza(graphicsTarget(order.pizza.clear()), ORDER.x + 15, ORDER.y + 13, 9, run.slices, run.eaten);
        }
        order.tape.clear();
        order.clock.setText('');
        if (run.newYorker) {
            const timeUp = run.leftSec <= 0 && Math.floor(this.clockSec * 6) % 2 === 1;
            drawTape(graphicsTarget(order.tape), ORDER.x + 8, ORDER.y + 26, tapeMarksLeft(run), timeUp);
            order.clock.setText(timerText(run.leftSec)).setColor(colorHex(run.leftSec <= DOGGONE_PIZZA.hurrySec ? 'awning' : 'ink'));
        }

        this.renderHint(playing && run.hintSec > 0 ? missingToppings(run) : []);
    }

    // At the oven with toppings missing: a small panel names them.
    private renderHint(missing: ToppingId[]): void {
        const shown = missing.join(' ');
        if (shown === (this.hint?.shown ?? '')) {
            return;
        }
        this.hint?.parts.forEach((part) => part.destroy());
        this.hint = null;
        if (missing.length === 0) {
            return;
        }

        const width = missing.length * 15 + 54;
        const x = GAME_WIDTH - 6 - width;
        const parts = this.collect(DEPTH.hud, () => {
            new Panel(this, x, HINT.y, width, HINT.height, { shadow: true });
            addPixelText(this, x + 8, HINT.y + 9, 'NEED', 'ink');
            missing.forEach((topping, i) => this.add.image(x + 46 + i * 15, HINT.y + 7, PIZZA_ICON_TEXTURES[topping]).setOrigin(0));
        });
        this.hint = { parts, shown };
    }

    private addTouchControls(): void {
        if (!this.sys.game.device.input.touch) {
            return;
        }
        const face = (x: number, width: number, fill: ColorName, edge: ColorName): GameObjects.Rectangle => {
            this.add.rectangle(x, TOUCH_Y, width, TOUCH_HEIGHT, colorNumber('ink')).setOrigin(0);
            this.add.rectangle(x + 2, TOUCH_Y + 2, width - 4, TOUCH_HEIGHT - 4, colorNumber(edge)).setOrigin(0);
            return this.add.rectangle(x + 2, TOUCH_Y + 2, width - 4, TOUCH_HEIGHT - 8, colorNumber(fill)).setOrigin(0);
        };
        const label = (x: number, width: number, text: string, color: ColorName, size: 8 | 16 = 8): void => {
            addPixelText(this, centeredX(text, x + width / 2, size), TOUCH_Y + Math.round((TOUCH_HEIGHT - 4 - size) / 2), text, color, size);
        };
        const zone = (x: number, width: number, press: (pointer: Input.Pointer) => void): void => {
            this.add.zone(x, TOUCH_Y - 6, width, GAME_HEIGHT - TOUCH_Y + 6).setOrigin(0).setInteractive()
                .on('pointerdown', (pointer: Input.Pointer) => this.stage === 'play' && !this.paused && press(pointer));
        };

        this.touchParts = this.collect(DEPTH.touch, () => {
            this.padSides = [face(PAD.x, PAD.width, 'cream', 'parchment'), face(PAD.x + PAD.width - 2, PAD.width, 'cream', 'parchment')];
            label(PAD.x, PAD.width, '<', 'ink', 16);
            label(PAD.x + PAD.width - 2, PAD.width, '>', 'ink', 16);
            face(TOSS.x, TOSS.width, 'brick', 'brickDark');
            label(TOSS.x, TOSS.width, 'TOSS', 'whiteCream');
            this.jumpFace = face(JUMP.x, JUMP.width, 'teal', 'shutter');
            label(JUMP.x, JUMP.width, 'JUMP', 'whiteCream');

            zone(0, PAD.x + PAD.width * 2 + 6, (pointer) => {
                this.padPointer = pointer.id;
                this.steer(pointer);
            });
            zone(TOSS.x - 3, TOSS.width + 6, () => {
                this.keys.tossPressed = true;
            });
            zone(JUMP.x - 3, GAME_WIDTH - JUMP.x + 3, (pointer) => {
                this.jumpPointer = pointer.id;
                this.pressJump();
            });
        });
    }

    // The cards

    private closeCard(): void {
        this.cardParts.forEach((part) => part.destroy());
        this.cardParts = [];
        this.cardAction = null;
        this.cardQuit = null;
    }

    private openCard(make: () => void): void {
        this.closeCard();
        this.cardSec = 0;
        this.cardParts = this.collect(DEPTH.card, make);
    }

    // A key or a tap right after a card comes up is a leftover from the game, so it does nothing.
    private pressCard(action: (() => void) | null): void {
        if (action && this.cardSec >= CARD_GUARD_SEC && !this.leaving) {
            playPizzaSound(this, 'pick');
            action();
        }
    }

    private cardFrame(title: string, extraWidth = 0): void {
        new Panel(this, CARD.x - extraWidth, CARD.y, CARD.width + extraWidth * 2, CARD.height, { shadow: true });
        this.centered(title, CENTER_X, CARD.y + 9, 'brick');
    }

    private centered(text: string, centerX: number, y: number, color: ColorName): void {
        addPixelText(this, centeredX(text, centerX), y, text, color);
    }

    private goButton(label: string, action: () => void): void {
        this.cardAction = action;
        new Button(this, GO.x, GO.y, GO.width, GO.height, label, 'primary', () => this.pressCard(action));
    }

    // TRY AGAIN, with a way out beside it.
    private retryButtons(): void {
        this.cardAction = () => this.retryOrder();
        this.cardQuit = () => this.finish();
        new Button(this, 138, GO.y, 108, GO.height, 'TRY AGAIN', 'primary', () => this.pressCard(this.cardAction));
        new Button(this, 254, GO.y, 88, GO.height, '[B] QUIT', 'secondary', () => this.pressCard(this.cardQuit));
    }

    // A New Yorker at twice the size, standing on (x, y).
    private bigVisitor(x: number, y: number, mood: Mood): void {
        const look = this.visitor?.look ?? pickCustomerLook(true, 1)[0];
        const art = this.add.graphics().setScale(2).setPosition(x - CHARACTER_WIDTH, y - CHARACTER_HEIGHT * 2);

        drawLayers(graphicsTarget(art), customerLayers(look, mood), { width: CHARACTER_WIDTH, height: CHARACTER_HEIGHT });
    }

    private showTicket(): void {
        const run = this.run;
        const toppings = run.level.toppings;
        const centerX = run.newYorker ? CENTER_X + 22 : CENTER_X;

        this.setStage('ticket');
        this.openCard(() => {
            this.cardFrame(`ORDER ${run.levelIndex + 1} OF ${PIZZA_LEVELS.length}`, run.newYorker ? 19 : 0);
            this.centered(run.level.name, centerX, 101, 'ink');
            this.centered(`IN THE ${run.level.room}`, centerX, 113, 'wood');
            toppings.forEach((topping, i) => {
                const x = centerX - toppings.length * 18 + i * 36;
                this.add.image(x + 2, 128, PIZZA_ICON_TEXTURES[topping]).setOrigin(0);
                addPixelText(this, x + 15, 131, `x${DOGGONE_PIZZA.toppingsNeeded}`, 'ink');
            });
            if (run.newYorker) {
                this.add.rectangle(115, 96, 40, 50, colorNumber('ink')).setOrigin(0);
                this.add.rectangle(116, 97, 38, 48, colorNumber('taxiYellow')).setOrigin(0);
                this.bigVisitor(135, 145, 'neutral');
                this.centered(`NEW YORKER! ${timerText(run.leftSec)} TO THE OVEN`, CENTER_X, 151, 'red');
            } else {
                this.centered('THEN RUN TO THE OVEN', CENTER_X, 149, 'ink');
            }
            this.goButton('START', () => this.play());
        });
    }

    private showPayCard(): void {
        const run = this.run;
        const pay = orderPay(run);
        const last = run.levelIndex === PIZZA_LEVELS.length - 1;
        const rows: [string, number][] = [['ORDER', pay.base], ['SLICES', pay.slices], ['EXTRAS', pay.extras]];
        if (run.newYorker) {
            rows.push(['NY TIP', pay.tip]);
        }
        const rowGap = run.newYorker ? 10 : 12;
        const right = (text: string, y: number, color: ColorName): void => {
            addPixelText(this, 342 - pixelTextWidth(text), y, text, color);
        };

        this.openCard(() => {
            this.cardFrame('ORDER UP');
            drawPizza(graphicsTarget(this.add.graphics()), 168, 128, 24, run.slices, run.eaten);
            rows.forEach(([label, cents], i) => {
                addPixelText(this, 206, 99 + i * rowGap, label, 'wood');
                right(formatDollars(cents), 99 + i * rowGap, 'ink');
            });
            this.add.rectangle(206, 139, 136, 1, colorNumber('wood')).setOrigin(0);
            addPixelText(this, 206, 146, 'PAY', 'ink');
            right(formatDollars(pay.total), 146, 'teal');
            this.goButton(last ? 'CLOCK OUT' : 'NEXT ORDER', () => this.nextOrder());
        });
    }

    private showLateCard(): void {
        this.openCard(() => {
            this.cardFrame('THE NEW YORKER LEFT');
            this.bigVisitor(CENTER_X, 146, 'upset');
            this.centered('TOO SLOW, NO PAY', CENTER_X, 152, 'ink');
            this.retryButtons();
        });
    }

    private showLostCard(): void {
        this.openCard(() => {
            this.cardFrame('THE DOGS ATE IT ALL');
            this.add.image(192, 150, DOG_TEXTURES.dog).setOrigin(0.5, 1).setScale(2).setFlipX(true);
            this.add.image(288, 150, DOG_TEXTURES.shep).setOrigin(0.5, 1).setScale(2);
            const hearts = this.add.graphics().setScale(2);
            drawHeart(graphicsTarget(hearts), 96, 48);
            drawHeart(graphicsTarget(hearts), 144, 46);
            drawPizza(graphicsTarget(this.add.graphics()), CENTER_X, 130, 16, 0, []);
            this.retryButtons();
        });
    }

    private showDoneCard(): void {
        const best = Math.max(this.totalCents, currentSave(this).bestScores[this.stopId] ?? 0);

        this.openCard(() => {
            this.cardFrame('SHIFT OVER');
            this.centered(`PAY ${formatDollars(this.totalCents)}`, CENTER_X, 101, 'ink');
            this.centered(`BEST ${formatDollars(best)}`, CENTER_X, 113, 'wood');
            this.add.image(204, 132, 'npc-pizzaiolo').setOrigin(0);
            this.add.image(CENTER_X, 156, playerTextureKey(currentSave(this).character), 0).setOrigin(0.5, 1);
            this.add.image(270, 157, DOG_TEXTURES.dog).setOrigin(0.5, 1);
            this.goButton('[A] DONE', () => this.finish());
        });
    }

    private showPauseCard(): void {
        this.openCard(() => {
            new Panel(this, 166, 76, 148, 122, { shadow: true });
            this.centered('PAUSED', CENTER_X, 85, 'brick');
            this.cardAction = () => this.setPaused(false);
            this.cardQuit = () => this.finish();
            new Button(this, 181, 99, 118, 24, 'RESUME', 'primary', () => this.pressCard(this.cardAction));
            const sound = new Button(this, 181, 131, 118, 24, soundLabel(), 'secondary', () => this.pressCard(() => {
                const settings = loadSettings();
                settings.sound = !settings.sound;
                saveSettings(settings);
                this.sound.mute = !settings.sound;
                sound.setLabel(soundLabel());
            }));
            new Button(this, 181, 163, 118, 24, '[B] QUIT', 'secondary', () => this.pressCard(this.cardQuit));
        });
    }
}
