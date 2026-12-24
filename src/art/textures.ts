// Draws the placeholder art at startup and stores it as textures under stable keys.
// If a real image was already loaded under the same key, the real one wins and the placeholder is skipped.
// Keys, sizes, and layouts are listed in public/assets/README.md.
import type { GameObjects, Scene } from 'phaser';
import type { DayIcon } from '../state/night.ts';
import { DAY_ICONS } from './dayEnd.ts';
import { TILESET_HEIGHT, TILESET_NAME, TILESET_WIDTH, drawTileset } from '../map/tileset.ts';
import { drawLayers, graphicsTarget, type Layer } from './paint.ts';
import { PICKUP_ICONS, PICKUP_SPRITES, PUP, PUP_TEXTURE, type PickupId } from './pizzaShop.ts';
import { BASEMENT, BIG_CRACK, JOINT, JOINT_HEIGHT, JOINT_WIDTH, SMALL_CRACK, TAPED_JOINT, WRENCH, WRENCH_ART } from './pipes.ts';
import {
    CHARACTER_HEIGHT, CHARACTER_WIDTH, NPC_KEYS, PLAYER_FRAMES_PER_ROW, PLAYER_ROWS, PLAYER_SHEET_HEIGHT, PLAYER_SHEET_WIDTH,
    drawNpc, drawPlayerSheet, playerTextureKey, walkAnimationKey
} from './people.ts';
import { CHARACTER_IDS } from '../data/characters.ts';
import type { CandyId } from '../data/candyShop.ts';
import type { IngredientId } from '../data/noodleShop.ts';
import { FILLINGS, type FillingId } from '../data/sushiBar.ts';
import type { Flavor } from '../logic/scoopStack.ts';
import { BREAKFAST_SPRITES, KITCHEN_BACKDROP, type BreakfastSpriteName } from './breakfast.ts';
import { BAG_HEIGHT, BAG_WIDTH, CANDY_ART, CANDY_BAG, CANDY_SHOP_BACKGROUND, CANDY_SIZE } from './candyShop.ts';
import { CLIPPERS, CLIPPERS_SIZE, LAWN_BACKGROUND } from './hedge.ts';
import { LANE_COLORS, LANE_SHADES, SPARKLE, STAGE_BACKGROUND, STAGE_VALANCE, STAGE_VALANCE_HEIGHT, arrow } from './stage.ts';
import { BOWL, INGREDIENT_ART, JUG, NOODLE_SHOP_BACKGROUND } from './noodleShop.ts';
import { CONE, SCOOPS, SHOP_BACKGROUND } from './scoopShop.ts';
import { discPath, rectPath } from './svgPath.ts';
import { BOOK_ICON, FILLING_HEIGHT, FILLING_WIDTH, KNIFE, paintBookIcon, paintFilling, paintKnife, paintSushiBar } from './sushiBar.ts';
import { TITLE_BACKGROUND } from './titleBackground.ts';

export const TEXTURES = {
    titleBackground: 'title-bg',
    panel: 'ui-panel',
    cursor: 'ui-cursor',
    pickArrow: 'ui-pick-arrow',
    stickBase: 'ui-stick-base',
    stickKnob: 'ui-stick-knob',
    more: 'ui-more',
    tiles: TILESET_NAME,
    socoBackground: 'soco-bg',
    cone: 'cone',
    kitchenBackground: 'br-kitchen',
    stageBackground: 'stage-bg',
    stageValance: 'stage-valance',
    targetOff: 'arrow-off',
    targetLit: 'arrow-lit',
    sparkle: 'sparkle',
    lawnBackground: 'lawn-bg',
    clippers: 'clippers',
    candyShopBackground: 'cocos-bg',
    candyBag: 'candy-bag',
    noodleShopBackground: 'steam-bg',
    noodleBowl: 'steam-bowl',
    noodleJug: 'steam-jug',
    sushiBarBackground: 'bizen-bg',
    recipeBook: 'bizen-book',
    sushiKnife: 'bizen-knife',
    basement: 'pipes-bg',
    pipeJoint: 'pipes-joint',
    pipeTapedJoint: 'pipes-joint-taped',
    pipeSmallCrack: 'pipes-crack-small',
    pipeBigCrack: 'pipes-crack-big',
    wrench: 'pipes-wrench'
} as const;

// Each icon on the end-of-day screen, with a second frame if it moves.
export const DAY_ICON_TEXTURES: Record<DayIcon, [string, string?]> = {
    cone: ['day-cone'],
    lollipop: ['day-lollipop'],
    bowl: ['day-bowl', 'day-bowlSway'],
    friedEgg: ['day-friedEgg'],
    sushi: ['day-sushi'],
    clippers: [TEXTURES.clippers],
    note: ['day-note'],
    wrench: ['day-wrench'],
    pizza: ['day-pizza'],
    roadCone: ['day-roadCone']
};

// Breakfast Rush sprites, one texture per prototype sprite: 'br-egg_easy', 'br-plate', and so on.
export function breakfastTexture(name: BreakfastSpriteName): string {
    return `br-${name}`;
}

// One 12x12 sprite per candy, for the order bubble, the throw into the bag, and the result rows.
export const CANDY_TEXTURES = Object.fromEntries(
    Object.keys(CANDY_ART).map((id) => [id, `candy-${id}`])
) as Record<CandyId, string>;

// One 16x16 sprite per Steam ingredient, for the ticket, the row over the bowl, and the bowl itself.
export const INGREDIENT_TEXTURES = Object.fromEntries(
    Object.keys(INGREDIENT_ART).map((id) => [id, `steam-${id}`])
) as Record<IngredientId, string>;

// One 32x24 sprite per filling at Bizen, for the trays and the recipe book.
export const FILLING_TEXTURES = Object.fromEntries(
    FILLINGS.map((id) => [id, `bizen-${id}`])
) as Record<FillingId, string>;

// Doggone Pizza: each topping and the crust, as an 11-pixel icon and as a 13-pixel sprite with a cream line around it.
export const PIZZA_ICON_TEXTURES = Object.fromEntries(
    Object.keys(PICKUP_ICONS).map((id) => [id, `pizza-icon-${id}`])
) as Record<PickupId, string>;
export const PIZZA_PICKUP_TEXTURES = Object.fromEntries(
    Object.keys(PICKUP_SPRITES).map((id) => [id, `pizza-${id}`])
) as Record<PickupId, string>;

// One note color per lane: left, down, up, right.
export const NOTE_TEXTURES = ['note-left', 'note-down', 'note-up', 'note-right'];

export const SCOOP_TEXTURES: Record<Flavor, string> = {
    vanilla: 'scoop-vanilla',
    darkChoc: 'scoop-dark-choc',
    strawberry: 'scoop-strawberry',
    mintChip: 'scoop-mint-chip',
    cookieDough: 'scoop-cookie-dough',
    birthdayCake: 'scoop-birthday-cake',
    oreo: 'scoop-oreo'
};

export function generatePlaceholderTextures(scene: Scene): void {
    makeTexture(scene, TEXTURES.titleBackground, 480, 270, (graphics) => drawLayers(graphicsTarget(graphics), TITLE_BACKGROUND));
    makeTexture(scene, TEXTURES.panel, 7, 7, paintPanel);
    makeTexture(scene, TEXTURES.cursor, 6, 7, (graphics) => paintArt(graphics, CURSOR));
    for (const [name, { width, height, layers }] of Object.entries(DAY_ICONS)) {
        makeTexture(scene, `day-${name}`, width, height, (graphics) => paintArt(graphics, layers));
    }
    makeTexture(scene, TEXTURES.pickArrow, 7, 4, (graphics) => paintArt(graphics, PICK_ARROW));
    makeTexture(scene, TEXTURES.stickBase, STICK_BASE_SIZE, STICK_BASE_SIZE, (graphics) => paintArt(graphics, STICK_BASE));
    makeTexture(scene, TEXTURES.stickKnob, STICK_KNOB_SIZE, STICK_KNOB_SIZE, (graphics) => paintArt(graphics, STICK_KNOB));
    makeTexture(scene, TEXTURES.more, 9, 5, (graphics) => paintArt(graphics, MORE));
    makeTexture(scene, TEXTURES.tiles, TILESET_WIDTH, TILESET_HEIGHT, (graphics) => drawTileset(graphicsTarget(graphics)));

    for (const key of NPC_KEYS) {
        makeTexture(scene, key, CHARACTER_WIDTH, CHARACTER_HEIGHT, (graphics) => drawNpc(graphicsTarget(graphics), key));
    }

    makeTexture(scene, TEXTURES.socoBackground, 480, 270, (graphics) => paintArt(graphics, SHOP_BACKGROUND));
    makeTexture(scene, TEXTURES.cone, 26, 28, (graphics) => paintArt(graphics, CONE));
    for (const flavor of Object.keys(SCOOPS) as Flavor[]) {
        makeTexture(scene, SCOOP_TEXTURES[flavor], 28, 18, (graphics) => paintArt(graphics, SCOOPS[flavor]));
    }

    makeTexture(scene, TEXTURES.kitchenBackground, 480, 270, (graphics) => paintArt(graphics, KITCHEN_BACKDROP));
    for (const [name, sprite] of Object.entries(BREAKFAST_SPRITES)) {
        makeTexture(scene, breakfastTexture(name as BreakfastSpriteName), sprite.width, sprite.height, (graphics) => paintArt(graphics, sprite.layers));
    }

    makeTexture(scene, TEXTURES.stageBackground, 480, 270, (graphics) => paintArt(graphics, STAGE_BACKGROUND));
    makeTexture(scene, TEXTURES.stageValance, 480, STAGE_VALANCE_HEIGHT, (graphics) => paintArt(graphics, STAGE_VALANCE));
    makeTexture(scene, TEXTURES.targetOff, 16, 16, (graphics) => paintArt(graphics, arrow('receptorOff', 'audienceBack')));
    makeTexture(scene, TEXTURES.targetLit, 16, 16, (graphics) => paintArt(graphics, arrow('amber', 'amberShade')));
    makeTexture(scene, TEXTURES.sparkle, 30, 30, (graphics) => paintArt(graphics, SPARKLE));
    LANE_COLORS.forEach((color, lane) => {
        makeTexture(scene, NOTE_TEXTURES[lane], 16, 16, (graphics) => paintArt(graphics, arrow(color, LANE_SHADES[lane])));
    });

    for (const id of Object.keys(PICKUP_ICONS) as PickupId[]) {
        makeTexture(scene, PIZZA_ICON_TEXTURES[id], PICKUP_ICONS[id].width, PICKUP_ICONS[id].height, (graphics) => paintArt(graphics, PICKUP_ICONS[id].layers));
        makeTexture(scene, PIZZA_PICKUP_TEXTURES[id], PICKUP_SPRITES[id].width, PICKUP_SPRITES[id].height, (graphics) => paintArt(graphics, PICKUP_SPRITES[id].layers));
    }
    makeTexture(scene, PUP_TEXTURE, PUP.width, PUP.height, (graphics) => paintArt(graphics, PUP.layers));

    makeTexture(scene, TEXTURES.lawnBackground, 480, 270, (graphics) => paintArt(graphics, LAWN_BACKGROUND));
    makeTexture(scene, TEXTURES.clippers, CLIPPERS_SIZE, CLIPPERS_SIZE, (graphics) => paintArt(graphics, CLIPPERS));

    makeTexture(scene, TEXTURES.basement, 480, 270, (graphics) => paintArt(graphics, BASEMENT));
    for (const [key, art] of [
        [TEXTURES.pipeJoint, JOINT], [TEXTURES.pipeTapedJoint, TAPED_JOINT],
        [TEXTURES.pipeSmallCrack, SMALL_CRACK], [TEXTURES.pipeBigCrack, BIG_CRACK]
    ] as const) {
        makeTexture(scene, key, JOINT_WIDTH, JOINT_HEIGHT, (graphics) => paintArt(graphics, art));
    }
    makeTexture(scene, TEXTURES.wrench, WRENCH.width, WRENCH.height, (graphics) => paintArt(graphics, WRENCH_ART));

    makeTexture(scene, TEXTURES.candyShopBackground, 480, 270, (graphics) => paintArt(graphics, CANDY_SHOP_BACKGROUND));
    makeTexture(scene, TEXTURES.candyBag, BAG_WIDTH, BAG_HEIGHT, (graphics) => paintArt(graphics, CANDY_BAG));
    for (const id of Object.keys(CANDY_ART) as CandyId[]) {
        makeTexture(scene, CANDY_TEXTURES[id], CANDY_SIZE, CANDY_SIZE, (graphics) => paintArt(graphics, CANDY_ART[id]));
    }

    makeTexture(scene, TEXTURES.noodleShopBackground, 480, 270, (graphics) => paintArt(graphics, NOODLE_SHOP_BACKGROUND));
    makeTexture(scene, TEXTURES.noodleBowl, BOWL.width, BOWL.height, (graphics) => paintArt(graphics, BOWL.layers));
    makeTexture(scene, TEXTURES.noodleJug, JUG.width, JUG.height, (graphics) => paintArt(graphics, JUG.layers));
    for (const id of Object.keys(INGREDIENT_ART) as IngredientId[]) {
        const art = INGREDIENT_ART[id];
        makeTexture(scene, INGREDIENT_TEXTURES[id], art.width, art.height, (graphics) => paintArt(graphics, art.layers));
    }

    makeTexture(scene, TEXTURES.sushiBarBackground, 480, 270, (graphics) => paintSushiBar(graphicsTarget(graphics)));
    makeTexture(scene, TEXTURES.recipeBook, BOOK_ICON.width, BOOK_ICON.height, (graphics) => paintBookIcon(graphicsTarget(graphics)));
    makeTexture(scene, TEXTURES.sushiKnife, KNIFE.width, KNIFE.height, (graphics) => paintKnife(graphicsTarget(graphics)));
    for (const filling of FILLINGS) {
        makeTexture(scene, FILLING_TEXTURES[filling], FILLING_WIDTH, FILLING_HEIGHT, (graphics) => paintFilling(graphicsTarget(graphics), filling));
    }

    for (const character of CHARACTER_IDS) {
        const key = playerTextureKey(character);
        const paint = (graphics: GameObjects.Graphics) => drawPlayerSheet(graphicsTarget(graphics), character);

        if (makeTexture(scene, key, PLAYER_SHEET_WIDTH, PLAYER_SHEET_HEIGHT, paint)) {
            addPlayerFrames(scene, key);
        }
    }
}

// Walk cycle: left foot, standing, right foot, standing. Animations belong to the whole game, so Boot makes them once.
export function createWalkAnimations(scene: Scene): void {
    for (const character of CHARACTER_IDS) {
        PLAYER_ROWS.forEach((row, index) => {
            const first = index * PLAYER_FRAMES_PER_ROW;

            scene.anims.create({
                key: walkAnimationKey(character, row),
                frames: scene.anims.generateFrameNumbers(playerTextureKey(character), { frames: [first + 1, first, first + 2, first] }),
                frameRate: 8,
                repeat: -1
            });
        });
    }
}

// The menu arrow from Main.dc.html, one mockup unit per game pixel.
const CURSOR: Layer[] = [{ color: 'gold', path: 'M0 0h2v7h-2z M2 1h2v5h-2z M4 2h2v3h-2z' }];
// Points down at the chosen boy on Character Select.
const PICK_ARROW: Layer[] = [{ color: 'gold', path: 'M0 0h7v1h-7z M1 1h5v1h-5z M2 2h3v1h-3z M3 3h1v1h-1z' }];
// The joystick: a dark ring with a cream rim, and a cream knob with a dark rim.
export const STICK_BASE_SIZE = 72;
export const STICK_KNOB_SIZE = 28;
const STICK_RIM = 2;
const STICK_BASE: Layer[] = [
    { color: 'cream', path: discPath(0, 0, STICK_BASE_SIZE / 2) },
    { color: 'ink', path: discPath(STICK_RIM, STICK_RIM, STICK_BASE_SIZE / 2 - STICK_RIM) }
];
const STICK_KNOB: Layer[] = [
    { color: 'ink', path: discPath(0, 0, STICK_KNOB_SIZE / 2) },
    { color: 'cream', path: discPath(STICK_RIM, STICK_RIM, STICK_KNOB_SIZE / 2 - STICK_RIM) }
];
// The small "more to read" arrow in the corner of the dialogue box.
const MORE: Layer[] = [{ color: 'ink', path: 'M0 0h9v1h-9z M1 1h7v1h-7z M2 2h5v1h-5z M3 3h3v1h-3z M4 4h1v1h-1z' }];

// Returns true when it drew the texture, false when a real image already uses the key.
function makeTexture(
    scene: Scene,
    key: string,
    width: number,
    height: number,
    paint: (graphics: GameObjects.Graphics) => void
): boolean {
    if (scene.textures.exists(key)) {
        return false;
    }

    const graphics = scene.make.graphics({}, false);
    paint(graphics);
    graphics.generateTexture(key, width, height);
    graphics.destroy();
    return true;
}

function paintArt(graphics: GameObjects.Graphics, layers: Layer[]): void {
    drawLayers(graphicsTarget(graphics), layers);
}

// 7x7: ink outer line, then parchment, then wood, then a cream center. The Panel 9-slice uses 3px corners.
function paintPanel(graphics: GameObjects.Graphics): void {
    paintArt(graphics, [
        { color: 'ink', path: rectPath(0, 0, 7, 7) },
        { color: 'parchment', path: rectPath(1, 1, 5, 5) },
        { color: 'wood', path: rectPath(2, 2, 3, 3) },
        { color: 'cream', path: rectPath(3, 3, 1, 1) }
    ]);
}

// Numbers the frames 0-11, row by row, the same way load.spritesheet() numbers a real sheet.
function addPlayerFrames(scene: Scene, key: string): void {
    const texture = scene.textures.get(key);

    for (let index = 0; index < PLAYER_FRAMES_PER_ROW * PLAYER_ROWS.length; index++) {
        const x = (index % PLAYER_FRAMES_PER_ROW) * CHARACTER_WIDTH;
        const y = Math.floor(index / PLAYER_FRAMES_PER_ROW) * CHARACTER_HEIGHT;
        texture.add(index, 0, x, y, CHARACTER_WIDTH, CHARACTER_HEIGHT);
    }
}
