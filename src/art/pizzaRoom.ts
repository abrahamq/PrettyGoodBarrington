// Paints a room of Doggone Pizza onto a canvas: the wall, the floor with its open cellar hatches, the front door,
// the furniture to stand on, and the oven at the far end. A room is too long for the game's other art (one texture
// from paths), so it is painted once when a level starts. The window panes stay clear, and the hills show through.
import type { PizzaLevel, PlatformKind, RoomTheme } from '../data/doggonePizza.ts';
import { FLOOR_Y } from '../logic/doggonePizza.ts';
import { colorHex, type ColorName } from '../palette.ts';
import { drawLayers, type PixelTarget } from './paint.ts';
import { OVEN_WIDTH, PICKUP_ICONS } from './pizzaShop.ts';

export const ROOM_HEIGHT = 192;

const FLOOR_DEPTH = ROOM_HEIGHT - FLOOR_Y;
const FLOORS: Record<RoomTheme, [ColorName, ColorName]> = {
    dining: ['plank', 'wood'],
    kitchen: ['whiteCream', 'kitchenFloorRed'],
    cellar: ['road', 'asphaltDusk']
};

type Box = (x: number, y: number, width: number, height: number, color: ColorName, alpha?: number) => void;

export function paintRoom(context: CanvasRenderingContext2D, level: PizzaLevel): void {
    const box: Box = (x, y, width, height, color, alpha = 1) => {
        context.globalAlpha = alpha;
        context.fillStyle = colorHex(color);
        context.fillRect(Math.floor(x), Math.floor(y), width, height);
        context.globalAlpha = 1;
    };

    paintWall(box, level);
    paintDecor(context, box, level);
    paintFloor(box, level);
    paintDoor(box, level.theme);
    // Trays and old boards move, so the scene draws them. It also draws the moving top of a belt.
    for (const [kind, left, width, height] of level.platforms) {
        if (kind !== 'tray' && kind !== 'crumb') {
            paintPlatform(box, kind, left, width, height);
        }
    }
    paintOven(box, level.length - OVEN_WIDTH);
}

function paintWall(box: Box, { theme, length }: PizzaLevel): void {
    if (theme === 'dining') {
        box(0, 0, length, FLOOR_Y, 'diningWall');
        for (let y = 0; y < FLOOR_Y; y += 8) {
            box(0, y + 3, length, 1, 'diningWallLine');
            box(0, y + 7, length, 1, 'diningWallLine');
            for (let x = 0; x < length; x += 16) {
                box(x + 3, y, 1, 1, 'diningWallLine');
                box(x + 7, y + 2, 1, 1, 'diningWallLine');
            }
        }
        box(0, 116, length, 40, 'wainscot');
        for (let x = 0; x < length; x += 16) {
            box(x, 119, 1, 34, 'wainscotLine');
        }
        box(0, 114, length, 3, 'ochre');
        box(0, 117, length, 1, 'ink');
        box(0, 152, length, 4, 'wainscotLine');
    } else if (theme === 'kitchen') {
        box(0, 0, length, FLOOR_Y, 'kitchenTile');
        for (let y = 0; y < FLOOR_Y; y += 8) {
            box(0, y + 7, length, 1, 'kitchenTileLine');
            for (let x = y & 8; x < length; x += 16) {
                box(x, y, 1, 7, 'kitchenTileLine');
            }
        }
        box(0, 108, length, 4, 'teal');
        box(0, 112, length, 1, 'shutter');
    } else {
        box(0, 0, length, FLOOR_Y, 'cellarStone');
        // The rows of stones are staggered. Row 14 is the first one in view; the rows above it are out of sight.
        for (let y = 0, row = 14; y < FLOOR_Y; y += 12, row++) {
            for (let x = -(row % 3) * 9; x < length; x += 28) {
                box(x, y + 11, 28, 1, 'cellarStoneLine');
                box(x + 27, y, 1, 11, 'cellarStoneLine');
                if ((x * 7 + y * 3) % 5 === 0) {
                    box(x + 3, y + 2, 8, 1, 'cellarStoneLight');
                }
            }
        }
    }
}

// Every 170 pixels: a window (or a wine rack in the cellar), something on the wall beside it, and a hanging lamp.
function paintDecor(context: CanvasRenderingContext2D, box: Box, { theme, length }: PizzaLevel): void {
    for (let x = 90, count = 0; x <= length - 190; x += 170, count++) {
        if (theme === 'cellar') {
            box(x, 46, 40, 3, 'ink');
            for (let bottle = 0; bottle < 4; bottle++) {
                box(x + 2 + bottle * 10, 34, 6, 12, 'ink');
                box(x + 3 + bottle * 10, 36, 4, 10, bottle & 1 ? 'shutter' : 'red');
                box(x + 4 + bottle * 10, 31, 2, 5, 'ink');
            }
            box(x + 88, 0, 1, 7, 'ochre');
            for (let bulb = 0; bulb < 5; bulb++) {
                box(x + 88, 7 + bulb * 7, 1, 7, 'ochre');
                box(x + 85 + (bulb & 1) * 3, 11 + bulb * 7, 5, 5, 'ink');
                box(x + 86 + (bulb & 1) * 3, 12 + bulb * 7, 3, 3, 'whiteCream');
            }
        } else {
            paintWindow(context, box, x, 40);
            if (theme === 'dining') {
                paintPicture(context, box, x + 84, 56, count % 3);
            } else {
                box(x + 70, 36, 58, 2, 'counterSteel');
                (['brick', 'steel', 'counterSteel'] as const).forEach((color, pot) => {
                    const left = x + 76 + pot * 18;
                    box(left + 4, 38, 2, 10, 'ink');
                    box(left - 1, 48, 12, 9, 'ink');
                    box(left, 49, 10, 7, color);
                    box(left + 1, 50, 2, 5, 'whiteCream', 0.3);
                });
            }
        }

        if (theme !== 'kitchen' || count & 1) {
            const lampX = x + 142;
            box(lampX, 0, 1, 23, 'ink');
            box(lampX - 7, 23, 15, 5, 'ink');
            box(lampX - 6, 24, 13, 3, 'awning');
            box(lampX - 3, 28, 7, 3, 'gold');
            context.globalAlpha = 0.1;
            context.fillStyle = colorHex('gold');
            context.beginPath();
            context.moveTo(lampX - 6, 29);
            context.lineTo(lampX + 7, 29);
            context.lineTo(lampX + 38, FLOOR_Y);
            context.lineTo(lampX - 37, FLOOR_Y);
            context.fill();
            context.globalAlpha = 1;
        }
    }
}

function paintWindow(context: CanvasRenderingContext2D, box: Box, x: number, y: number): void {
    box(x - 3, y - 3, 56, 54, 'ink');
    box(x - 2, y - 2, 54, 52, 'bark');
    context.clearRect(x, y, 50, 48);
    box(x + 24, y, 2, 48, 'bark');
    box(x, y + 22, 50, 2, 'bark');
    box(x - 5, y + 50, 60, 4, 'ink');
    box(x - 4, y + 50, 58, 2, 'ochre');
    for (let stripe = 0; stripe < 10; stripe++) {
        box(x + stripe * 5, y, 5, stripe & 1 ? 6 : 8, stripe & 1 ? 'whiteCream' : 'awning');
    }
}

// A framed picture: the hills, the day's specials on a chalkboard, or a tomato.
function paintPicture(context: CanvasRenderingContext2D, box: Box, x: number, y: number, which: number): void {
    box(x, y, 26, 20, 'ink');
    box(x + 1, y + 1, 24, 18, 'ochre');
    box(x + 3, y + 3, 20, 14, (['sky', 'chalkboard', 'gold'] as const)[which]);
    if (which === 0) {
        box(x + 3, y + 12, 20, 5, 'leaf');
        box(x + 8, y + 9, 9, 3, 'leafDark');
    } else if (which === 1) {
        box(x + 6, y + 6, 14, 1, 'cream');
        box(x + 6, y + 9, 9, 1, 'cream');
        box(x + 6, y + 12, 12, 1, 'cream');
    } else {
        drawLayers(contextTarget(context), PICKUP_ICONS.tomato.layers, { x: x + 8, y: y + 5 });
    }
}

function contextTarget(context: CanvasRenderingContext2D): PixelTarget {
    return {
        fillRect(x, y, width, height, color, alpha) {
            context.globalAlpha = alpha;
            context.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
            context.fillRect(x, y, width, height);
            context.globalAlpha = 1;
        }
    };
}

function paintFloor(box: Box, { theme, length, gaps }: PizzaLevel): void {
    const [base, line] = FLOORS[theme];

    box(0, FLOOR_Y, length, FLOOR_DEPTH, base);
    if (theme === 'dining') {
        for (let y = 0; y < FLOOR_DEPTH; y += 6) {
            box(0, FLOOR_Y + y + 5, length, 1, line);
            for (let x = (y * 7) % 40; x < length; x += 40) {
                box(x, FLOOR_Y + y, 1, 5, line);
            }
        }
    } else if (theme === 'kitchen') {
        for (let row = 0; row < FLOOR_DEPTH / 8; row++) {
            for (let x = (row & 1) * 8; x < length; x += 16) {
                box(x, FLOOR_Y + row * 8, 8, 8, line);
            }
        }
    } else {
        for (let row = 0; row < FLOOR_DEPTH / 12; row++) {
            for (let x = (row & 1) * 12; x < length; x += 26) {
                box(x, FLOOR_Y + row * 12, 1, 12, line);
                box(x, FLOOR_Y + row * 12 + 11, 26, 1, line);
            }
        }
    }
    box(0, FLOOR_Y, length, 2, 'ink');
    box(0, FLOOR_Y + 1, length, 1, 'whiteCream', 0.5);

    // An open hatch: the dark cellar, a ladder on its right side, and warning stripes on the floor at each edge.
    for (const [from, to] of gaps) {
        box(from, FLOOR_Y, to - from, FLOOR_DEPTH, 'stageDark');
        box(from - 2, FLOOR_Y, 2, FLOOR_DEPTH, 'ink');
        box(to, FLOOR_Y, 2, FLOOR_DEPTH, 'ink');
        box(to - 7, FLOOR_Y + 3, 1, FLOOR_DEPTH, 'wood');
        box(to - 3, FLOOR_Y + 3, 1, FLOOR_DEPTH, 'wood');
        for (let rung = 6; rung < FLOOR_DEPTH; rung += 5) {
            box(to - 7, FLOOR_Y + rung, 5, 1, 'wood');
        }
        for (const edge of [from - 6, to + 2]) {
            for (let stripe = 0; stripe < 4; stripe++) {
                box(edge + stripe, FLOOR_Y, 1, 3, stripe & 2 ? 'ink' : 'amber');
            }
        }
    }
}

function paintDoor(box: Box, theme: RoomTheme): void {
    box(12, 100, 34, 56, 'ink');
    box(14, 102, 30, 54, theme === 'dining' ? 'shutter' : 'bark');
    box(18, 107, 22, 22, 'gold');
    box(28, 107, 2, 22, 'ink');
    box(38, 134, 3, 3, 'amber');
    box(10, FLOOR_Y + 3, 40, 5, 'red');
}

function paintPlatform(box: Box, kind: PlatformKind, x: number, width: number, height: number): void {
    const y = FLOOR_Y - height;

    switch (kind) {
        case 'table':
            box(x + width / 2 - 3, y + 8, 6, height - 8, 'ink');
            box(x + width / 2 - 2, y + 8, 4, height - 8, 'wood');
            box(x + width / 2 - 11, FLOOR_Y - 3, 22, 3, 'ink');
            box(x - 1, y - 1, width + 2, 14, 'ink');
            // A checked cloth with a fringe.
            for (let row = 0; row < 3; row++) {
                for (let dx = 0; dx < width; dx += 4) {
                    box(x + dx, y + row * 4, Math.min(4, width - dx), 4, (dx / 4 + row) & 1 ? 'whiteCream' : 'awning');
                }
            }
            box(x, y + 12, width, 1, 'brickDark');
            for (let dx = 0; dx < width; dx += 8) {
                box(x + dx, y + 13, 4, 2, 'awning');
            }
            break;
        case 'bar':
        case 'steel':
        case 'belt': {
            const steel = kind !== 'bar';
            box(x - 1, y - 1, width + 2, height + 1, 'ink');
            box(x, y, width, 4, steel ? 'steelLight' : 'ochre');
            box(x, y + 4, width, height - 4, steel ? 'steel' : 'wood');
            box(x, y + 4, width, 1, steel ? 'counterSteel' : 'bark');
            for (let dx = 0; dx < width - 6; dx += 24) {
                const door = Math.min(21, width - dx - 5);
                box(x + dx + 3, y + 8, door, height - 12, steel ? 'counterSteel' : 'bark');
                box(x + dx + 4, y + 9, door - 2, height - 14, steel ? 'steel' : 'cabinetWood');
                box(x + dx + door - 2, y + 13, 2, 4, steel ? 'ink' : 'amber');
            }
            break;
        }
        case 'shelf':
            box(x - 1, y - 1, width + 2, 7, 'ink');
            box(x, y, width, 3, 'ochre');
            box(x, y + 3, width, 2, 'wood');
            for (const dx of [6, width - 9]) {
                box(x + dx, y + 6, 3, 6, 'ink');
                box(x + dx + 1, y + 6, 1, 5, 'steel');
            }
            break;
        case 'crate':
            box(x - 1, y - 1, width + 2, height + 1, 'ink');
            for (let dy = 0; dy < height; dy += 24) {
                box(x, y + dy, width, 23, 'plank');
                for (let slat = 0; slat < 24; slat += 6) {
                    box(x, y + dy + slat + 4, width, 1, 'wood');
                }
                box(x, y + dy, 3, 23, 'ochre');
                box(x + width - 3, y + dy, 3, 23, 'ochre');
                box(x, y + dy + 23, width, 1, 'ink');
            }
            break;
        case 'barrel':
            for (let dx = 0; dx < width; dx += 30) {
                box(x + dx, y - 1, 30, height + 1, 'ink');
                box(x + dx + 1, y, 28, height, 'wood');
                for (let stave = 5; stave < 28; stave += 6) {
                    box(x + dx + stave, y + 2, 1, height - 2, 'bark');
                }
                box(x + dx + 1, y + 5, 28, 3, 'counterSteel');
                box(x + dx + 1, y + height - 8, 28, 3, 'counterSteel');
                box(x + dx + 1, y, 28, 2, 'ochre');
            }
            break;
    }
}

// The brick oven with its chimney, its dark mouth (the scene draws the fire in it), a steel ledge, and a wood store.
function paintOven(box: Box, x: number): void {
    box(x + 22, 0, 30, 67, 'ink');
    box(x + 24, 0, 26, 67, 'brickMortar');
    box(x - 2, 66, 82, 90, 'ink');
    box(x + 6, 60, 66, 8, 'ink');
    box(x, 68, 78, 88, 'brick');
    box(x + 8, 62, 62, 8, 'brick');
    for (let y = 64; y < FLOOR_Y; y += 4) {
        for (let dx = 0; dx < 78; dx += 8) {
            if (y < 70 && (dx < 8 || dx > 62)) {
                continue;
            }
            box(x + dx, y + 3, Math.min(8, 78 - dx), 1, 'brickMortar');
            box(x + Math.min(77, dx + (y & 4 ? 7 : 3)), y, 1, 3, 'brickMortar');
        }
    }
    box(x + 12, 92, 54, 34, 'ink');
    box(x + 16, 86, 46, 8, 'ink');
    box(x + 22, 82, 34, 5, 'ink');
    box(x + 6, 126, 66, 5, 'steelLight');
    box(x + 6, 130, 66, 1, 'ink');
    box(x + 20, 136, 38, 20, 'ink');
    box(x + 22, 138, 34, 18, 'bark');
    for (let log = 0; log < 4; log++) {
        box(x + 24 + log * 8, 146, 7, 7, 'wood');
        box(x + 26 + log * 8, 148, 3, 3, 'ochre');
    }
}
