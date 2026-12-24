// The short scene when the player is still on the street at 11:00 PM: their eyes droop, they sway, tip over, and sleep
// on the ground with "Z"s floating up. A tap or a key skips to the end.
import type { GameObjects, Scene } from 'phaser';
import { CHARACTER_HEIGHT, CHARACTER_WIDTH, PLAYER_EYES, idleFrame, playerTextureKey } from '../art/people.ts';
import type { CharacterId } from '../data/characters.ts';
import { colorHex, colorNumber } from '../palette.ts';
import { addPixelText } from '../ui/text.ts';

export interface FallingAsleep {
    player: GameObjects.Sprite;
    character: CharacterId;
    depth: number;
    // Above the night tint.
    bubbleDepth: number;
    onDone: () => void;
}

// Each blink lasts longer than the one before; the last one stays shut.
const EYES_SHUT = [[350, 500], [800, 1100], [1400, Infinity]];
const SWAY_FROM = 1100;
const SWAY_STEP_MS = 170;
const SWAY = [0, 1, 1, 0, -1, -1, 0, 1, 2, 2];
const FALL_AT = SWAY_FROM + SWAY.length * SWAY_STEP_MS;
// The fall, a few drawn steps like the rest of the pixel art: the angle, and how far the feet have slid left.
const FALL = [[20, 1], [50, 5], [75, 9], [90, 12]];
const FALL_STEP_MS = 70;
const LANDED_AT = FALL_AT + FALL.length * FALL_STEP_MS;
const DUST_MS = 350;
const Z_FROM = LANDED_AT + 500;
const Z_EVERY_MS = 550;
const Z_MS = 1600;
const ZS = 4;
const DONE_AT = Z_FROM + (ZS - 1) * Z_EVERY_MS + Z_MS;

// The front-facing player with his eyes shut, made once from his own sprite: each eye becomes a flat line.
// `lying` turns him on his back, with his head to the right, and leaves out the shadow under his feet.
function asleepTexture(scene: Scene, character: CharacterId, lying: boolean): string {
    const key = `${playerTextureKey(character)}-${lying ? 'lying' : 'asleep'}`;
    if (scene.textures.exists(key)) {
        return key;
    }

    const [width, height] = lying ? [CHARACTER_HEIGHT, CHARACTER_WIDTH] : [CHARACTER_WIDTH, CHARACTER_HEIGHT];
    const texture = scene.textures.createCanvas(key, width, height);
    if (!texture) {
        throw new Error(`Could not make the texture ${key}.`);
    }

    const frame = scene.textures.getFrame(playerTextureKey(character), idleFrame('down'));
    const context = texture.context;
    if (lying) {
        context.setTransform(0, 1, -1, 0, CHARACTER_HEIGHT, 0);
    }
    // Row 23 is the shoe soles and the shadow, so a lying player keeps only the 23 rows above it.
    const rows = lying ? CHARACTER_HEIGHT - 1 : CHARACTER_HEIGHT;
    context.drawImage(
        frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, CHARACTER_WIDTH, rows, 0, 0, CHARACTER_WIDTH, rows
    );
    for (const [x, y] of PLAYER_EYES[character]) {
        context.fillStyle = colorHex('bark');
        context.fillRect(x < CHARACTER_WIDTH / 2 ? x - 1 : x, y, 2, 1);
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    texture.refresh();

    return key;
}

export function playFallingAsleep(scene: Scene, { player, character, depth, bubbleDepth, onDone }: FallingAsleep): void {
    const { x, y } = player;
    const awake = playerTextureKey(character);
    const standing = asleepTexture(scene, character, false);
    const lying = asleepTexture(scene, character, true);
    const ground = scene.add.graphics().setDepth(depth - 0.001);
    const zs = Array.from({ length: ZS }, () => {
        const shadow = addPixelText(scene, 0, 0, 'Z', 'ink').setDepth(bubbleDepth).setVisible(false);
        const letter = addPixelText(scene, 0, 0, 'Z', 'whiteCream').setDepth(bubbleDepth).setVisible(false);

        return [shadow, letter];
    });
    let elapsedMs = 0;
    let done = false;

    const finish = () => {
        if (done) {
            return;
        }
        done = true;
        scene.events.off('update', step);
        scene.input.off('pointerdown', finish);
        scene.input.keyboard?.off('keydown', finish);
        lieDown();
        onDone();
    };
    const lieDown = () => player.setTexture(lying).setOrigin(0.5, 1).setAngle(0).setPosition(x, y);

    const drawGround = () => {
        const t = (elapsedMs - LANDED_AT) / DUST_MS;
        ground.clear().fillStyle(colorNumber('ink'), 0.25).fillRect(x - 12, y - 2, 24, 3);
        if (t < 1) {
            ground.fillStyle(colorNumber('parchment'), 0.8 * (1 - t));
            for (const side of [-1, 1]) {
                const reach = Math.round(side * (11 + 7 * t));
                ground.fillRect(x + reach - 2, y - 3 - Math.round(3 * t), 4, 3).fillRect(x + reach + side * 4 - 1, y - 1, 2, 2);
            }
        }
    };
    // They drift up and to the right from his head, swaying a little.
    const drawZs = () => zs.forEach((pair, i) => {
        const t = (elapsedMs - Z_FROM - i * Z_EVERY_MS) / Z_MS;
        const left = Math.round(x + 8 + 10 * t + 2 * Math.sin(t * 9));
        const top = Math.round(y - 22 - 26 * t);
        pair.forEach((one, j) => one
            .setVisible(t > 0 && t < 1)
            .setAlpha(t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3))
            .setPosition(left + 1 - j, top + 1 - j));
    });

    const step = (_time: number, deltaMs: number) => {
        elapsedMs += deltaMs;
        if (elapsedMs >= DONE_AT) {
            finish();
            return;
        }

        if (elapsedMs >= LANDED_AT) {
            lieDown();
            // One small bounce as he lands.
            player.setY(y - (elapsedMs - LANDED_AT < 80 ? 2 : 0));
            drawGround();
            drawZs();
        } else if (elapsedMs >= FALL_AT) {
            const [angle, slide] = FALL[Math.floor((elapsedMs - FALL_AT) / FALL_STEP_MS)];
            player.setTexture(standing).setAngle(angle).setPosition(x - slide, y - Math.round(slide / 2));
        } else {
            const shut = EYES_SHUT.some(([from, to]) => elapsedMs >= from && elapsedMs < to);
            const sway = elapsedMs < SWAY_FROM ? 0 : SWAY[Math.floor((elapsedMs - SWAY_FROM) / SWAY_STEP_MS)];
            if (shut) {
                player.setTexture(standing);
            } else {
                player.setTexture(awake, idleFrame('down'));
            }
            // His feet stay where they are.
            player.setAngle(sway * 4).setPosition(x, y);
        }
    };

    player.anims.stop();
    player.setTexture(awake, idleFrame('down')).setDepth(depth);
    scene.events.on('update', step);
    scene.events.once('shutdown', () => scene.events.off('update', step));
    // Not at once, so a key that was held for walking does not skip the scene.
    scene.time.delayedCall(400, () => {
        if (!done) {
            scene.input.on('pointerdown', finish);
            scene.input.keyboard?.on('keydown', finish);
        }
    });
}
