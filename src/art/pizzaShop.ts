// Art for Doggone Pizza (Baba Louie's), one character per pixel ('.' is clear): the toppings and the crust, the
// puppy, and the small pictures the scene redraws as the game goes: the pizza on its tray, the round pizza on the
// order and the pay card, the oven's fire, and a New Yorker's tape. The rooms are in src/art/pizzaRoom.ts.
import type { DogKind, ToppingId } from '../data/doggonePizza.ts';
import { DOGGONE_PIZZA } from '../data/doggonePizza.ts';
import { FLOOR_Y, type Platform } from '../logic/doggonePizza.ts';
import { colorNumber, type ColorName } from '../palette.ts';
import { icon, type PixelIcon } from './dayEnd.ts';
import type { Layer, PixelTarget } from './paint.ts';
import { rectPath } from './svgPath.ts';

export type PickupId = ToppingId | 'crust';

const COLORS: Record<string, ColorName> = {
    k: 'ink', r: 'awning', R: 'red', g: 'leafLight', G: 'leafDark', w: 'whiteCream', W: 'paverJoint', y: 'gold', Y: 'amber',
    T: 'wood', p: 'shinglePurple', q: 'mountainFar', o: 'ochre', O: 'wood', m: 'pepperoniSpot'
};

const PICKUP_ROWS: Record<PickupId, string[]> = {
    tomato: [
        '....GgG....', '..kkGgGkk..', '.krrGgrrrk.', 'krwrrrrrrrk', 'krwrrrrrrrk', 'krrrrrrrrRk', 'krrrrrrrrRk', 'krrrrrrrRRk',
        '.krrrrRRRk.', '..kkkkkkk..'
    ],
    cheese: [
        '........kk.', '......kkyyk', '....kkyyyyk', '..kkyyyyyyk', 'kkkkkkkkkkk', 'kyyyYyyyyyk', 'kyyYYyyyYyk', 'kyyyyyYyyyk',
        'kYyyyYYyyYk', 'kkkkkkkkkkk'
    ],
    basil: [
        '.....kkkk..', '...kkggggk.', '.kkggggGgk.', 'kgggggGggk.', 'kggggGgggk.', 'kgggGggggk.', '.kgGggggk..', '.kGkkkkk...',
        'kGk........', '.k.........'
    ],
    mushroom: [
        '...kkkkk...', '..kwwwwwk..', '.kwwwwwwWk.', 'kwwwwwwwWWk', 'kwwwwwwWWWk', 'kkTTTTTTTkk', '..kkwwWkk..', '...kwwWk...',
        '...kwwWk...', '...kkkkk...'
    ],
    olive: [
        '...kkkkk...', '..kpqqppk..', '.kpqqppppk.', '.kpqpkkppk.', 'kppppkrkppk', 'kppppkrkppk', '.kpppkkppk.', '.kpppppppk.',
        '..kpppppk..', '...kkkkk...'
    ],
    pepperoni: [
        '...kkkkk...', '.kkrrrrrkk.', '.krrmrrrrk.', 'krrrrrrmrRk', 'krmrrrrrrRk', 'krrrrmrrrRk', 'krrrrrrrRRk', '.krmrrrRRk.',
        '.kkRRRRRkk.', '...kkkkk...'
    ],
    pepper: [
        '.....kGk...', '.kkkkGGkkk.', 'kggggGgggGk', 'kgwggggGgGk', 'kgwggggGgGk', 'kggggggGgGk', 'kggggggGgGk', '.kggggGgGk.',
        '.kggGkgGGk.', '..kkk.kkk..'
    ],
    crust: ['...kkkkkk..', '.kkoyoyook.', 'kooooooooOk', 'kooOOOOOOk.', '.kkkkkkkk..']
};

// 11 pixels wide: for the order, the cards, and the picture frames on the dining room wall.
export const PICKUP_ICONS = Object.fromEntries(
    Object.entries(PICKUP_ROWS).map(([id, rows]) => [id, icon(COLORS, rows)])
) as Record<PickupId, PixelIcon>;

// The same pictures with a cream line around them, so they stand out from any wall. 13 pixels wide; the picture
// itself starts at (1, 1).
export const PICKUP_SPRITES = Object.fromEntries(
    Object.entries(PICKUP_ROWS).map(([id, rows]) => [id, outlined(rows)])
) as Record<PickupId, PixelIcon>;

function outlined(rows: string[]): PixelIcon {
    const moved = (layers: Layer[], at: [number, number][]): Layer[] => layers.map((layer) => ({ ...layer, at }));
    const shape = icon({ x: 'cream' }, rows.map((row) => row.replace(/[^.]/g, 'x')));

    return {
        width: shape.width + 2,
        height: shape.height + 2,
        layers: [...moved(shape.layers, [[0, 1], [2, 1], [1, 0], [1, 2]]), ...moved(icon(COLORS, rows).layers, [[1, 1]])]
    };
}

// The color of each topping as a dot on the pizza.
export const TOPPING_DOTS: Record<ToppingId, ColorName> = {
    tomato: 'awning', cheese: 'whiteCream', basil: 'leaf', mushroom: 'paverJoint', olive: 'shinglePurple', pepperoni: 'red',
    pepper: 'leafLight'
};

// A dog is drawn from a 16x24 picture that faces left: the top 20 rows are its body, and its two legs are the 3x3
// blocks below, which swing as it runs. A puppy's legs are 1 pixel shorter.
export const DOG_BODY_HEIGHT = 20;
export const DOG_LEG_XS = [4, 11];
export const DOG_LEG_SWING = [[-2, 2], [0, 0], [2, -2], [0, 0]];
export const PUP_TEXTURE = 'pizza-pup';
export const DOG_TEXTURES: Record<DogKind, string> = { dog: 'npc-dog', shep: 'npc-shepherd', pup: PUP_TEXTURE };

const PUP_HEAD_AND_BODY = [
    '...kkk....k.....', '..kokok..kok....', '.kooookk.kOk....', 'kowkookokkok....', 'kkoooooooook....', '.kkwoooooook....',
    '..kwwooooook....', '..kwwwkkkwok....'
];

export const PUP: PixelIcon = {
    width: 16,
    height: 24,
    layers: [
        ...icon({ k: 'ink', o: 'pupFur', O: 'wood', w: 'whiteCream' }, PUP_HEAD_AND_BODY).layers.map((layer): Layer => ({ ...layer, at: [[1, 12]] })),
        { color: 'ink', path: DOG_LEG_XS.map((x) => rectPath(x, 20, 3, 3)).join(' ') },
        { color: 'whiteCream', path: DOG_LEG_XS.map((x) => rectPath(x + 1, 20, 1, 2)).join(' ') }
    ]
};

function fill(target: PixelTarget, x: number, y: number, width: number, height: number, color: ColorName, alpha = 1): void {
    target.fillRect(Math.floor(x), Math.floor(y), width, height, colorNumber(color), alpha);
}

// A platform that moves or breaks, as it is now: a hanging tray on its two rods, the moving top of a belt with arrows
// on its front that point the way it runs, or an old board that shakes, then falls. The room's picture has the rest.
export function drawMovingPlatform(target: PixelTarget, platform: Platform, timeSec: number, ceilingY: number): void {
    const x = Math.round(platform.x);
    const y = Math.round(platform.y);
    const width = platform.width;

    if (platform.kind === 'tray') {
        for (const rod of [x + 3, x + width - 4]) {
            fill(target, rod, ceilingY, 1, y - ceilingY, 'ink');
        }
        fill(target, x - 1, y - 1, width + 2, 7, 'ink');
        fill(target, x, y, width, 2, 'steelLight');
        fill(target, x, y + 2, width, 3, 'steel');
        fill(target, x + 3, y + 6, width - 6, 2, 'ink');
    } else if (platform.kind === 'belt') {
        const speed = platform.beltSpeed;
        const shift = (((timeSec * speed) % 8) + 8) % 8;

        fill(target, x, y, width, 5, 'ink');
        for (let dx = -8; dx < width; dx += 8) {
            const from = Math.max(0, Math.round(dx + shift));
            const to = Math.min(width, Math.round(dx + shift) + 4);
            if (to > from) {
                fill(target, x + from, y + 1, to - from, 3, 'amber');
            }
        }
        for (let dx = 12; dx < width - 8; dx += 28) {
            for (let step = 0; step < 3; step++) {
                fill(target, x + dx + (speed > 0 ? step : 2 - step), y + 15 + step, 1, 6 - step * 2, 'amber');
            }
        }
    } else if (platform.kind === 'crumb') {
        const gone = platform.crumbleSec >= DOGGONE_PIZZA.crumbleSec;
        const fall = gone ? (platform.crumbleSec - DOGGONE_PIZZA.crumbleSec) ** 2 * 300 : 0;
        const shake = platform.crumbleSec > 0 && !gone ? Math.floor(timeSec * 30) % 2 : 0;
        const top = y + fall + shake;
        if (gone && fall > 150) {
            return;
        }

        fill(target, x - 1, top - 1, width + 2, 7, 'ink');
        fill(target, x, top, width, 3, 'oldBoard');
        fill(target, x, top + 3, width, 2, 'oldBoardDark');
        for (const crack of [0.28, 0.6]) {
            fill(target, x + width * crack, top, 1, 5, 'ink');
        }
        fill(target, x + width * 0.45, top + 2, 2, 3, 'ink');
        if (!gone) {
            for (const peg of [x + 3, x + width - 5]) {
                fill(target, peg, y + 6 + shake, 2, 4, 'ink');
            }
        }
    }
}

// The pizza the player carries: a tray with the slices that are left, seen from the side. (x, y) is the middle of
// the tray's top edge.
export function drawTray(target: PixelTarget, x: number, y: number, slices: number, toppings: ToppingId[]): void {
    const width = slices * 4 + 2;
    const left = x - (width >> 1);

    fill(target, x - 11, y, 22, 3, 'ink');
    fill(target, x - 10, y + 1, 20, 1, 'steelLight');
    if (slices > 0) {
        fill(target, left - 1, y - 4, width + 2, 4, 'ink');
        fill(target, left, y - 3, width, 3, 'ochre');
        fill(target, left + 1, y - 3, width - 2, 1, 'gold');
        toppings.slice(-(width >> 1)).forEach((topping, i) => fill(target, left + 1 + ((i * 5) % (width - 3)), y - 4, 2, 2, TOPPING_DOTS[topping]));
    }
}

// The whole pizza from above, with the eaten slices shown as bare tray. (centerX, centerY) is its middle.
export function drawPizza(target: PixelTarget, centerX: number, centerY: number, radius: number, slices: number, toppings: ToppingId[]): void {
    // The quarters go clockwise from the bottom right, and the last ones are eaten first.
    const quarter = (x: number, y: number): number => [0, 2, 3, 1][(x >= 0 ? 0 : 1) + (y >= 0 ? 0 : 2)];
    const colorAt = (x: number, y: number): ColorName | null => {
        const distance = Math.hypot(x, y);
        if (distance > radius + 0.3) {
            return null;
        }
        if (distance > radius - 0.8) {
            return 'ink';
        }
        if (quarter(x, y) >= slices) {
            return distance > radius - 2 ? 'counterSteel' : 'steel';
        }
        if (x === 0 || y === 0) {
            return 'ochre';
        }
        if (distance > radius - radius * 0.28) {
            return (x + y) & 3 ? 'ochre' : 'wood';
        }
        return 'gold';
    };

    for (let y = -radius; y <= radius; y++) {
        let runStart = -radius;
        let runColor = colorAt(-radius, y);
        for (let x = -radius + 1; x <= radius + 1; x++) {
            const color = x <= radius ? colorAt(x, y) : null;
            if (color !== runColor) {
                if (runColor) {
                    fill(target, centerX + runStart, centerY + y, x - runStart, 1, runColor);
                }
                runStart = x;
                runColor = color;
            }
        }
    }

    const dot = radius > 14 ? 3 : 2;
    toppings.forEach((topping, i) => {
        const angle = i * 2.4 + 0.5;
        const distance = radius * (0.25 + 0.36 * (((i * 7) % 10) / 10));
        const x = Math.round(Math.cos(angle) * distance);
        const y = Math.round(Math.sin(angle) * distance);
        if (quarter(x, y) < slices) {
            fill(target, centerX + x, centerY + y, dot, dot, TOPPING_DOTS[topping]);
        }
    });
}

// The oven stands in the last 88 pixels of a room. Its flames flicker with the time, and it lights the floor
// around it.
export const OVEN_WIDTH = 88;

export function drawFire(target: PixelTarget, ovenX: number, timeSec: number): void {
    for (let i = 0; i < 11; i++) {
        const x = ovenX + 17 + i * 4;
        const height = 6 + Math.floor(Math.abs(Math.sin(timeSec * 7 + i * 1.9)) * 14);
        const core = Math.round(height * 0.6);

        fill(target, x, 126 - height, 4, height, 'fire');
        fill(target, x, 126 - core, 4, core, 'amber');
        if (i % 3 === 1) {
            fill(target, x, 122, 4, 4, 'gold');
        }
    }
    fill(target, ovenX - 40, 60, 130, FLOOR_Y - 60, 'ovenGlow', 0.1 + 0.03 * Math.sin(timeSec * 9));
}

// A New Yorker's clock, as the taxi tape from Breakfast Rush: 21 cells of 4 pixels, where every second cell is a
// black mark until its tenth of the time is gone. It flashes red once the time is up.
export const TAPE_CELLS = 21;
export const TAPE_CELL = 4;

export function drawTape(target: PixelTarget, x: number, y: number, marksLeft: number, flashRed: boolean): void {
    fill(target, x - 1, y, TAPE_CELLS * TAPE_CELL + 2, 8, 'ink');
    for (let cell = 0; cell < TAPE_CELLS; cell++) {
        const marked = cell % 2 === 1 && (cell - 1) / 2 < marksLeft;
        fill(target, x + cell * TAPE_CELL, y + 1, TAPE_CELL, 6, marked ? 'ink' : flashRed ? 'awning' : 'taxiYellow');
    }
}

export function drawHeart(target: PixelTarget, x: number, y: number): void {
    fill(target, x - 2, y, 2, 2, 'pink');
    fill(target, x + 1, y, 2, 2, 'pink');
    fill(target, x - 2, y + 2, 5, 1, 'pink');
    fill(target, x - 1, y + 3, 3, 1, 'pink');
    fill(target, x, y + 4, 1, 1, 'pink');
}

// The "!" over a shepherd that has seen the player.
export function drawAlert(target: PixelTarget, x: number, y: number): void {
    fill(target, x - 2, y - 1, 4, 10, 'ink');
    fill(target, x - 1, y, 2, 5, 'awning');
    fill(target, x - 1, y + 6, 2, 2, 'awning');
}
