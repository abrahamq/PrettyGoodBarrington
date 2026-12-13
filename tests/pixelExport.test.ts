// Checks the helpers that turn pixel art into the favicon files.
import { describe, expect, it } from 'vitest';
import { createPixelBuffer, pixelAt } from '../src/art/pixelBuffer.ts';
import { scaleUp, toSvg } from '../scripts/pixelExport.ts';

const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];
const CLEAR = [0, 0, 0, 0];

function image(width: number, height: number, pixels: number[][]) {
    const buffer = createPixelBuffer(width, height);
    buffer.data.set(pixels.flat());
    return buffer;
}

describe('scaleUp', () => {
    it('turns each pixel into a square block', () => {
        const big = scaleUp(image(2, 1, [RED, BLUE]), 3);

        expect([big.width, big.height]).toEqual([6, 3]);
        expect(pixelAt(big, 0, 0)).toEqual(RED);
        expect(pixelAt(big, 2, 2)).toEqual(RED);
        expect(pixelAt(big, 3, 0)).toEqual(BLUE);
        expect(pixelAt(big, 5, 2)).toEqual(BLUE);
    });
});

describe('toSvg', () => {
    it('writes one crisp rect for each run of one color, and skips clear pixels', () => {
        const svg = toSvg(image(3, 2, [RED, RED, BLUE, CLEAR, BLUE, BLUE]));

        expect(svg).toContain('viewBox="0 0 3 2"');
        expect(svg).toContain('shape-rendering="crispEdges"');
        expect(svg.match(/<rect /g)).toHaveLength(3);
        expect(svg).toContain('<rect x="0" y="0" width="2" height="1" fill="#ff0000"/>');
        expect(svg).toContain('<rect x="2" y="0" width="1" height="1" fill="#0000ff"/>');
        expect(svg).toContain('<rect x="1" y="1" width="2" height="1" fill="#0000ff"/>');
    });
});
