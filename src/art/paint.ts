// Paints SVG-style paths one pixel row at a time, so every edge stays crisp.
// A "target" is anything that can fill a rectangle: a Phaser Graphics object in the game,
// or a PixelBuffer when the map script writes tiles.png.
import type { GameObjects } from 'phaser';
import { colorNumber, type ColorName } from '../palette.ts';
import { pathToSpans, type Span } from './svgPath.ts';

export type Offset = [number, number];

export interface Layer {
    color: ColorName;
    path: string;
    // Paint the path once at each offset (for repeating patterns). Defaults to [[0, 0]].
    at?: Offset[];
    alpha?: number;
    // Only pixels inside this path are painted. Offsets in `at` do not move it.
    clip?: string;
}

// A small picture that repeats in both directions from (0, 0), like an SVG <pattern>.
export interface Pattern {
    width: number;
    height: number;
    layers: Layer[];
}

export interface PixelTarget {
    fillRect(x: number, y: number, width: number, height: number, color: number, alpha: number): void;
}

export interface DrawOptions {
    // Where the art's (0, 0) lands on the target.
    x?: number;
    y?: number;
    // When set, nothing is drawn outside a box of this size, and `mirror` flips the art inside it.
    width?: number;
    height?: number;
    mirror?: boolean;
}

export function drawLayers(target: PixelTarget, layers: Layer[], options: DrawOptions = {}): void {
    const { x = 0, y = 0, width = Infinity, height = Infinity, mirror = false } = options;

    for (const layer of layers) {
        const color = colorNumber(layer.color);
        const alpha = layer.alpha ?? 1;

        const spans = pathToSpans(layer.path);
        const clipRows = layer.clip ? spansByRow(pathToSpans(layer.clip)) : null;

        for (const [dx, dy] of layer.at ?? [[0, 0]]) {
            for (const span of spans) {
                const row = span.y + dy;
                const left = Math.max(span.x + dx, 0);
                const right = Math.min(span.x + dx + span.width, width);

                if (row < 0 || row >= height || right <= left) {
                    continue;
                }

                for (const [from, to] of clipRows ? overlaps(clipRows.get(row) ?? [], left, right) : [[left, right]]) {
                    const drawLeft = mirror ? width - to : from;
                    target.fillRect(x + drawLeft, y + row, to - from, 1, color, alpha);
                }
            }
        }
    }
}

// Fills the inside of `clipPath` with the pattern, the way an SVG fill="url(#pattern)" does.
export function patternFill(pattern: Pattern, clipPath: string): Layer[] {
    const clip = pathToSpans(clipPath);
    if (clip.length === 0) {
        return [];
    }

    const firstCol = Math.floor(Math.min(...clip.map((span) => span.x)) / pattern.width);
    const lastCol = Math.floor((Math.max(...clip.map((span) => span.x + span.width)) - 1) / pattern.width);
    const firstRow = Math.floor(Math.min(...clip.map((span) => span.y)) / pattern.height);
    const lastRow = Math.floor(Math.max(...clip.map((span) => span.y)) / pattern.height);
    const at: Offset[] = [];

    for (let row = firstRow; row <= lastRow; row++) {
        for (let col = firstCol; col <= lastCol; col++) {
            at.push([col * pattern.width, row * pattern.height]);
        }
    }

    return pattern.layers.map((layer) => ({ ...layer, at, clip: clipPath }));
}

function spansByRow(spans: Span[]): Map<number, Span[]> {
    const rows = new Map<number, Span[]>();

    for (const span of spans) {
        rows.set(span.y, [...(rows.get(span.y) ?? []), span]);
    }

    return rows;
}

function overlaps(clipSpans: Span[], left: number, right: number): [number, number][] {
    return clipSpans
        .map((span): [number, number] => [Math.max(left, span.x), Math.min(right, span.x + span.width)])
        .filter(([from, to]) => to > from);
}

export function graphicsTarget(graphics: GameObjects.Graphics): PixelTarget {
    return {
        fillRect(x, y, width, height, color, alpha) {
            graphics.fillStyle(color, alpha);
            graphics.fillRect(x, y, width, height);
        }
    };
}
