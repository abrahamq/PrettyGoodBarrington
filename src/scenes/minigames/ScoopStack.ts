// Scoop Stack, the SoCo Creamery minigame (docs/mocks/SoCo.dc.html). The rules live in src/logic/scoopStack.ts;
// this scene draws the current state every frame and passes on input.
// Pick a flavor: tap its row on the flavor board, or press Up, Down, W, S, or 1-4.
// Drop: tap anywhere else, tap [A] DROP, or press Space, Enter, Z, or A.
// Quit: tap [B] QUIT, or press Escape, Backspace, X, or B. Quitting earns no stamp.
import { Scene, type GameObjects, type Input } from 'phaser';
import { FLAVOR_BOARD } from '../../art/scoopShop.ts';
import { SCOOP_TEXTURES, TEXTURES } from '../../art/textures.ts';
import type { StopId } from '../../data/stops.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../../layout.ts';
import {
    SCOOP_STACK, dropScoop, landingY, newScoopStack, randomOrder, scoopOffsets, scoreFor, selectFlavor, stepFlavor,
    timeLeftMs, updateScoopStack, wantedFlavor, wobbleFraction, wobbleLevel, type Flavor, type LossReason,
    type ScoopStackState, type WobbleLevel
} from '../../logic/scoopStack.ts';
import { colorNumber } from '../../palette.ts';
import type { MinigameResult } from '../../state/progress.ts';
import { Button } from '../../ui/Button.ts';
import { showBanner } from '../../ui/Banner.ts';
import { Panel } from '../../ui/Panel.ts';
import { ProgressBar } from '../../ui/ProgressBar.ts';
import { addPixelText, centeredX, pixelTextWidth } from '../../ui/text.ts';

interface ScoopStackData {
    stopId?: StopId;
}

// The mockup puts the cone between the two lamps, right of the HUD panels.
const CONE_X = 275;
const CONE_LEFT = CONE_X - 13;
const SCOOP_LEFT = CONE_X - SCOOP_STACK.scoopWidth / 2;
// A scoop's sprite starts 14px above its bottom edge; its drips hang 3px lower, over the scoop below.
const SCOOP_RISE = 14;
const COUNTER_TOP_Y = 194;
const MAX_FRAME_MS = 100;
const END_DELAY_MS = 1800;
const LOW_TIME_MS = 5000;
// Between the lamps and the top of a full stack, so the finished cone stays in view.
const BANNER_TOP = 44;
const DROP_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ', 'KeyA'];
const QUIT_KEYS = ['Escape', 'Backspace', 'KeyX', 'KeyB'];
const STEP_KEYS: Record<string, 1 | -1> = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 };
const FLAVOR_KEYS: Record<string, Flavor> = Object.fromEntries(
    SCOOP_STACK.flavors.flatMap((flavor, i) => [[`Digit${i + 1}`, flavor], [`Numpad${i + 1}`, flavor]])
);
// A row of the flavor board, around its swatch: the chalk box, and the bigger area that takes a tap.
const ROW_BOX = { x: -4, y: -3, width: 104, height: 14 };
const ROW_TAP = { x: 360, y: -5, width: 108, height: 18 };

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
const TIP = { x: MARGIN_X, y: GAME_HEIGHT - MARGIN_Y - 35, width: 235, height: 35 };
const DROP_BUTTON = { x: GAME_WIDTH - MARGIN_X - 88, y: GAME_HEIGHT - MARGIN_Y - 30, width: 88, height: 30 };
const QUIT_BUTTON = { x: DROP_BUTTON.x - 6 - 80, y: GAME_HEIGHT - MARGIN_Y - 26, width: 80, height: 26 };
const COUNT_WIDTH = pixelTextWidth('0/0', 16);

const FLAVOR_NAMES: Record<Flavor, string> = {
    vanilla: 'VANILLA',
    darkChoc: 'DARK CHOC',
    strawberry: 'STRAWBERRY',
    mintChip: 'MINT CHIP'
};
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
    time: "TIME'S UP!",
    wrongFlavor: 'WRONG FLAVOR!'
};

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

export class ScoopStack extends Scene {
    private state!: ScoopStackState;
    private stopId: StopId = 'soco';
    private ended = false;
    private stackSprites: GameObjects.Image[] = [];
    private sliding!: GameObjects.Image;
    private falling!: GameObjects.Image;
    private flavorBox!: GameObjects.Graphics;
    private guide!: GameObjects.Graphics;
    private timeBar!: ProgressBar;
    private countText!: GameObjects.Text;
    private marker!: GameObjects.Rectangle;
    private orderArrow!: GameObjects.Graphics;
    private wantedText!: GameObjects.Text;
    private nextText!: GameObjects.Text;
    private tipText!: GameObjects.Text;

    constructor() {
        super('ScoopStack');
    }

    create(data: ScoopStackData): void {
        this.stopId = data?.stopId ?? 'soco';
        this.state = newScoopStack(randomOrder());
        this.ended = false;
        this.stackSprites = [];

        this.add.image(0, 0, TEXTURES.socoBackground).setOrigin(0);
        this.addFlavorBoard();
        this.guide = this.add.graphics().setDepth(DEPTH.guide);
        this.add.image(CONE_LEFT, SCOOP_STACK.coneTopY, TEXTURES.cone).setOrigin(0).setDepth(DEPTH.cone);

        this.falling = this.add.image(0, 0, SCOOP_TEXTURES.vanilla).setOrigin(0).setDepth(DEPTH.moving).setVisible(false);
        this.sliding = this.add.image(0, 0, SCOOP_TEXTURES.vanilla).setOrigin(0).setDepth(DEPTH.moving);

        this.addTitlePanel();
        this.addStackPanel();
        this.addTipPanel();
        new Button(this, QUIT_BUTTON.x, QUIT_BUTTON.y, QUIT_BUTTON.width, QUIT_BUTTON.height, '[B] QUIT', 'secondary', () => this.quit());
        new Button(this, DROP_BUTTON.x, DROP_BUTTON.y, DROP_BUTTON.width, DROP_BUTTON.height, '[A] DROP', 'primary', () => this.drop());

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

        this.state = updateScoopStack(this.state, Math.min(deltaMs, MAX_FRAME_MS));
        this.render();

        if (this.state.status !== 'playing') {
            this.end();
        }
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
        this.change(dropScoop);
    }

    private change(action: (state: ScoopStackState) => ScoopStackState): void {
        if (!this.ended) {
            this.state = action(this.state);
        }
    }

    private quit(): void {
        if (!this.ended) {
            this.ended = true;
            this.finish({ stopId: this.stopId, passed: false, score: 0 });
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
        this.stackSprites.forEach((sprite, i) => {
            placeScoop(sprite, offsets[i], SCOOP_STACK.coneTopY - i * SCOOP_STACK.scoopStep);
        });

        const sliding = state.status === 'playing' && !state.falling;
        this.sliding.setTexture(SCOOP_TEXTURES[state.selected]);
        placeScoop(this.sliding, state.slideX, SCOOP_STACK.slideY);
        this.sliding.setVisible(sliding);
        this.drawGuide(sliding);

        this.falling.setVisible(state.falling !== null);
        if (state.falling) {
            this.falling.setTexture(SCOOP_TEXTURES[state.falling.flavor]);
            placeScoop(this.falling, state.falling.x, state.falling.y);
        }

        const timeLeft = timeLeftMs(state);
        this.timeBar.setFraction(timeLeft / SCOOP_STACK.timeLimitMs);
        this.timeBar.setColor(timeLeft < LOW_TIME_MS ? 'red' : 'teal');

        this.countText.setText(`${state.stack.length}/${SCOOP_STACK.goal}`);
        this.flavorBox.y = FLAVOR_BOARD.rowY[state.selected];
        this.marker.x = METER.x + 1 + Math.round(wobbleFraction(state) * (METER.width - 2)) - 1;

        // Once the round is over, keep the last "wants" and tip instead of naming a scoop that will never come.
        if (state.status === 'playing' && wanted) {
            const middleY = ORDER_CONE.topY - state.stack.length * SCOOP_STACK.scoopStep - SCOOP_MIDDLE;

            this.orderArrow.y = middleY;
            this.wantedText.setText(FLAVOR_NAMES[wanted]).setY(middleY - 4);
            this.nextText.setText(`WANTS: ${FLAVOR_NAMES[wanted]}`);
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

    // The names on the board, a tap area on each row, and a chalk box around the row of the picked flavor.
    private addFlavorBoard(): void {
        const board = FLAVOR_BOARD;

        addPixelText(this, centeredX('FLAVORS', board.titleCenterX), board.titleY, 'FLAVORS', 'gold');
        for (const flavor of SCOOP_STACK.flavors) {
            addPixelText(this, board.nameX, board.rowY[flavor], FLAVOR_NAMES[flavor], 'cream');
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

    private addTitlePanel(): void {
        const x = TITLE.x + PADDING;
        const barX = x + pixelTextWidth('TIME ');

        new Panel(this, TITLE.x, TITLE.y, TITLE.width, TITLE.height, { shadow: true }).setDepth(DEPTH.hud);
        addPixelText(this, x, TITLE.y + 8, 'SCOOP STACK', 'ink').setDepth(DEPTH.hud);
        addPixelText(this, x, TITLE.y + 20, 'SOCO CREAMERY', 'wood').setDepth(DEPTH.hud);
        addPixelText(this, x, TITLE.y + 33, 'TIME', 'ink').setDepth(DEPTH.hud);
        this.timeBar = new ProgressBar(this, barX, TITLE.y + 33, TITLE.x + TITLE.width - PADDING - barX, 8, 'teal').setDepth(DEPTH.hud);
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
        this.state.order.forEach((flavor, i) => {
            this.add.image(x - SCOOP_STACK.scoopWidth / 2, topY - i * SCOOP_STACK.scoopStep - SCOOP_RISE, SCOOP_TEXTURES[flavor])
                .setOrigin(0)
                .setDepth(DEPTH.hud);
        });

        this.orderArrow = this.add.graphics({ x: ORDER_ARROW_X }).setDepth(DEPTH.hud);
        this.orderArrow.fillStyle(colorNumber('brick'));
        for (let column = 0; column < 4; column++) {
            this.orderArrow.fillRect(column, -column, 1, 2 * column + 1);
        }
        this.wantedText = addPixelText(this, ORDER_ARROW_X + 8, 0, '', 'brick').setDepth(DEPTH.hud);
    }

    // Safe (mint) for the first half, warn (amber) for the next 30%, danger (red) for the last 20%.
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

    private end(): void {
        this.ended = true;
        const state = this.state;
        const passed = state.status === 'won';

        if (state.lossReason === 'spill') {
            this.showSpill();
        } else if (state.lossReason === 'topple') {
            this.showTopple();
        }

        showBanner(this, CONE_X, BANNER_TOP, ENDINGS[state.lossReason ?? 'won'], `SCORE ${scoreFor(state)}`);
        this.time.delayedCall(END_DELAY_MS, () => this.finish({ stopId: this.stopId, passed, score: scoreFor(state) }));
    }

    // The missed scoop keeps falling past the stack and lands on the counter, beside the cone.
    private showSpill(): void {
        const { x, flavor } = this.state.spilled ?? { x: 0, flavor: this.state.selected };

        this.falling.setVisible(true);
        this.falling.setTexture(SCOOP_TEXTURES[flavor]);
        placeScoop(this.falling, x, landingY(this.state));
        this.tweens.add({ targets: this.falling, x: this.falling.x + Math.sign(x || 1) * 21, y: COUNTER_TOP_Y - SCOOP_RISE, duration: 450 });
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
