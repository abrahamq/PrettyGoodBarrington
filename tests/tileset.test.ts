// Checks the overworld tileset: names, which tiles block movement, and that each tile paints only its own cell.
import { describe, expect, it } from 'vitest';
import { createPixelBuffer, pixelAt, pixelBufferTarget } from '../src/art/pixelBuffer.ts';
import { TILE_ART, TILE_NAMES, TILESET_COLUMNS, TILESET_HEIGHT, TILESET_WIDTH, drawTileset, tileGid, tilesetForMap } from '../src/map/tileset.ts';

describe('tile names', () => {
    it('fits in the 8-column sheet with no repeats', () => {
        expect(new Set(TILE_NAMES).size).toBe(TILE_NAMES.length);
        expect(TILESET_WIDTH).toBe(TILESET_COLUMNS * 16);
        expect(TILESET_HEIGHT).toBe(Math.ceil(TILE_NAMES.length / TILESET_COLUMNS) * 16);
    });

    it('numbers tiles from 1, the way Tiled does (0 means empty)', () => {
        expect(tileGid(TILE_NAMES[0])).toBe(1);
        expect(tileGid('road')).toBe(TILE_NAMES.indexOf('road') + 1);
    });
});

// Maps made in Tiled store tile ids, so a tile that moves in the sheet would change every saved map.
const TOWN_TILES_BEFORE_THE_REDRAW = [
    'grass', 'grassFlowers', 'paver', 'paverCurbSouth', 'paverCurbNorth', 'paverCurbEast', 'paverCurbWest',
    'paverCurbSouthEast', 'paverCurbSouthWest', 'paverCurbNorthEast', 'paverCurbNorthWest', 'road', 'roadLine',
    'crosswalkWest', 'crosswalkEast', 'water', 'waterBank', 'boardwalk', 'roofPurple', 'roofRed', 'roofTeal',
    'roofGreen', 'roofSlate', 'wallCream', 'wallBrick', 'wallPink', 'wallWhite', 'wallSage', 'wallNavy',
    'wallMustard', 'treeTrunk', 'lampPost', 'carTopLeft', 'carTopMiddle', 'carTopRight', 'carLeft', 'carMiddle', 'carRight', 'streetSign', 'planter', 'sandwichBoard',
    'treeCanopy', 'lampHead', 'window', 'windowLit', 'door', 'doorGlass', 'awningRed', 'awningMint',
    'grassMowed', 'flagPole', 'flagTop'
];
const HEDGE_TILES = [0, 1, 2].flatMap((row) => [0, 1, 2, 3, 4, 5].map((col) => `hedge${col}x${row}`));

describe('tile ids', () => {
    it('keeps every older tile at its id, with new tiles after them', () => {
        const older = [...TOWN_TILES_BEFORE_THE_REDRAW, ...HEDGE_TILES];

        expect(TILE_NAMES.slice(0, older.length)).toEqual(older);
        expect(TILE_NAMES.length).toBeGreaterThan(older.length);
    });
});

describe('blocking', () => {
    it('blocks water, walls, and roofs', () => {
        expect(TILE_ART.water.blocks).toBe(true);
        expect(TILE_ART.wallBrick.blocks).toBe(true);
        expect(TILE_ART.roofRed.blocks).toBe(true);
    });

    it('lets the player walk on grass, sidewalks, roads, and boardwalks', () => {
        for (const name of ['grass', 'paver', 'road', 'crosswalkWest', 'boardwalk'] as const) {
            expect(TILE_ART[name].blocks).toBe(false);
        }
    });

    it('blocks the street furniture, but not the road markings', () => {
        for (const name of ['fence', 'bench', 'bistroTable', 'wallTeal'] as const) {
            expect(TILE_ART[name].blocks, name).toBe(true);
        }
        for (const name of ['roadDashEast', 'roadDashWest'] as const) {
            expect(TILE_ART[name].blocks, name).toBe(false);
        }
    });

    it('puts the blocking flag in the Tiled tileset, so it survives edits in Tiled', () => {
        const tileset = tilesetForMap();
        const water = tileset.tiles.find((tile) => tile.id === tileGid('water') - 1);

        expect(water?.properties).toEqual([{ name: 'blocks', type: 'bool', value: true }]);
        expect(tileset.tilecount).toBe(TILE_NAMES.length);
    });
});

describe('drawTileset', () => {
    it('never paints across a cell border', () => {
        const rects: number[][] = [];
        drawTileset({ fillRect: (x, y, width, height) => rects.push([x, y, width, height]) });

        for (const [x, y, width, height] of rects) {
            expect(Math.floor(x / 16)).toBe(Math.floor((x + width - 1) / 16));
            expect(Math.floor(y / 16)).toBe(Math.floor((y + height - 1) / 16));
        }
    });

    it('paints something in every tile', () => {
        const painted = new Set<number>();
        drawTileset({
            fillRect: (x, y) => painted.add(Math.floor(y / 16) * TILESET_COLUMNS + Math.floor(x / 16))
        });

        expect(painted.size).toBe(TILE_NAMES.length);
    });

    it('fills the ground, wall, and roof tiles edge to edge, so they repeat with no gaps', () => {
        const sheet = createPixelBuffer(TILESET_WIDTH, TILESET_HEIGHT);
        drawTileset(pixelBufferTarget(sheet));
        const solid = TILE_NAMES.filter((name) => /^(grass|paver|road|crosswalk|water|boardwalk|roof|wall)/.test(name));

        for (const name of solid) {
            const index = tileGid(name) - 1;
            const left = (index % TILESET_COLUMNS) * 16;
            const top = Math.floor(index / TILESET_COLUMNS) * 16;

            for (let y = 0; y < 16; y++) {
                for (let x = 0; x < 16; x++) {
                    expect(pixelAt(sheet, left + x, top + y)[3], `${name} at ${x},${y}`).toBe(255);
                }
            }
        }
    });

    it('paints the grass tile in the grass color', () => {
        const sheet = createPixelBuffer(TILESET_WIDTH, TILESET_HEIGHT);
        drawTileset(pixelBufferTarget(sheet));
        const index = tileGid('grass') - 1;
        const x = (index % TILESET_COLUMNS) * 16;
        const y = Math.floor(index / TILESET_COLUMNS) * 16;

        expect(pixelAt(sheet, x, y)).toEqual([0x7b, 0xb4, 0x54, 255]);
    });
});
