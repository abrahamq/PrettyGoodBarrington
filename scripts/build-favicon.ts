// Draws the page icon (a 16x16 sunset over Main Street, from the title screen) and writes it to public/:
// favicon.svg for browsers that take SVG, favicon-32.png for the rest, and apple-touch-icon.png and icon-512.png for
// phone home screens (public/manifest.webmanifest lists both).
import { writeFileSync } from 'node:fs';
import { drawLayers, type Layer } from '../src/art/paint.ts';
import { createPixelBuffer, pixelBufferTarget, type PixelBuffer } from '../src/art/pixelBuffer.ts';
import { scaleUp, toSvg } from './pixelExport.ts';
import { encodePng } from './png.ts';

const SIZE = 16;

const SCENE: Layer[] = [
    { color: 'duskTop', path: 'M0 0h16v4h-16z' },
    { color: 'duskHigh', path: 'M0 4h16v2h-16z' },
    { color: 'duskMid', path: 'M0 6h16v2h-16z' },
    { color: 'duskLow', path: 'M0 8h16v2h-16z' },
    { color: 'duskGlow', path: 'M0 10h16v2h-16z' },
    { color: 'cream', path: 'M3 1h1v1h-1z M12 2h1v1h-1z M7 3h1v1h-1z' },
    { color: 'sunlight', path: 'M10 5h3v1h-3z M9 6h5v6h-5z' },
    { color: 'mountainNear', path: 'M4 7h2v1h-2z M3 8h4v1h-4z M1 9h8v1h-8z M0 10h10v1h-10z M0 11h16v1h-16z' },
    { color: 'skyline', path: 'M0 12h16v4h-16z M2 9h1v3h-1z M1 10h3v2h-3z M6 11h3v1h-3z M12 10h3v2h-3z' },
    { color: 'gold', path: 'M2 11h1v1h-1z M7 12h1v1h-1z M13 11h1v1h-1z M4 13h1v1h-1z M10 13h1v1h-1z M13 13h1v1h-1z' },
    { color: 'road', path: 'M0 15h16v1h-16z' }
];

function draw(roundCorners: boolean): PixelBuffer {
    const image = createPixelBuffer(SIZE, SIZE);
    const layers = roundCorners ? SCENE.map((layer) => ({ ...layer, clip: CLIP })) : SCENE;
    drawLayers(pixelBufferTarget(image), layers);
    return image;
}

// Everything but the four corner pixels.
const CLIP = 'M1 0h14v1h-14z M0 1h16v14h-16z M1 15h14v1h-14z';

const icon = draw(true);
const files: [string, string | Uint8Array][] = [
    ['public/favicon.svg', toSvg(icon)],
    ['public/favicon-32.png', encodePng(scaleUp(icon, 2))],
    // A phone draws its own rounded mask, and shows clear pixels as black, so this one has square corners.
    ['public/apple-touch-icon.png', encodePng(scaleUp(draw(false), 12))],
    ['public/icon-512.png', encodePng(scaleUp(draw(false), 32))]
];

for (const [path, contents] of files) {
    writeFileSync(path, contents);
    console.log(`Wrote ${path}`);
}

if (process.argv.includes('--preview')) {
    const path = process.argv[process.argv.indexOf('--preview') + 1];
    writeFileSync(path, encodePng(scaleUp(icon, 16)));
    console.log(`Wrote ${path}`);
}
