// Art for Trim the GB: the 480x270 lawn backdrop (treeline, flagpole, mowed stripes, mulch bed), the clippers,
// and the hedge itself, which is painted pixel by pixel because it changes as the player trims it.
// Also the neat GB hedge on the overworld map, made from the same letter shapes.
//
// Every hedge pixel belongs to its nearest guide point on the letters' edges (src/logic/hedgeTrim.ts). While that
// point is untrimmed,
// the pixel is drawn shaggy: mottled leaves that spill past the letter's edge in uneven clumps. Once it is
// trimmed, the pixel is drawn neat: a flat boxwood face with a light top edge, a dark bottom edge, and a shadow below.
import { GUIDE_POINTS, HEDGE_AREA, HEDGE_TRIM, MIDDLE_DISTANCES, spacedOut, type Point } from '../logic/hedgeTrim.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';
import { colorNumber, type ColorName } from '../palette.ts';
import type { Layer } from './paint.ts';
import { rectPath } from './svgPath.ts';

const WIDTH = GAME_WIDTH;
const HEIGHT = GAME_HEIGHT;
// How far the shaggy leaves can reach past the hedge's edge.
const OVERGROWTH = 10;
// The 2x2 dots that show where to trim, about 8 pixels apart around the edges.
const GUIDE_DOT_SPACING = 8;
const CLUMP_SIZE = 6;
// The trimmed hedge's light top edge and dark bottom edge are this thick; its shadow reaches 1 pixel further.
const NEAT_EDGE = 2;

const LAWN_TOP = 62;
const STRIPE_HEIGHT = 16;
const MULCH = { x: 128, y: 80, width: 228, height: 156 };
const POLE_X = 252;
const POLE = { top: 46, bottom: 161 };
const FLAG = { x: POLE_X + 2, y: 50, width: 24, height: 14 };

let nearestGuides: Int16Array | null = null;
let guideDots: number[] | null = null;

// For each pixel in HEDGE_AREA, the index of its nearest guide point. Measured once, the first time it is needed.
function nearestGuide(): Int16Array {
    if (nearestGuides) {
        return nearestGuides;
    }

    const nearest = new Int16Array(HEDGE_AREA.width * HEDGE_AREA.height);
    for (let row = 0; row < HEDGE_AREA.height; row++) {
        for (let col = 0; col < HEDGE_AREA.width; col++) {
            const x = HEDGE_AREA.x + col + 0.5;
            const y = HEDGE_AREA.y + row + 0.5;
            let best = Infinity;

            GUIDE_POINTS.forEach((point, i) => {
                const d = (point.x - x) ** 2 + (point.y - y) ** 2;
                if (d < best) {
                    best = d;
                    nearest[row * HEDGE_AREA.width + col] = i;
                }
            });
        }
    }

    nearestGuides = nearest;
    return nearest;
}

function dotIndexes(): number[] {
    if (!guideDots) {
        const dots = new Set<Point>(spacedOut(GUIDE_POINTS, GUIDE_DOT_SPACING));
        guideDots = GUIDE_POINTS.flatMap((point, i) => (dots.has(point) ? [i] : []));
    }

    return guideDots;
}

// Distance from a pixel's center to the letters' middle lines; Infinity outside HEDGE_AREA.
function distanceAt(x: number, y: number): number {
    const col = x - HEDGE_AREA.x;
    const row = y - HEDGE_AREA.y;

    if (col < 0 || row < 0 || col >= HEDGE_AREA.width || row >= HEDGE_AREA.height) {
        return Infinity;
    }

    return MIDDLE_DISTANCES[row * HEDGE_AREA.width + col];
}

// Paints the hedge into a GAME_WIDTH x GAME_HEIGHT RGBA pixel array (for example, a canvas's ImageData). Everything else is clear.
export function paintHedge(pixels: Uint8ClampedArray, trimmed: readonly boolean[]): void {
    const nearest = nearestGuide();
    const radius = HEDGE_TRIM.hedgeRadius;

    pixels.fill(0);

    for (let row = 0; row < HEDGE_AREA.height; row++) {
        for (let col = 0; col < HEDGE_AREA.width; col++) {
            const x = HEDGE_AREA.x + col;
            const y = HEDGE_AREA.y + row;
            const index = row * HEDGE_AREA.width + col;
            const d = MIDDLE_DISTANCES[index];
            const color = trimmed[nearest[index]] ? neatPixel(x, y, d, radius) : shaggyPixel(x, y, d, radius);

            if (color) {
                setPixel(pixels, x, y, color.name, color.alpha);
            }
        }
    }

    for (const i of dotIndexes()) {
        if (!trimmed[i]) {
            const x = Math.floor(GUIDE_POINTS[i].x);
            const y = Math.floor(GUIDE_POINTS[i].y);

            for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
                setPixel(pixels, x + dx, y + dy, 'whiteCream', 0.85);
            }
        }
    }
}

interface PixelColor {
    name: ColorName;
    alpha: number;
}

function neatPixel(x: number, y: number, d: number, radius: number): PixelColor | null {
    if (d <= radius) {
        if (distanceAt(x, y - NEAT_EDGE) > radius) {
            return { name: 'leafLight', alpha: 1 };
        }
        if (distanceAt(x, y + NEAT_EDGE) > radius || distanceAt(x - 1, y) > radius || distanceAt(x + 1, y) > radius) {
            return { name: 'leafDark', alpha: 1 };
        }
        // A few small highlights, so the face reads as leaves and not paint.
        return { name: noise(x >> 1, y, 1) < 0.1 ? 'leafLight' : 'leaf', alpha: 1 };
    }

    // A soft shadow on the mulch just below the hedge.
    if (d <= radius + NEAT_EDGE + 1 && distanceAt(x, y - NEAT_EDGE - 1) <= radius) {
        return { name: 'ink', alpha: 0.3 };
    }

    return null;
}

function shaggyPixel(x: number, y: number, d: number, radius: number): PixelColor | null {
    // Squaring the clumps keeps most of the edge close in, with a few big clumps, so the letters still read.
    const reach = radius + 1 + OVERGROWTH * clumps(x, y) ** 2;
    // Leaves are 2 pixels wide.
    const n = noise(x >> 1, y, 2);

    if (d <= reach) {
        return { name: n < 0.22 ? 'leafLight' : n > 0.72 ? 'leafDark' : 'leaf', alpha: 1 };
    }
    // Stray leaves past the clumps.
    if (d <= radius + OVERGROWTH && n < 0.06) {
        return { name: 'leafLight', alpha: 1 };
    }

    return null;
}

function setPixel(pixels: Uint8ClampedArray, x: number, y: number, name: ColorName, alpha: number): void {
    const color = colorNumber(name);
    const i = (y * WIDTH + x) * 4;

    pixels[i] = (color >> 16) & 0xff;
    pixels[i + 1] = (color >> 8) & 0xff;
    pixels[i + 2] = color & 0xff;
    pixels[i + 3] = Math.round(alpha * 255);
}

// A repeatable random number from 0 to 1 for each pixel.
function noise(x: number, y: number, seed: number): number {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth random bumps about CLUMP_SIZE pixels across, from 0 to 1, so the overgrowth comes in clumps.
function clumps(x: number, y: number): number {
    const cell = CLUMP_SIZE;
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    const fx = smooth(x / cell - cx);
    const fy = smooth(y / cell - cy);
    const top = noise(cx, cy, 3) * (1 - fx) + noise(cx + 1, cy, 3) * fx;
    const bottom = noise(cx, cy + 1, 3) * (1 - fx) + noise(cx + 1, cy + 1, 3) * fx;

    return top * (1 - fy) + bottom * fy;
}

function smooth(t: number): number {
    return t * t * (3 - 2 * t);
}

// The overworld's GB hedge: the minigame's letters squeezed into 6x3 tiles (96x48 pixels), neatly trimmed.
// Each map pixel looks up the minigame pixel it stands for.
export const MAP_HEDGE = { width: 96, height: 48 };
// The minigame letters are 1.5 times their first size, so these are the first 65% and 50% divided by 1.5.
const MAP_SCALE = { x: 0.65 / 1.5, y: 0.5 / 1.5 };
// The minigame point that the map hedge's top-left corner stands for.
const MAP_ORIGIN = { x: 128.4, y: 86 };
// The minigame needs room to clip between the letters; the map doesn't, so each letter moves this many map pixels
// toward the flagpole.
const MAP_LETTER_NUDGE = 1;
// Where the flagpole stands in the map hedge, between the letters, as on the minigame screen.
export const MAP_HEDGE_POLE_X = Math.round((POLE_X - MAP_ORIGIN.x) * MAP_SCALE.x);

export function mapHedgeLayers(): Layer[] {
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_HEDGE.width && y < MAP_HEDGE.height
        && distanceAt(
            Math.floor(MAP_ORIGIN.x + (x + 0.5 + (x < MAP_HEDGE_POLE_X ? -1 : 1) * MAP_LETTER_NUDGE) / MAP_SCALE.x),
            Math.floor(MAP_ORIGIN.y + (y + 0.5) / MAP_SCALE.y)
        ) <= HEDGE_TRIM.hedgeRadius;
    const runs = new Map<string, string[]>();

    for (let y = 0; y < MAP_HEDGE.height; y++) {
        let start = 0;
        let current: string | null = null;

        for (let x = 0; x <= MAP_HEDGE.width; x++) {
            const color = x < MAP_HEDGE.width ? mapHedgeColor(x, y, inside) : null;
            if (color !== current) {
                if (current) {
                    runs.set(current, [...(runs.get(current) ?? []), rectPath(start, y, x - start, 1)]);
                }
                start = x;
                current = color;
            }
        }
    }

    return [...runs].map(([color, rects]) => (color === 'shadow'
        ? { color: 'ink', path: rects.join(' '), alpha: 0.25 }
        : { color: color as ColorName, path: rects.join(' ') }));
}

// The same look as a trimmed hedge in the minigame. 'shadow' is ink at 25%.
function mapHedgeColor(x: number, y: number, inside: (x: number, y: number) => boolean): ColorName | 'shadow' | null {
    if (!inside(x, y)) {
        return inside(x, y - 1) || inside(x, y - 2) ? 'shadow' : null;
    }
    if (!inside(x, y - 1)) {
        return 'leafLight';
    }
    if (!inside(x, y + 1) || !inside(x - 1, y) || !inside(x + 1, y)) {
        return 'leafDark';
    }
    return noise(x, y, 4) < 0.1 ? 'leafLight' : 'leaf';
}

const farTrees = (x: number) => 20 + Math.round(6 * Math.sin(x / 14) + 4 * Math.sin(x / 6.5 + 1));
const midTrees = (x: number) => 32 + Math.round(6 * Math.sin(x / 9 + 2) + 3 * Math.sin(x / 4 + 0.5));
const nearTrees = (x: number) => 45 + Math.round(6 * Math.sin(x / 16 + 4) + 3 * Math.sin(x / 4.6));

// The backdrop: sky, a treeline like the woods behind the real hedge, the lawn, the mulch bed, and the flagpole.
export const LAWN_BACKGROUND: Layer[] = [
    { color: 'sky', path: rectPath(0, 0, WIDTH, LAWN_TOP) },
    { color: 'waterLight', path: `${checker(0, 16, WIDTH, 4)} ${rectPath(0, 20, WIDTH, LAWN_TOP - 20)}` },
    { color: 'whiteCream', path: 'M150 8h22v2h-22z M144 10h36v3h-36z M150 13h24v2h-24z M312 5h16v2h-16z M306 7h30v3h-30z M314 10h18v2h-18z' },
    { color: 'glassShine', path: 'M150 13h24v2h-24z M314 10h18v2h-18z' },
    { color: 'treeline', path: columns(farTrees, LAWN_TOP) },
    { color: 'leafDark', path: columns(midTrees, LAWN_TOP) },
    { color: 'treeline', path: scatter(0, 0.12, 2, (x, y) => y >= midTrees(x) + 3 && y < LAWN_TOP) },
    { color: 'leaf', path: columns(nearTrees, LAWN_TOP) },
    { color: 'leafLight', path: scatter(1, 0.5, 1, (x, y) => y >= nearTrees(x) && y < nearTrees(x) + 2) },
    { color: 'leafLight', path: scatter(2, 0.1, 2, (x, y) => y >= nearTrees(x) + 2 && y < LAWN_TOP - 4) },
    { color: 'leafDark', path: scatter(3, 0.14, 2, (x, y) => y >= nearTrees(x) + 5 && y < LAWN_TOP) },
    { color: 'grass', path: rectPath(0, LAWN_TOP, WIDTH, HEIGHT - LAWN_TOP) },
    { color: 'lawnMowed', path: stripes(LAWN_TOP + STRIPE_HEIGHT, STRIPE_HEIGHT) },
    { color: 'grassDark', path: `${rectPath(0, LAWN_TOP, WIDTH, 2)} ${checker(0, LAWN_TOP + 2, WIDTH, 2)}` },
    { color: 'grassDark', path: scatter(4, 0.03, 1, (x, y) => onLawn(x, y) && !mowed(y), 2) },
    { color: 'grass', path: scatter(5, 0.04, 1, (x, y) => onLawn(x, y) && mowed(y), 2) },
    { color: 'grassLight', path: scatter(6, 0.02, 1, (x, y) => onLawn(x, y) && mowed(y)) },
    { color: 'leafDark', path: roundedRect(MULCH.x - 2, MULCH.y - 1, MULCH.width + 4, MULCH.height + 4, 12) },
    { color: 'grassDark', path: roundedRect(MULCH.x - 2, MULCH.y - 2, MULCH.width + 4, MULCH.height + 4, 12) },
    { color: 'mulch', path: roundedRect(MULCH.x, MULCH.y, MULCH.width, MULCH.height, 10) },
    { color: 'mulchDark', path: speckles(0, 0.06, 3) },
    { color: 'mulchLight', path: speckles(1, 0.06, 2) },
    { color: 'mulchDark', path: speckles(2, 0.04, 1) },
    // The flagpole and its flag, between the G and the B.
    { color: 'ink', path: rectPath(POLE_X - 3, POLE.bottom, 12, 1), alpha: 0.3 },
    { color: 'whiteCream', path: rectPath(POLE_X - 1, POLE.top, 1, POLE.bottom - POLE.top - 2) },
    { color: 'steelLight', path: rectPath(POLE_X, POLE.top, 1, POLE.bottom - POLE.top - 2) },
    { color: 'steel', path: `${rectPath(POLE_X + 1, POLE.top, 1, POLE.bottom - POLE.top - 2)} ${rectPath(POLE_X - 4, POLE.bottom - 3, 9, 3)}` },
    { color: 'steelLight', path: rectPath(POLE_X - 4, POLE.bottom - 3, 9, 1) },
    { color: 'gold', path: `${rectPath(POLE_X - 1, POLE.top - 3, 3, 3)} ${rectPath(POLE_X, POLE.top - 4, 1, 1)}` },
    { color: 'red', path: rectPath(FLAG.x, FLAG.y, FLAG.width, FLAG.height) },
    { color: 'whiteCream', path: [2, 6, 10].map((y) => rectPath(FLAG.x, FLAG.y + y, FLAG.width, 2)).join(' ') },
    { color: 'facadeNavy', path: rectPath(FLAG.x, FLAG.y, 11, 8) },
    {
        color: 'whiteCream',
        path: [[1, 1], [5, 1], [9, 1], [3, 3], [7, 3], [1, 5], [5, 5], [9, 5]]
            .map(([x, y]) => rectPath(FLAG.x + x, FLAG.y + y, 1, 1)).join(' ')
    }
];

export const CLIPPERS_SIZE = 13;
// The pixel of the clippers art that sits on the cutting point.
export const CLIPPERS_POINT = 6;

// The hedge clippers drawn at the cutting point, 13x13, with the blades meeting at (6, 6).
export const CLIPPERS: Layer[] = [
    { color: 'ink', path: `${diagonal(2, 1)} ${diagonal(10, -1)} M5 5h3v3h-3z M3 8h3v1h-3z M7 8h3v1h-3z` },
    { color: 'steel', path: `${diagonal(1, 1)} ${diagonal(11, -1)}` },
    { color: 'steelLight', path: `${diagonal(0, 1)} ${diagonal(12, -1)}` },
    { color: 'red', path: 'M2 9h3v1h-3z M1 10h3v3h-3z M8 9h3v1h-3z M9 10h3v3h-3z' },
    { color: 'brickDark', path: 'M3 10h1v3h-1z M9 10h1v3h-1z' },
    { color: 'gold', path: 'M6 6h1v1h-1z' }
];

// One pixel per row for the 5 rows of a clipper blade, from `x` on the top row, stepping `step` each row.
function diagonal(x: number, step: number): string {
    return [0, 1, 2, 3, 4].map((row) => rectPath(x + row * step, row, 1, 1)).join(' ');
}

function mowed(y: number): boolean {
    return Math.floor((y - LAWN_TOP) / STRIPE_HEIGHT) % 2 === 1;
}

// On the grass, clear of the tree shadow and the mulch bed.
function onLawn(x: number, y: number): boolean {
    const inBed = x >= MULCH.x - 2 && x < MULCH.x + MULCH.width + 2 && y >= MULCH.y - 2 && y < MULCH.y + MULCH.height + 3;

    return y >= LAWN_TOP + 4 && !inBed;
}

// Every other pixel, for a dithered band between two colors.
function checker(x: number, y: number, width: number, height: number): string {
    const parts: string[] = [];

    for (let row = y; row < y + height; row++) {
        for (let col = x + (row % 2); col < x + width; col += 2) {
            parts.push(rectPath(col, row, 1, 1));
        }
    }

    return parts.join(' ');
}

// Random marks, `width` x `height` pixels each, on about `share` of the pixels where `where` is true.
function scatter(seed: number, share: number, width: number, where: (x: number, y: number) => boolean, height = 1): string {
    const parts: string[] = [];

    for (let y = 0; y < HEIGHT; y++) {
        for (let x = 0; x < WIDTH; x++) {
            if (where(x, y) && noise(x, y, 20 + seed) < share) {
                parts.push(rectPath(x, y, width, height));
            }
        }
    }

    return parts.join(' ');
}

// One 1-pixel column per x, from `top(x)` down to `bottom`.
function columns(top: (x: number) => number, bottom: number): string {
    const parts: string[] = [];

    for (let x = 0; x < WIDTH; x++) {
        const y = top(x);
        parts.push(rectPath(x, y, 1, bottom - y));
    }

    return parts.join(' ');
}

// Mowed bands across the lawn, every other `band` rows, with a dithered row above and below each.
function stripes(top: number, band: number): string {
    const parts: string[] = [];

    for (let y = top; y < HEIGHT; y += band * 2) {
        parts.push(checker(0, y - 1, WIDTH, 1), rectPath(0, y, WIDTH, Math.min(band, HEIGHT - y)), checker(0, y + band, WIDTH, 1));
    }

    return parts.join(' ');
}

function roundedRect(x: number, y: number, width: number, height: number, corner: number): string {
    const parts: string[] = [];

    for (let row = 0; row < height; row++) {
        const fromEdge = Math.min(row, height - 1 - row);
        const inset = fromEdge < corner ? Math.round(corner - Math.sqrt(corner ** 2 - (corner - fromEdge) ** 2)) : 0;
        parts.push(rectPath(x + inset, y + row, width - inset * 2, 1));
    }

    return parts.join(' ');
}

// Bits of bark scattered over the mulch bed, away from its rounded corners.
function speckles(seed: number, share: number, width: number): string {
    const inBed = (x: number, y: number) => x >= MULCH.x + 6 && x < MULCH.x + MULCH.width - 8
        && y >= MULCH.y + 4 && y < MULCH.y + MULCH.height - 4;

    return scatter(10 + seed, share, width, inBed);
}
