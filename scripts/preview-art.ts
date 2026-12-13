// Saves a Layer[] from src/art/ as a PNG, so you can look at placeholder art without starting the game.
// Usage: node --experimental-strip-types scripts/preview-art.ts <module> <export> <width> <height> <out.png> [scale]
// Example: ... scripts/preview-art.ts src/art/titleBackground.ts TITLE_BACKGROUND 480 270 /tmp/title.png 2
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { drawLayers } from '../src/art/paint.ts';
import { createPixelBuffer, pixelBufferTarget } from '../src/art/pixelBuffer.ts';
import { encodePng } from './png.ts';

const [modulePath, exportName, width, height, out, scale = '1'] = process.argv.slice(2);
const layers = (await import(pathToFileURL(resolve(modulePath)).href))[exportName];
const small = createPixelBuffer(Number(width), Number(height));
drawLayers(pixelBufferTarget(small), layers);

const zoom = Number(scale);
const image = createPixelBuffer(small.width * zoom, small.height * zoom);
for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
        const from = (Math.floor(y / zoom) * small.width + Math.floor(x / zoom)) * 4;
        image.data.set(small.data.subarray(from, from + 4), (y * image.width + x) * 4);
    }
}

writeFileSync(out, encodePng(image));
console.log(`Wrote ${out} (${image.width}x${image.height} pixels)`);
