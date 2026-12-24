// Overworld scene: downtown Great Barrington. It draws the Tiled map, moves the player one tile at a time
// (arrow keys or WASD, the on-screen joystick, or tap-to-walk along a path), and handles talking to shopkeepers,
// NPCs, and signs. It also runs the clock and its time-of-day tint, and starts minigames, including side games
// like Jack's Trim the GB.
// The HUD and the dialogue box live in the UI scene, which runs on top of this one.
import { Scene, type GameObjects, type Input, type Tilemaps } from 'phaser';
import { JACK, idleFrame, playerTextureKey, walkAnimationKey } from '../art/people.ts';
import { TEXTURES } from '../art/textures.ts';
import { BEDTIME, FIRST_FRIDAY_LINES, HANDYMAN_LETTER, LINES, NEXT_VISIT, PLAYED_TODAY, RECORD_LINES, RENT_SCRIPT, SIDE_GAME_SCRIPTS, STOP_SCRIPTS, fillNames, lineForTalk, type SideGameScript } from '../data/dialogue.ts';
import { CURTAIN_CALL_PAY } from '../data/extrasPay.ts';
import { isMinigameKey, isOnceADay, shiftGameMinutes } from '../data/shiftTimes.ts';
import { DAY } from '../data/day.ts';
import { HOUSING } from '../data/housing.ts';
import { isInTown } from '../data/schedules.ts';
import { SIDE_GAMES, type SideGameId } from '../data/sideGames.ts';
import { stopById, type StopId } from '../data/stops.ts';
import { GAME_HEIGHT, GAME_WIDTH, TILE_SIZE } from '../layout.ts';
import { advanceClock, clockText, fullWeekdayName, tintAt, weekdayName, type ClockState } from '../logic/clock.ts';
import { fitsBeforeBed, isFirstFriday, isPassOutTime, isSleepy } from '../logic/day.ts';
import {
    DIRECTIONS, directionBetween, findPath, isWalkable, neighbor, sameTile, type Direction, type Tile
} from '../logic/grid.ts';
import { isJobId, markHired, nextShopTalk, shopTalk } from '../logic/unlocks.ts';
import { hasRentRisen, rentAfter, shortDollars } from '../logic/rent.ts';
import { HOME_WINDOW, MAP_KEY } from '../map/files.ts';
import { interactableAt, readMap, withOnly, zoneLabelAt, type Interactable, type MapInfo, type TiledMap } from '../map/tiled.ts';
import { TILESET_NAME } from '../map/tileset.ts';
import { colorHex, colorNumber, type ColorName } from '../palette.ts';
import {
    applyCandyShopResult, applyNoodleShopResult, applyPizzaShopResult, applyResult, applySideGameResult, applySushiBarResult, isCandyShopResult, isMinigameResult, isNoodleShopResult,
    isPizzaShopResult, isSideGameResult, isSushiBarResult, payHandyman, playedToday, type CandyShopResult, type MinigameResult, type NoodleShopResult, type PizzaShopResult, type SideGameResult,
    type SushiBarResult
} from '../state/progress.ts';
import type { SaveData } from '../state/save.ts';
import { loadAccount } from '../state/account.ts';
import { saveGame } from '../state/saveSync.ts';
import { endDay as settleNight } from '../state/night.ts';
import { brokeRecord, watchForRecord } from '../state/records.ts';
import { currentSave, endShift, startSession, startShift } from '../state/session.ts';
import { SleepyBubble } from '../ui/SleepyBubble.ts';
import { addPixelText } from '../ui/text.ts';
import { playFallingAsleep } from './fallingAsleep.ts';
import { playGoingHome } from './goingHome.ts';
import { playMorning } from './morning.ts';
import type { UI } from './UI.ts';

interface OverworldData {
    result?: unknown;
    sideGameResult?: unknown;
    candyShopResult?: unknown;
    noodleShopResult?: unknown;
    sushiBarResult?: unknown;
    pizzaShopResult?: unknown;
    // True on the morning after a night.
    night?: boolean;
}

const STEP_MS = 200;
const SAVE_EVERY_GAME_MINUTES = 5;
const ACTION_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ'];
const FACING_KEY = 'overworldFacing';
// How many times the player has talked to each street NPC, by dialogue id, so their lines take turns.
const TALKS_KEY = 'overworldTalks';
const BUBBLE_SHOWN_KEY = 'sleepyBubbleShown';

// Characters are taller than a tile, so a head covers part of the tile above. The player and the NPCs share the
// `characters` band, where the one whose feet are lower on the screen draws in front. The player drops to
// `underDecor` on a tile that has decor (a tree canopy, a lamp head), to walk behind it.
const DEPTH = { ground: 0, buildings: 1, underDecor: 2, decor: 3, nameplates: 4, characters: 5, tint: 10, bubble: 11 };

const BOARDS: Record<string, { fill: ColorName; text: ColorName }> = {
    red: { fill: 'red', text: 'gold' },
    ink: { fill: 'ink', text: 'cream' },
    cream: { fill: 'whiteCream', text: 'brick' },
    pink: { fill: 'candyPinkDeep', text: 'whiteCream' },
    white: { fill: 'shingleBlack', text: 'white' },
    steam: { fill: 'white', text: 'steamOrange' },
    bizen: { fill: 'bizenBlack', text: 'bizenRed' }
};

export class Overworld extends Scene {
    private save!: SaveData;
    private info!: MapInfo;
    private map!: Tilemaps.Tilemap;
    private ui!: UI;
    private player!: GameObjects.Sprite;
    private tile!: Tile;
    private facing: Direction = 'down';
    private moving = false;
    private underDecor = false;
    private path: Tile[] = [];
    private target?: Interactable;
    private doorBumped = false;
    private clock!: ClockState;
    private minutesSinceSave = 0;
    private tint!: GameObjects.Rectangle;
    private keys!: Record<Direction, Input.Keyboard.Key[]>;
    private zone = '';
    private bubble!: SleepyBubble;
    // From going to bed or passing out until the player is back on the street: no walking, talking or clock.
    private dayOver = false;
    // In the morning the player stands right at the green door. It does nothing until they have stepped away from it.
    private justWokeUp = false;
    // The shift that just ended broke the all-time record.
    private newRecord = false;

    constructor() {
        super('Overworld');
    }

    create(data: OverworldData): void {
        this.resetState();
        endShift(this);
        this.save = currentSave(this);

        const result = isMinigameResult(data?.result) ? data.result : undefined;
        const sideGameResult = isSideGameResult(data?.sideGameResult) ? data.sideGameResult : undefined;
        if (result) {
            this.save = applyResult(this.save, result);
        }
        if (sideGameResult) {
            this.save = applySideGameResult(this.save, sideGameResult);
        }
        const candyShopResult = isCandyShopResult(data?.candyShopResult) ? data.candyShopResult : undefined;
        if (candyShopResult) {
            this.save = applyCandyShopResult(this.save, candyShopResult);
        }
        const noodleShopResult = isNoodleShopResult(data?.noodleShopResult) ? data.noodleShopResult : undefined;
        if (result || sideGameResult || candyShopResult) {
            startSession(this, this.save);
            saveGame(this.save);
        }
        if (noodleShopResult) {
            this.save = applyNoodleShopResult(this.save, noodleShopResult);
            startSession(this, this.save);
            saveGame(this.save);
        }

        const pizzaShopResult = isPizzaShopResult(data?.pizzaShopResult) ? data.pizzaShopResult : undefined;
        if (pizzaShopResult) {
            this.save = applyPizzaShopResult(this.save, pizzaShopResult);
            startSession(this, this.save);
            saveGame(this.save);
        }

        const sushiBarResult = isSushiBarResult(data?.sushiBarResult) ? data.sushiBarResult : undefined;
        if (sushiBarResult) {
            this.save = applySushiBarResult(this.save, sushiBarResult);
            startSession(this, this.save);
            saveGame(this.save);
        }

        this.newRecord = brokeRecord(this, this.save);

        // Read again each time the street opens, so the people with schedules (src/data/schedules.ts) come and go.
        const today = weekdayName(this.save.dayMinutes);
        this.info = withOnly(readMap(this.cache.tilemap.get(MAP_KEY).data as TiledMap), (key) => isInTown(key, today));
        this.drawMap();
        this.drawNameplates();
        this.drawNpcs();
        this.drawVehicles();

        this.tile = this.startTile();
        this.facing = (this.registry.get(FACING_KEY) as Direction | undefined) ?? 'down';
        this.player = this.add.sprite(...feetOf(this.tile), playerTextureKey(this.save.character), idleFrame(this.facing))
            .setOrigin(0.5, 1);
        this.underDecor = this.hasDecor(this.tile);
        this.sortPlayer();
        this.setUpCamera();

        this.tint = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0, 0).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.tint);
        this.clock = { dayMinutes: this.save.dayMinutes, carryMs: 0 };
        this.applyTint();
        this.bubble = new SleepyBubble(this, DEPTH.bubble, this.info.width * TILE_SIZE);
        // A new run and every morning open at the green door. The street stays hidden until the day card covers it.
        const isNewRun = !this.save.letterRead && this.save.lastPosition === null;
        if (isNewRun || data?.night) {
            this.dayOver = true;
            this.cameras.main.setVisible(false);
        }

        this.setUpInput();
        this.startUi(() => {
            this.updateZone(true);
            if (result) {
                this.showResultLine(result);
            }
            if (sideGameResult) {
                this.showSideGameResultLine(sideGameResult);
            }
            if (candyShopResult) {
                this.showShopPayLine('cocos', candyShopResult);
            }
            if (noodleShopResult) {
                this.showShopPayLine('steam', noodleShopResult);
            }
            if (pizzaShopResult) {
                this.showShopPayLine('baba', pizzaShopResult);
            }
            if (sushiBarResult) {
                this.showShopPayLine('bizen', sushiBarResult);
            }
            if (isNewRun) {
                this.wakeUp(() => this.showLetter());
            } else if (data?.night) {
                this.wakeUp(() => this.showMorningLetters());
            } else if (!this.save.letterRead && !this.ui.isBusy()) {
                this.showLetter();
            } else if (!this.ui.isBusy()) {
                // The page was closed before the player read them.
                this.showMorningLetters();
            }
        });
    }

    update(_time: number, deltaMs: number): void {
        if (this.dayOver || this.ui.isLetterOpen()) {
            return;
        }

        // Reading does not cost game time.
        if (!this.ui.isBusy()) {
            this.tickClock(deltaMs);
        }
        this.sortPlayer();
        this.updateBubble(deltaMs);

        if (this.moving || this.ui.isBusy() || this.checkTheHour()) {
            return;
        }

        if (this.ui.takeTouchAction()) {
            this.interactFacing();
            return;
        }

        const direction = this.heldDirection();
        if (direction) {
            this.path = [];
            this.target = undefined;
            this.tryStep(direction);
            return;
        }

        this.doorBumped = false;
        this.followPath();
    }

    private resetState(): void {
        this.moving = false;
        this.path = [];
        this.target = undefined;
        this.doorBumped = false;
        this.minutesSinceSave = 0;
        this.zone = '';
        this.dayOver = false;
        this.justWokeUp = false;
    }

    // Movement

    private heldDirection(): Direction | null {
        return DIRECTIONS.find((direction) => this.keys[direction].some((key) => key.isDown))
            ?? this.ui.touchDirection();
    }

    private tryStep(direction: Direction): void {
        this.face(direction);
        const next = neighbor(this.tile, direction);

        if (isWalkable(this.info.grid, next)) {
            this.doorBumped = false;
            this.walkTo(next);
            return;
        }

        this.standStill();

        // Walking into a door opens its dialogue, but only once until the player lets go or moves away.
        const item = interactableAt(this.info, next);
        if (item?.kind === 'door' && !this.doorBumped) {
            this.doorBumped = true;
            this.interact(item);
        }
    }

    private followPath(): void {
        const next = this.path.shift();

        if (!next) {
            this.arriveAtTarget();
            return;
        }

        this.face(directionBetween(this.tile, next));
        if (isWalkable(this.info.grid, next)) {
            this.walkTo(next);
        } else {
            this.path = [];
            this.target = undefined;
        }
    }

    private walkTo(next: Tile): void {
        const [x, y] = feetOf(next);

        this.moving = true;
        this.underDecor = this.hasDecor(this.tile) || this.hasDecor(next);
        this.player.anims.play(walkAnimationKey(this.save.character, this.facing), true);
        this.tweens.add({
            targets: this.player,
            x,
            y,
            duration: STEP_MS,
            onComplete: () => this.finishStep(next)
        });
    }

    private finishStep(next: Tile): void {
        this.tile = next;
        this.moving = false;
        this.underDecor = this.hasDecor(next);
        this.justWokeUp = this.justWokeUp && this.isAtHomeDoor();
        this.save.lastPosition = { x: next.col * TILE_SIZE, y: next.row * TILE_SIZE };
        saveGame(this.save);
        this.updateZone();

        if (this.path.length === 0 && !this.heldDirection()) {
            this.standStill();
            this.arriveAtTarget();
        }
    }

    private arriveAtTarget(): void {
        const target = this.target;
        this.target = undefined;

        if (target) {
            this.faceToward(target);
            this.interact(target);
        }
    }

    private face(direction: Direction): void {
        this.facing = direction;
        if (!this.moving) {
            this.player.setFrame(idleFrame(direction));
        }
    }

    private faceToward(item: Interactable): void {
        const direction = DIRECTIONS.find((d) => covers(item, neighbor(this.tile, d)));
        if (direction) {
            this.face(direction);
        }
    }

    private hasDecor(tile: Tile): boolean {
        return this.map.hasTileAt(tile.col, tile.row, 'decor') ?? false;
    }

    private sortPlayer(): void {
        this.player.setDepth(this.underDecor ? DEPTH.underDecor : this.characterDepth(this.player.y));
    }

    private characterDepth(feetY: number): number {
        return DEPTH.characters + feetY / (this.info.height * TILE_SIZE);
    }

    private standStill(): void {
        this.player.anims.stop();
        this.player.setFrame(idleFrame(this.facing));
    }

    // Tap-to-walk: walk to the tapped tile, or up to the tapped door, NPC, or sign and then talk to it.
    private readonly handleTap = (pointer: Input.Pointer, tappedObjects: GameObjects.GameObject[]): void => {
        if (tappedObjects.length > 0 || this.dayOver || this.ui.isBusy()) {
            return;
        }

        const tapped = { col: Math.floor(pointer.worldX / TILE_SIZE), row: Math.floor(pointer.worldY / TILE_SIZE) };
        const item = interactableAt(this.info, tapped);
        const path = findPath(this.info.grid, this.tile, item ? standingSpots(item) : [tapped]);

        if (path === null) {
            return;
        }

        this.path = path;
        this.target = item;
        if (!this.moving && path.length === 0) {
            this.arriveAtTarget();
        }
    };

    // Talking

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (event.repeat || this.dayOver || this.ui.isBusy() || this.moving) {
            return;
        }

        if (ACTION_KEYS.includes(event.code)) {
            this.interactFacing();
        } else if (event.code === 'Escape') {
            this.backToTitle();
        }
    };

    private interactFacing(): void {
        const item = interactableAt(this.info, neighbor(this.tile, this.facing));
        if (item) {
            this.interact(item);
        }
    }

    private interact(item: Interactable): void {
        if (item.stopId) {
            this.talkToStop(item.stopId);
            return;
        }
        if (item.sideGameId) {
            this.talkToSideGame(item.sideGameId);
            return;
        }

        if (item.home) {
            if (!this.justWokeUp) {
                this.offerBed(item);
            }
            return;
        }

        if (item.leaderboard) {
            this.leave();
            this.scene.start('Leaderboard', { returnTo: 'Overworld' });
            return;
        }

        const line = item.dialogueId ? LINES[item.dialogueId] : undefined;
        if (line && item.dialogueId) {
            // Each talk shows the next of their lines.
            const talks = (this.registry.get(TALKS_KEY) as Record<string, number> | undefined) ?? {};
            const count = talks[item.dialogueId] ?? 0;
            this.registry.set(TALKS_KEY, { ...talks, [item.dialogueId]: count + 1 });
            this.ui.showDialogue({ speaker: line.speaker, paragraphs: [fillNames(lineForTalk(line.text, count))] });
        }
    }

    private talkToStop(stopId: StopId): void {
        const script = STOP_SCRIPTS[stopId];
        const friday = isFirstFriday(this.clock.dayMinutes) ? FIRST_FRIDAY_LINES[stopId] : undefined;
        const greeting = friday ? [friday] : [];

        if (script.kind === 'stub') {
            this.ui.showDialogue({ speaker: script.speaker, paragraphs: [...greeting, ...script.text].map(fillNames) });
            return;
        }

        const talk = shopTalk(this.save.jobs, stopId, this.save.bestScores[stopId] !== undefined);
        if (!talk.open) {
            this.ui.showDialogue({ speaker: script.speaker, paragraphs: [...greeting, ...talk.paragraphs].map(fillNames) });
            return;
        }
        const sceneKey = stopById(stopId).minigame ?? '';
        if (stopId === 'mahaiwe' && this.hadTodaysTry(sceneKey)) {
            this.ui.showDialogue({ speaker: script.speaker, paragraphs: [PLAYED_TODAY.mahaiwe] });
            return;
        }
        if (!this.hasTimeFor(sceneKey)) {
            this.sayTooLate(script.speaker, isJobId(stopId));
            return;
        }
        if (talk.hiring && isJobId(stopId)) {
            this.save.jobs = markHired(this.save.jobs, stopId);
            saveGame(this.save);
        }

        this.offerGame(script, [...greeting, ...talk.paragraphs], () => {
            // The clock ran while the player was reading.
            if (this.hasTimeFor(sceneKey)) {
                this.startMinigame(stopId);
            } else {
                this.sayTooLate(script.speaker, isJobId(stopId));
            }
        });
    }

    // "again" once the player has a best score there.
    private talkToSideGame(sideGameId: SideGameId): void {
        const script = SIDE_GAME_SCRIPTS[sideGameId];
        const lines = this.save.sideBests[sideGameId] !== undefined ? script.again : script.intro;

        const sceneKey = SIDE_GAMES[sideGameId].scene;
        if (this.hadTodaysTry(sceneKey)) {
            this.ui.showDialogue({ speaker: script.speaker, paragraphs: [PLAYED_TODAY[sideGameId].replace('{next}', NEXT_VISIT[sideGameId]?.[weekdayName(this.clock.dayMinutes)] ?? '')] });
            return;
        }
        const sayTooLate = () => this.sayTooLate(script.speaker, false, script.tooLate);
        if (!this.hasTimeFor(sceneKey)) {
            sayTooLate();
            return;
        }

        this.offerGame(script, lines, () => {
            if (!this.hasTimeFor(sceneKey)) {
                sayTooLate();
                return;
            }
            this.leave();
            watchForRecord(this, sceneKey, this.save);
            startShift(this, sceneKey);
            this.scene.start(sceneKey);
        });
    }

    private offerGame(script: Omit<SideGameScript, 'endings'>, lines: string[], start: () => void): void {
        this.ui.showDialogue({
            speaker: script.speaker,
            paragraphs: lines.map(fillNames),
            choices: [
                { label: script.accept, onSelect: start },
                { label: script.decline, onSelect: () => script.declined && this.ui.showDialogue({ speaker: script.speaker, paragraphs: [script.declined] }) }
            ]
        });
    }

    private showResultLine(result: MinigameResult): void {
        const script = STOP_SCRIPTS[result.stopId];

        if (script.kind === 'playable') {
            // Only the Mahaiwe's line names its pay.
            const pay = shortDollars(CURTAIN_CALL_PAY);
            const good = result.passed || result.goodEarlier === true;
            const next = (result.finished || result.goodEarlier) && isJobId(result.stopId) ? nextShopTalk(this.save.jobs, result.stopId, good) : null;
            const lines = (next ?? (good ? script.win : script.lose)).map((line) => fillNames(line).replace('{pay}', pay));
            this.showAfterShift(script.speaker, lines);
        }
    }

    // Quitting gets no line, unless the pay so far is a record. Until the next shop has hired the player, the line points there. After that, the line at
    // Coco's, Steam, Baba Louie's and Bizen names the pay.
    private showShopPayLine(stopId: 'cocos' | 'steam' | 'baba' | 'bizen', result: CandyShopResult | NoodleShopResult | PizzaShopResult | SushiBarResult): void {
        const script = STOP_SCRIPTS[stopId];

        if (script.kind !== 'playable') {
            return;
        }
        if (result.finished) {
            const next = nextShopTalk(this.save.jobs, stopId, 'good' in result && result.good);
            const pay = `$${(result.payCents / 100).toFixed(2)}`;
            this.showAfterShift(script.speaker, (next ?? script.win).map((line) => fillNames(line).replace('{pay}', pay)));
        } else if (this.newRecord) {
            this.showAfterShift(script.speaker, []);
        }
    }

    // Quitting (a score of 0) gets no line.
    private showSideGameResultLine(result: SideGameResult): void {
        if (result.score === 0) {
            return;
        }

        const script = SIDE_GAME_SCRIPTS[result.sideGameId];
        const great = result.passed && result.score >= SIDE_GAMES[result.sideGameId].greatScore;
        const ending = great ? script.endings.great : result.passed ? script.endings.finished : script.endings.lost;

        this.showAfterShift(script.speaker, [ending.replace('{score}', String(result.score)).replace('{pay}', shortDollars(result.payCents))]);
    }

    private showAfterShift(speaker: string, paragraphs: string[]): void {
        this.ui.showDialogue({ speaker, paragraphs: this.newRecord ? [...RECORD_LINES, ...paragraphs] : paragraphs });
    }

    // Leaving the street

    private startMinigame(stopId: StopId): void {
        const sceneKey = stopById(stopId).minigame;
        if (!sceneKey) {
            return;
        }

        this.leave();
        watchForRecord(this, sceneKey, this.save);
        startShift(this, sceneKey);
        // Coco's and Scoop Stack start at the player's saved level there; the other games ignore it.
        // So do Steam, GB Eats and Bizen, and all five also get the progress toward the next level.
        this.scene.start(sceneKey, { stopId, ...this.savedLevel(stopId) });
    }

    // Where the player left off in the games with levels: the level, and the progress toward the next one.
    private savedLevel(stopId: StopId): { level?: number; progress?: number } {
        switch (stopId) {
            case 'soco':
                return { level: this.save.scoopLevel, progress: this.save.scoopGood };
            case 'cocos':
                return { level: this.save.candyLevel, progress: this.save.candyPerfects };
            case 'steam':
                return { level: this.save.noodleLevel, progress: this.save.noodlePerfects };
            case 'gbeats':
                return { level: this.save.breakfastLevel, progress: this.save.breakfastTips };
            case 'baba':
                return { level: this.save.pizzaLevel, progress: this.save.pizzaDelivered };
            case 'bizen':
                return { level: this.save.sushiLevel, progress: this.save.sushiPerfects };
            default:
                return {};
        }
    }

    backToTitle(): void {
        this.leave();
        this.scene.start('Title');
    }

    private leave(): void {
        this.save.dayMinutes = this.clock.dayMinutes;
        saveGame(this.save);
        this.registry.set(FACING_KEY, this.facing);
        this.input.keyboard?.off('keydown', this.handleKey);
        this.input.off('pointerdown', this.handleTap);
        this.scene.stop('UI');
    }

    // The end of the day

    private hadTodaysTry(sceneKey: string): boolean {
        return isMinigameKey(sceneKey) && isOnceADay(sceneKey) && playedToday(this.save, sceneKey);
    }

    private hasTimeFor(sceneKey: string): boolean {
        return fitsBeforeBed(this.clock.dayMinutes, shiftGameMinutes(sceneKey));
    }

    private sayTooLate(speaker: string, isShop: boolean, ownLine?: string): void {
        const usual = isShop ? BEDTIME.tooLate.shop : BEDTIME.tooLate.show;
        this.ui.showDialogue({ speaker, paragraphs: ownLine === undefined ? usual : [ownLine] });
    }

    // The bubble shows once a night. The registry remembers it, so coming back from a minigame does not repeat it.
    private updateBubble(deltaMs: number): void {
        if (!isSleepy(this.clock.dayMinutes)) {
            this.registry.set(BUBBLE_SHOWN_KEY, false);
            return;
        }
        if (this.registry.get(BUBBLE_SHOWN_KEY) === true) {
            return;
        }

        this.bubble.show(this.player.x, this.player.y, deltaMs);
        if (this.bubble.isDone) {
            this.registry.set(BUBBLE_SHOWN_KEY, true);
        }
    }

    // Late at night: the message on the first night, and passing out at 11:00 PM. True if one of them happened.
    private checkTheHour(): boolean {
        if (isPassOutTime(this.clock.dayMinutes)) {
            this.passOutHere();
            return true;
        }
        if (this.registry.get(BUBBLE_SHOWN_KEY) === true && !this.save.toldSleepy) {
            this.save.toldSleepy = true;
            saveGame(this.save);
            this.stopWalking();
            this.ui.showDialogue({ speaker: '', paragraphs: [BEDTIME.sleepy.join(' ')] });
            return true;
        }

        return false;
    }

    // On one of the tiles the green door opens from.
    private isAtHomeDoor(): boolean {
        return this.info.interactables.some((item) => item.home && standingSpots(item).some((spot) => sameTile(spot, this.tile)));
    }

    private offerBed(door: Interactable): void {
        const { speaker, text, accept, decline } = BEDTIME.home;

        this.ui.showDialogue({
            speaker,
            paragraphs: text,
            choices: [
                { label: accept, onSelect: () => this.goToBed(door) },
                { label: decline, onSelect: () => undefined }
            ]
        });
    }

    private goToBed(door: Interactable): void {
        this.endDay();
        this.face('up');
        this.player.setDepth(DEPTH.characters);
        playGoingHome(this, {
            player: this.player,
            doorX: door.centerX,
            doorstepY: (door.row + door.height) * TILE_SIZE,
            glass: { x: HOME_WINDOW.col * TILE_SIZE + 4, y: HOME_WINDOW.row * TILE_SIZE + 3, width: 8, height: 10 },
            doorDepth: DEPTH.nameplates,
            lightDepth: DEPTH.bubble,
            onDone: () => this.showDayEnd(false)
        });
    }

    // The player falls asleep where they stand.
    private passOutHere(): void {
        this.endDay();
        playFallingAsleep(this, {
            player: this.player,
            character: this.save.character,
            // Over the trees, so nothing hides the player.
            depth: this.characterDepth(this.player.y),
            bubbleDepth: DEPTH.bubble,
            onDone: () => this.showDayEnd(true)
        });
    }

    private endDay(): void {
        this.dayOver = true;
        this.stopWalking();
        this.bubble.hide();
        this.cameras.main.stopFollow();
    }

    private stopWalking(): void {
        this.path = [];
        this.target = undefined;
        this.standStill();
    }

    // The end-of-day screen, over the street. The save moves on first: closing the page there loses nothing.
    private showDayEnd(passedOut: boolean): void {
        this.leave();
        const { report, save } = settleNight(this.save, passedOut, rentAfter(this.save.weeksPaid, HOUSING));
        const evicted = report.rent.kind === 'evicted';
        const { col, row } = this.info.spawn;

        this.save = evicted ? save : { ...save, lastPosition: { x: col * TILE_SIZE, y: row * TILE_SIZE } };
        startSession(this, this.save);
        saveGame(this.save);
        this.registry.set(FACING_KEY, 'down');
        this.scene.launch('DayEnd', { report, morning: evicted ? {} : { night: true } });
    }

    // The first moments of a day: the day card, and the player coming out of the green door.
    private wakeUp(onDone: () => void): void {
        const door = this.info.interactables.find((item) => item.home);
        if (!door) {
            throw new Error('The map has no door to the apartment.');
        }

        this.justWokeUp = true;
        this.cameras.main.setVisible(true);
        playMorning(this, {
            ui: this.ui,
            weekday: fullWeekdayName(this.clock.dayMinutes),
            time: clockText(this.clock.dayMinutes).split(/\s+/)[1].replace('AM', ' AM'),
            player: this.player,
            character: this.save.character,
            doorX: door.centerX,
            doorstepY: (door.row + door.height) * TILE_SIZE,
            doorDepth: DEPTH.nameplates,
            onDone: () => {
                this.dayOver = false;
                this.followPlayer();
                onDone();
            }
        });
    }

    // The letters waiting this morning, one after the other: the handyman's, then the landlord's about the rent going up.
    private showMorningLetters(): void {
        if (this.save.handymanBill) {
            this.showHandymanLetter(() => this.showMorningLetters());
        } else if (hasRentRisen(this.save.weeksPaid, HOUSING) && !this.save.riseLetterRead) {
            this.showRiseLetter();
        }
    }

    private showRiseLetter(): void {
        const { weeklyRentCents, risenRentCents } = HOUSING;
        const lines = RENT_SCRIPT.riseLetter.map((line) =>
            line.replace('{rise}', shortDollars(risenRentCents - weeklyRentCents)).replace('{rent}', shortDollars(risenRentCents)));

        this.ui.showLetter({ lines, button: '[A] GET TO WORK', from: 'landlord' }, () => {
            this.save.riseLetterRead = true;
            saveGame(this.save);
        });
    }

    // After the first night on the street: the handyman's letter, then his fee coming off the player's money. The save
    // pays as the letter closes, so closing the page during the bill changes nothing.
    private showHandymanLetter(onDone: () => void): void {
        const bill = this.save.handymanBill;
        if (!bill) {
            return;
        }

        this.ui.showLetter({ lines: HANDYMAN_LETTER, button: '[A] UH OH', from: 'handyman' }, () => {
            const before = this.save.tips;
            this.save = payHandyman(this.save);
            startSession(this, this.save);
            saveGame(this.save);
            this.ui.showHandymanFee({ ...bill, share: DAY.passOutShare, fromCents: before, toCents: this.save.tips }, onDone);
        });
    }

    // The clock stands still until the player has read it.
    private showLetter(): void {
        const username = loadAccount()?.username ?? '';
        // Usernames are in capitals; a letter is not.
        const name = username && ` ${username.replace(/\w+/g, (word) => word[0] + word.slice(1).toLowerCase())}`;
        const lines = RENT_SCRIPT.letter.map((line) =>
            line.replace('{name}', name).replace('{rent}', shortDollars(HOUSING.weeklyRentCents)));

        this.ui.showLetter({ lines, button: '[A] GET TO WORK', from: 'landlord' }, () => {
            this.save.letterRead = true;
            saveGame(this.save);
        });
    }

    // Clock and street name

    private tickClock(deltaMs: number): void {
        const next = advanceClock(this.clock, deltaMs);

        if (next.dayMinutes !== this.clock.dayMinutes) {
            this.save.dayMinutes = next.dayMinutes;
            this.minutesSinceSave += next.dayMinutes - this.clock.dayMinutes;
            if (this.minutesSinceSave >= SAVE_EVERY_GAME_MINUTES) {
                this.minutesSinceSave = 0;
                saveGame(this.save);
            }
        }

        this.clock = next;
        this.applyTint();
    }

    private applyTint(): void {
        const { color, alpha } = tintAt(this.clock.dayMinutes);
        this.tint.setFillStyle(color, alpha);
    }

    private updateZone(force = false): void {
        const zone = zoneLabelAt(this.info, this.tile);

        if (force || zone !== this.zone) {
            this.zone = zone;
            this.ui.setLocation(zone);
        }
    }

    // Setup

    private startTile(): Tile {
        const saved = this.save.lastPosition;

        if (saved) {
            const tile = { col: Math.floor(saved.x / TILE_SIZE), row: Math.floor(saved.y / TILE_SIZE) };
            if (isWalkable(this.info.grid, tile)) {
                return tile;
            }
        }

        return this.info.spawn;
    }

    private drawMap(): void {
        const map = this.make.tilemap({ key: MAP_KEY });
        const tileset = map.addTilesetImage(TILESET_NAME, TEXTURES.tiles);

        if (!tileset) {
            throw new Error(`The map has no tileset named "${TILESET_NAME}".`);
        }

        map.createLayer('ground', tileset)?.setDepth(DEPTH.ground);
        map.createLayer('buildings', tileset)?.setDepth(DEPTH.buildings);
        map.createLayer('decor', tileset)?.setDepth(DEPTH.decor);
        this.map = map;
    }

    private drawNameplates(): void {
        for (const plate of this.info.nameplates) {
            const colors = BOARDS[plate.board] ?? BOARDS.ink;

            this.add.rectangle(plate.x, plate.y, plate.width, plate.height, colorNumber('ink')).setOrigin(0).setDepth(DEPTH.nameplates);
            this.add.rectangle(plate.x + 1, plate.y + 1, plate.width - 2, plate.height - 2, colorNumber(colors.fill))
                .setOrigin(0)
                .setDepth(DEPTH.nameplates);
            addPixelText(this, plate.x + 4, plate.y + 2, stopById(plate.stopId).sign, colors.text).setDepth(DEPTH.nameplates);
        }
    }

    // Shopkeepers stand in the middle of their doorway; other NPCs stand on their own tile.
    // Each one is centered on the tile with its feet on the tile's bottom row, so its head covers part of the tile
    // above, and Jack, who is wider, hangs over the sides.
    private drawNpcs(): void {
        for (const item of this.info.interactables) {
            if (!item.npc || !this.textures.exists(item.npc)) {
                continue;
            }

            // Jack's PNG holds two frames; he shows the first.
            const frame = item.npc === JACK.key ? 0 : undefined;
            const y = (item.row + item.height) * TILE_SIZE + (item.drawOffsetY ?? 0);
            const x = item.centerX + (item.drawOffsetX ?? 0);
            this.add.image(x, y, item.npc, frame).setOrigin(0.5, 1).setDepth(this.characterDepth(y));
        }
    }

    // Sorted with the characters by its wheels, so the player on the sidewalk is partly hidden behind them.
    private drawVehicles(): void {
        for (const { key, col, row, width, height } of this.info.vehicles) {
            const y = (row + height) * TILE_SIZE;
            this.add.image((col + width / 2) * TILE_SIZE, y, key).setOrigin(0.5, 1).setDepth(this.characterDepth(y));
        }
    }

    private setUpCamera(): void {
        const camera = this.cameras.main;

        camera.setBounds(0, 0, this.info.width * TILE_SIZE, this.info.height * TILE_SIZE);
        this.followPlayer();
        camera.setBackgroundColor(colorHex('ink'));
    }

    private followPlayer(): void {
        this.cameras.main.startFollow(this.player, true).setFollowOffset(0, TILE_SIZE / 2);
    }

    private setUpInput(): void {
        const keyboard = this.input.keyboard;
        const keysFor = (...codes: string[]) =>
            codes.map((code) => keyboard?.addKey(code)).filter((key): key is Input.Keyboard.Key => key !== undefined);

        this.keys = {
            up: keysFor('UP', 'W'),
            down: keysFor('DOWN', 'S'),
            left: keysFor('LEFT', 'A'),
            right: keysFor('RIGHT', 'D')
        };

        keyboard?.on('keydown', this.handleKey);
        this.input.on('pointerdown', this.handleTap);
    }

    private startUi(onReady: () => void): void {
        this.ui = this.scene.get('UI') as UI;
        this.ui.events.once('create', onReady);
        this.scene.launch('UI');
    }
}

// The bottom middle of a tile, where a character's feet go (characters use origin 0.5, 1).
function feetOf(tile: Tile): [number, number] {
    return [(tile.col + 0.5) * TILE_SIZE, (tile.row + 1) * TILE_SIZE];
}

function covers(item: Interactable, tile: Tile): boolean {
    return tile.col >= item.col && tile.col < item.col + item.width
        && tile.row >= item.row && tile.row < item.row + item.height;
}

// Where the player can stand to talk: in front of a door (it faces south), or next to anything else.
function standingSpots(item: Interactable): Tile[] {
    const spots: Tile[] = [];

    for (let col = item.col; col < item.col + item.width; col++) {
        if (item.kind === 'door') {
            spots.push({ col, row: item.row + item.height });
            continue;
        }
        for (let row = item.row; row < item.row + item.height; row++) {
            for (const direction of DIRECTIONS) {
                const spot = neighbor({ col, row }, direction);
                if (!covers(item, spot) && !spots.some((s) => sameTile(s, spot))) {
                    spots.push(spot);
                }
            }
        }
    }

    return spots;
}
