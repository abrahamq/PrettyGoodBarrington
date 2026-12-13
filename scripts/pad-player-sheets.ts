// One-off for the move from 12x16 to 16x24 character frames: pads the hand-painted player sheets in
// public/assets/sprites/ so every painted pixel stays. Each old frame lands in the middle of its new frame, feet on
// the bottom row. A sheet that already has the new size is skipped, so a second run changes nothing.
import { readFileSync, writeFileSync } from 'node:fs';
import {
    CHARACTER_HEIGHT, CHARACTER_WIDTH, PLAYER_FRAMES_PER_ROW, PLAYER_ROWS, PLAYER_SHEET_HEIGHT, PLAYER_SHEET_WIDTH,
    playerTextureKey, spriteUrl
} from '../src/art/people.ts';
import { createPixelBuffer, type PixelBuffer } from '../src/art/pixelBuffer.ts';
import { CHARACTER_IDS } from '../src/data/characters.ts';
import { decodePng, encodePng } from './png.ts';

const OLD_WIDTH = 12;
const OLD_HEIGHT = 16;
const PAD_LEFT = (CHARACTER_WIDTH - OLD_WIDTH) / 2;
const PAD_TOP = CHARACTER_HEIGHT - OLD_HEIGHT;

function padFrames(old: PixelBuffer): PixelBuffer {
    const sheet = createPixelBuffer(PLAYER_SHEET_WIDTH, PLAYER_SHEET_HEIGHT);

    for (let y = 0; y < old.height; y++) {
        for (let x = 0; x < old.width; x++) {
            const newX = Math.floor(x / OLD_WIDTH) * CHARACTER_WIDTH + PAD_LEFT + (x % OLD_WIDTH);
            const newY = Math.floor(y / OLD_HEIGHT) * CHARACTER_HEIGHT + PAD_TOP + (y % OLD_HEIGHT);
            const from = (y * old.width + x) * 4;

            sheet.data.set(old.data.subarray(from, from + 4), (newY * sheet.width + newX) * 4);
        }
    }

    return sheet;
}

for (const character of CHARACTER_IDS) {
    const path = `public/${spriteUrl(playerTextureKey(character))}`;
    const image = decodePng(readFileSync(path));

    if (image.width === PLAYER_SHEET_WIDTH && image.height === PLAYER_SHEET_HEIGHT) {
        console.log(`Skipped ${path} (already ${image.width}x${image.height})`);
    } else if (image.width === OLD_WIDTH * PLAYER_FRAMES_PER_ROW && image.height === OLD_HEIGHT * PLAYER_ROWS.length) {
        writeFileSync(path, encodePng(padFrames(image)));
        console.log(`Padded ${path} from ${image.width}x${image.height} to ${PLAYER_SHEET_WIDTH}x${PLAYER_SHEET_HEIGHT}`);
    } else {
        throw new Error(`${path} is ${image.width}x${image.height}: not an old or a new player sheet`);
    }
}
