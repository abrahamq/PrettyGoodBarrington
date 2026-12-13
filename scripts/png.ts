// Turns an RGBA pixel buffer into the bytes of a PNG file and back, using Node's built-in zlib (no extra packages).
// PNG layout: an 8-byte signature, then chunks (IHDR size and color type, IDAT compressed pixels, IEND).
import { crc32, deflateSync, inflateSync } from 'node:zlib';
import { createPixelBuffer, type PixelBuffer } from '../src/art/pixelBuffer.ts';

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const BIT_DEPTH = 8;
const COLOR_TYPE_RGBA = 6;
const BYTES_PER_PIXEL = 4;

export function encodePng(image: PixelBuffer): Uint8Array {
    const header = new Uint8Array(13);
    const view = new DataView(header.buffer);
    view.setUint32(0, image.width);
    view.setUint32(4, image.height);
    header[8] = BIT_DEPTH;
    header[9] = COLOR_TYPE_RGBA;

    return concat([
        new Uint8Array(SIGNATURE),
        chunk('IHDR', header),
        chunk('IDAT', deflateSync(rowsWithFilterBytes(image))),
        chunk('IEND', new Uint8Array(0))
    ]);
}

// Reads only what the sprite tools save: 8 bits per channel, RGBA, not interlaced.
export function decodePng(bytes: Uint8Array): PixelBuffer {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const compressed: Uint8Array[] = [];
    let image: PixelBuffer | null = null;

    for (let offset = SIGNATURE.length; offset < bytes.length;) {
        const length = view.getUint32(offset);
        const type = new TextDecoder().decode(bytes.subarray(offset + 4, offset + 8));
        const data = bytes.subarray(offset + 8, offset + 8 + length);

        if (type === 'IHDR') {
            if (data[8] !== BIT_DEPTH || data[9] !== COLOR_TYPE_RGBA || data[12] !== 0) {
                throw new Error('decodePng reads only 8-bit RGBA PNGs that are not interlaced');
            }
            image = createPixelBuffer(view.getUint32(offset + 8), view.getUint32(offset + 12));
        } else if (type === 'IDAT') {
            compressed.push(data);
        } else if (type === 'IEND') {
            break;
        }

        offset += 12 + length;
    }

    if (!image) {
        throw new Error('decodePng found no IHDR chunk');
    }

    unfilterRows(inflateSync(concat(compressed)), image);
    return image;
}

// Undoes the per-row filters: each byte was stored as its difference from a guess made from the bytes to its
// left (a), above (b), and above-left (c).
function unfilterRows(raw: Uint8Array, image: PixelBuffer): void {
    const rowLength = image.width * BYTES_PER_PIXEL;

    for (let row = 0; row < image.height; row++) {
        const filter = raw[row * (rowLength + 1)];
        const rowStart = row * rowLength;

        for (let i = 0; i < rowLength; i++) {
            const a = i >= BYTES_PER_PIXEL ? image.data[rowStart + i - BYTES_PER_PIXEL] : 0;
            const b = row > 0 ? image.data[rowStart + i - rowLength] : 0;
            const c = row > 0 && i >= BYTES_PER_PIXEL ? image.data[rowStart + i - rowLength - BYTES_PER_PIXEL] : 0;

            image.data[rowStart + i] = raw[row * (rowLength + 1) + 1 + i] + filterGuess(filter, a, b, c);
        }
    }
}

function filterGuess(filter: number, a: number, b: number, c: number): number {
    switch (filter) {
        case 0: return 0;
        case 1: return a;
        case 2: return b;
        case 3: return (a + b) >> 1;
        case 4: return paeth(a, b, c);
        default: throw new Error(`Unknown PNG row filter: ${filter}`);
    }
}

function paeth(a: number, b: number, c: number): number {
    const estimate = a + b - c;
    const [da, db, dc] = [Math.abs(estimate - a), Math.abs(estimate - b), Math.abs(estimate - c)];

    if (da <= db && da <= dc) {
        return a;
    }
    return db <= dc ? b : c;
}

// Each row starts with a filter byte; 0 means "no filter", so the raw pixels follow as-is.
function rowsWithFilterBytes(image: PixelBuffer): Uint8Array {
    const rowLength = image.width * 4;
    const raw = new Uint8Array(image.height * (rowLength + 1));

    for (let row = 0; row < image.height; row++) {
        raw.set(image.data.subarray(row * rowLength, (row + 1) * rowLength), row * (rowLength + 1) + 1);
    }

    return raw;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
    const typeBytes = new TextEncoder().encode(type);
    const typeAndData = concat([typeBytes, data]);
    const out = new Uint8Array(4 + typeAndData.length + 4);
    const view = new DataView(out.buffer);

    view.setUint32(0, data.length);
    out.set(typeAndData, 4);
    view.setUint32(4 + typeAndData.length, crc32(typeAndData) >>> 0);

    return out;
}

function concat(parts: Uint8Array[]): Uint8Array {
    const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
    let offset = 0;

    for (const part of parts) {
        out.set(part, offset);
        offset += part.length;
    }

    return out;
}
