// Turns pixel art into files a browser can use as a page icon: a bigger copy with hard edges, and an SVG.
import { createPixelBuffer, pixelAt, type PixelBuffer } from '../src/art/pixelBuffer.ts';

const BYTES_PER_PIXEL = 4;

export function scaleUp(image: PixelBuffer, factor: number): PixelBuffer {
    const big = createPixelBuffer(image.width * factor, image.height * factor);

    for (let y = 0; y < big.height; y++) {
        for (let x = 0; x < big.width; x++) {
            const from = (Math.floor(y / factor) * image.width + Math.floor(x / factor)) * BYTES_PER_PIXEL;
            big.data.set(image.data.subarray(from, from + BYTES_PER_PIXEL), (y * big.width + x) * BYTES_PER_PIXEL);
        }
    }
    return big;
}

// One <rect> for each run of one color in a row, which keeps the file small.
export function toSvg(image: PixelBuffer): string {
    const rects: string[] = [];

    for (let y = 0; y < image.height; y++) {
        let start = 0;
        for (let x = 1; x <= image.width; x++) {
            if (x < image.width && sameColor(image, start, x, y)) {
                continue;
            }
            const fill = fillOf(image, start, y);
            if (fill) {
                rects.push(`<rect x="${start}" y="${y}" width="${x - start}" height="1" fill="${fill}"/>`);
            }
            start = x;
        }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${image.width} ${image.height}" shape-rendering="crispEdges">\n`
        + `${rects.join('\n')}\n</svg>\n`;
}

function sameColor(image: PixelBuffer, x1: number, x2: number, y: number): boolean {
    return pixelAt(image, x1, y).join() === pixelAt(image, x2, y).join();
}

function fillOf(image: PixelBuffer, x: number, y: number): string | null {
    const [red, green, blue, alpha] = pixelAt(image, x, y);
    if (alpha === 0) {
        return null;
    }
    return '#' + [red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('');
}
