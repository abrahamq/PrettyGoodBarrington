// Art for Burst Pipe: the 480x270 basement (block wall, copper pipes, fuse box, stepladder), the pipe joints with their
// tape and cracks, and the wrench. Positions come from src/data/pipeBurst.ts.
import { PIPE_BURST, PIPE_ROOM } from '../data/pipeBurst.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';
import type { ColorName } from '../palette.ts';
import type { Layer } from './paint.ts';
import { rectPath } from './svgPath.ts';

export const JOINT_WIDTH = 22;
export const JOINT_HEIGHT = 18;
export const WRENCH = { width: 19, height: 39, gripX: 9, gripY: 11 };
// Where the handyman's feet go: the top step of the ladder.
export const LADDER_TOP = { x: 42, y: 212 };

const { floorY, ceiling, cols, rows, mainX } = PIPE_ROOM;
const BLOCK = { width: 32, height: 14 };

function rect(color: ColorName, x: number, y: number, width: number, height: number): Layer {
    return { color, path: rectPath(x, y, width, height) };
}

function levelPipe(x: number, y: number, width: number): Layer[] {
    return [rect('ink', x, y - 6, width, 12), rect('copper', x, y - 5, width, 10), rect('copperLight', x, y - 4, width, 2), rect('copperDark', x, y + 3, width, 2)];
}

function uprightPipe(x: number, y: number, height: number): Layer[] {
    return [rect('ink', x - 6, y, 12, height), rect('copper', x - 5, y, 10, height), rect('copperLight', x - 4, y, 2, height), rect('copperDark', x + 3, y, 2, height)];
}

function wall(): Layer[] {
    const blocks: string[] = [];
    const paleBlocks: string[] = [];

    for (let row = 0; row * BLOCK.height < floorY; row++) {
        for (let x = row % 2 === 0 ? 0 : -BLOCK.width / 2; x < GAME_WIDTH; x += BLOCK.width) {
            const list = (x * 7 + row * 13) % 5 === 0 ? paleBlocks : blocks;
            list.push(rectPath(x + 1, row * BLOCK.height + 1, BLOCK.width - 2, BLOCK.height - 2));
        }
    }

    return [
        rect('basementMortar', 0, 0, GAME_WIDTH, GAME_HEIGHT),
        { color: 'basementBlock', path: blocks.join(' ') },
        { color: 'basementBlockLight', path: paleBlocks.join(' ') },
        rect('nyJacket', 0, 0, GAME_WIDTH, ceiling),
        rect('basementFloor', 0, floorY, GAME_WIDTH, GAME_HEIGHT - floorY),
        rect('ink', 0, floorY, GAME_WIDTH, 2)
    ];
}

// Its bottom edge is where the water must not reach.
function fuseBox(): Layer[] {
    const bottom = floorY - PIPE_BURST.floodPx;
    const bolt = [4, 3, 2, 1, 3, 2, 1, 0].map((x, row) => rectPath(307 + x * 2, bottom - 22 + row * 2, 4, 2)).join(' ');

    return [
        rect('ink', 311, bottom - 38, 2, 10),
        rect('ink', 298, bottom - 28, 28, 28),
        rect('steamGreyDark', 300, bottom - 26, 24, 24),
        rect('steamGrey', 302, bottom - 24, 20, 20),
        { color: 'sunriseGold', path: bolt }
    ];
}

function stepladder(): Layer[] {
    const top = LADDER_TOP.y;

    return [
        rect('ink', 22, top, 40, 5), rect('counterTop', 23, top + 1, 38, 3),
        rect('ink', 25, top + 4, 4, floorY - top - 4), rect('ink', 55, top + 4, 4, floorY - top - 4),
        rect('ink', 25, 226, 34, 4), rect('ink', 25, 238, 34, 4)
    ];
}

export const BASEMENT: Layer[] = [
    ...wall(),
    ...uprightPipe(mainX, ceiling, floorY - ceiling),
    ...uprightPipe(cols[1], ceiling, rows[0] - ceiling),
    ...uprightPipe(cols[2], rows[0], rows[1] - rows[0]),
    ...uprightPipe(cols[0], rows[1], rows[2] - rows[1]),
    ...uprightPipe(cols[4], rows[1], rows[2] - rows[1]),
    ...uprightPipe(cols[3], rows[2], floorY - rows[2]),
    ...rows.flatMap((y) => [
        ...levelPipe(mainX, y, GAME_WIDTH - mainX),
        rect('ink', mainX - 9, y - 9, 18, 18), rect('copper', mainX - 8, y - 8, 16, 16),
        rect('copperLight', mainX - 8, y - 7, 16, 3), rect('copperDark', mainX - 8, y + 5, 16, 3)
    ]),
    ...fuseBox(),
    ...stepladder()
];

export const JOINT: Layer[] = [
    rect('ink', 0, 0, 22, 18), rect('copper', 1, 1, 20, 16), rect('copperLight', 1, 2, 20, 3), rect('copperDark', 1, 14, 20, 3),
    rect('ink', 4, 1, 1, 16), rect('ink', 17, 1, 1, 16)
];

export const TAPED_JOINT: Layer[] = [
    ...JOINT,
    rect('steelLight', 5, 0, 12, 18), rect('steamGrey', 5, 6, 12, 1), rect('steamGrey', 5, 12, 12, 1), rect('white', 5, 0, 12, 2)
];

// The cracks go on top of a joint.
export const SMALL_CRACK: Layer[] = [rect('ink', 8, 3, 3, 4), rect('ink', 10, 6, 3, 5), rect('ink', 8, 10, 3, 4)];
export const BIG_CRACK: Layer[] = [...SMALL_CRACK, rect('ink', 4, 5, 4, 2), rect('ink', 13, 10, 5, 2), rect('ink', 13, 3, 2, 3)];

export const WRENCH_ART: Layer[] = [
    rect('ink', 6, 13, 8, 26), rect('bizenRed', 8, 14, 4, 24),
    rect('ink', 0, 1, 19, 13), rect('steelLight', 2, 3, 15, 9), rect('ink', 6, 0, 7, 8), rect('steamGrey', 2, 10, 15, 2)
];
