// The overworld tileset: every 16x16 tile, drawn in the style of docs/mocks/Overworld.dc.html (the 480x270 view).
// The game paints it into the "tiles" texture at startup, and `npm run build:map` saves the same art
// as public/maps/tiles.png, so Tiled shows exactly what the game shows.
// Tiles in the `buildings` layer draw on a clear background over the ground; `decor` tiles draw above the player.
// A tile's position in TILE_ART is its id: Tiled numbers tiles from 1 (0 means "no tile").
import type { Layer, Offset, PixelTarget } from '../art/paint.ts';
import { MAP_HEDGE, MAP_HEDGE_POLE_X, mapHedgeLayers } from '../art/hedge.ts';
import { drawLayers } from '../art/paint.ts';
import { rectPath } from '../art/svgPath.ts';
import type { ColorName } from '../palette.ts';
import type { TiledTileset } from './tiled.ts';

export interface TileArt {
    blocks: boolean;
    layers: Layer[];
}

export const TILESET_NAME = 'tiles';
export const TILESET_COLUMNS = 8;
const SIZE = 16;

const FULL = rectPath(0, 0, SIZE, SIZE);
const EVERY_8: Offset[] = [[0, 0], [8, 0], [0, 8], [8, 8]];
const EVERY_8_BY_4: Offset[] = [[0, 0], [8, 0], [0, 4], [8, 4], [0, 8], [8, 8], [0, 12], [8, 12]];
const SIDING = 'M0 3h16v1h-16z M0 7h16v1h-16z M0 11h16v1h-16z M0 15h16v1h-16z';

// One character per pixel for the hand-drawn props; '.' is a clear pixel.
const PIXEL_COLORS: Record<string, ColorName> = {
    '#': 'ink',
    l: 'leafLight',
    g: 'leaf',
    d: 'leafDark',
    b: 'bark',
    w: 'wood',
    B: 'carBlue',
    D: 'carBlueDark',
    G: 'glassLight',
    r: 'awning',
    y: 'gold',
    s: 'steel'
};

function pixels(rows: string[], top = 0): Layer[] {
    const paths = new Map<ColorName, string[]>();

    rows.forEach((row, index) => {
        for (const run of row.matchAll(/([^.])\1*/g)) {
            const color = PIXEL_COLORS[run[1]];
            paths.set(color, [...(paths.get(color) ?? []), rectPath(run.index, top + index, run[0].length, 1)]);
        }
    });

    return [...paths].map(([color, parts]) => ({ color, path: parts.join(' ') }));
}

function shiftedTo(layers: Layer[], offset: Offset): Layer[] {
    return layers.map((layer) => ({ ...layer, at: [offset] }));
}

// One 16x16 tile cut from a bigger picture; `col` and `row` count tiles from the picture's top left.
function piece(picture: Layer[], col: number, row = 0): Layer[] {
    return shiftedTo(picture, [-col * SIZE, -row * SIZE]);
}

const GRASS: Layer[] = [
    { color: 'grass', path: FULL },
    { color: 'grassDark', path: 'M3 4h1v2h-1z M4 3h1v1h-1z M11 10h1v2h-1z M12 9h1v1h-1z M7 13h1v1h-1z' },
    { color: 'grassLight', path: 'M8 1h2v1h-2z M1 11h2v1h-2z M13 5h1v1h-1z' }
];
const PAVER: Layer[] = [
    { color: 'paver', path: FULL },
    { color: 'paverJoint', path: 'M0 7h8v1h-8z M7 0h1v7h-1z', at: EVERY_8 },
    { color: 'paverLight', path: 'M0 0h7v1h-7z', at: EVERY_8 }
];
const ROAD: Layer[] = [
    { color: 'road', path: FULL },
    { color: 'asphaltSpeck', path: 'M1 2h1v1h-1z M5 6h1v1h-1z M6 1h1v1h-1z', at: EVERY_8 }
];
const WATER: Layer[] = [
    { color: 'sky', path: FULL },
    { color: 'waterLight', path: 'M2 4h4v1h-4z M10 11h4v1h-4z M11 3h2v1h-2z M3 12h2v1h-2z' },
    { color: 'waterDeep', path: 'M7 7h3v1h-3z M13 14h2v1h-2z' }
];
// The mockup's curb is 2 pixels along Main Street and 1 pixel along the side streets.
const CURB = {
    north: { color: 'curbStone', path: 'M0 0h16v2h-16z' },
    south: { color: 'curbStone', path: 'M0 14h16v2h-16z' },
    east: { color: 'curbStone', path: 'M15 0h1v16h-1z' },
    west: { color: 'curbStone', path: 'M0 0h1v16h-1z' }
} satisfies Record<string, Layer>;
// The mockup's bars are 3 pixels on, 3 off. Here the third gap is 1 pixel wider, so the bars repeat every tile.
const CROSSWALK_BARS = [1, 6, 11];

function crosswalk(left: number): TileArt {
    const bars = CROSSWALK_BARS.map((y) => rectPath(left, y, SIZE - 1, 3)).join(' ');

    return { blocks: false, layers: [...ROAD, { color: 'whiteCream', path: bars }] };
}

// The parked car is 48x19, seen from the side, and sits at the bottom of a 48x32 picture: it spans three tiles of
// the near lane and its roof reaches into the lane above.
const CAR: Layer[] = [
    { color: 'ink', path: 'M3 29h42v3h-42z', alpha: 0.25 },
    ...pixels([
        '...........########################.............',
        '..........#BBBBBBBBBBBBBBBBBBBBBBBB#............',
        '..........#BGGGGGGGGGBBBGGGGGGGGGBB#............',
        '..........#BGGGGGGGGGBBBGGGGGGGGGBB#............',
        '..........#BGGGGGGGGGBBBGGGGGGGGGBB#............',
        '..........#BGGGGGGGGGBBBGGGGGGGGGBB#............',
        '..........#BGGGGGGGGGBBBGGGGGGGGGBB#............',
        '..#########BBBBBBBBBBBBBBBBBBBBBBBB############.',
        '.#rBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBByy#',
        '.#rBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBByy#',
        '.#rBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBByy#',
        '.#DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD#',
        '.#DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD#',
        '.#BBBB#########BBBBBBBBBBBBBBBBB#########BBBBBB#',
        '.###############################################',
        '......###sss###.................###sss###.......',
        '......#########.................#########.......',
        '......#########.................#########.......',
        '........######...................######.........'
    ], 13)
];

// The tree is 16x32: the top tile is the canopy the player walks behind, the bottom tile is the trunk that blocks.
const TREE: Layer[] = [
    { color: 'ink', path: 'M2 29h12v3h-12z', alpha: 0.25 },
    ...pixels([
        '....########....',
        '..##lllllggg##..',
        '.#lllllggggggg#.',
        '.#lllggggggggg#.',
        '#lllggggggggggg#',
        '#llggggglgggggg#',
        '#lgggggllgggggd#',
        '#lggggggggggggd#',
        '#lgggggggggggdd#',
        '#gggggggggggddd#',
        '#ggglggggggdddd#',
        '#ggllggggdggddd#',
        '#gggggggddgdddd#',
        '#dgggggdddddddd#',
        '#ddggdddddddddd#',
        '.#dddddddddddd#.',
        '..##dddddddd##..',
        '....###bb###....',
        '......#bb#......',
        '......#bw#......',
        '......#bb#......',
        '......#bb#......',
        '.....#bbbb#.....',
        '.....######.....'
    ], 7)
];

// The big shop windows sit under the awnings. Each is one picture, 16 pixels tall, cut into tiles.
function shopWindow(width: number, glass: ColorName, display: Layer[]): Layer[] {
    return [
        { color: 'ink', path: rectPath(1, 1, width - 2, 13) },
        { color: glass, path: rectPath(2, 2, width - 4, 11) },
        ...display
    ];
}

const BABA_WINDOW = shopWindow(48, 'ovenGlow', [
    { color: 'bark', path: 'M5 5h16v8h-16z M7 4h12v1h-12z' },
    { color: 'fire', path: 'M8 7h10v5h-10z' },
    { color: 'amber', path: 'M26 9h16v2h-16z M28 8h12v1h-12z' },
    { color: 'red', path: 'M30 9h2v1h-2z M35 10h2v1h-2z M39 9h1v1h-1z' }
]);
const SOCO_WINDOW = shopWindow(32, 'glassLight', [
    { color: 'whiteCream', path: 'M4 8h7v5h-7z M22 3h4v2h-4z' },
    { color: 'facadeTan', path: 'M12 8h7v5h-7z' },
    { color: 'bark', path: 'M20 8h7v5h-7z' },
    { color: 'ochre', path: 'M23 5h2v2h-2z' }
]);
const GB_EATS_WINDOW = shopWindow(48, 'glassLight', [
    { color: 'counterSteel', path: 'M2 9h44v4h-44z' },
    { color: 'whiteCream', path: 'M6 7h6v2h-6z M15 7h6v2h-6z M36 2h6v3h-6z M35 3h8v1h-8z' },
    { color: 'amber', path: 'M8 7h2v1h-2z M17 7h2v1h-2z' },
    { color: 'brick', path: 'M25 7h9v2h-9z' },
    { color: 'skinLight', path: 'M37 5h4v3h-4z' }
]);

// The theater canopy: a lit board with a row of bulbs over it.
const MARQUEE: Layer[] = [
    { color: 'gold', path: 'M1 7h2v1h-2z M5 7h2v1h-2z M9 7h2v1h-2z M13 7h2v1h-2z' },
    { color: 'ink', path: 'M0 8h16v8h-16z' },
    { color: 'whiteCream', path: 'M0 9h16v4h-16z' },
    { color: 'red', path: 'M0 13h16v2h-16z' },
    { color: 'ink', path: 'M2 10h3v2h-3z M6 10h2v2h-2z M9 10h5v2h-5z', alpha: 0.5 }
];

// The GB hedge is 6x3 tiles, each a 16x16 piece of one picture, named by column and row: hedge0x0 to hedge5x2.
export const HEDGE_COLUMNS = MAP_HEDGE.width / SIZE;
export const HEDGE_ROWS = MAP_HEDGE.height / SIZE;
type HedgeTileName = `hedge${0 | 1 | 2 | 3 | 4 | 5}x${0 | 1 | 2}`;

export function hedgeTileName(col: number, row: number): HedgeTileName {
    return `hedge${col}x${row}` as HedgeTileName;
}

function hedgeTiles(): Record<HedgeTileName, TileArt> {
    const layers = mapHedgeLayers();
    const tiles = {} as Record<HedgeTileName, TileArt>;

    for (let row = 0; row < HEDGE_ROWS; row++) {
        for (let col = 0; col < HEDGE_COLUMNS; col++) {
            tiles[hedgeTileName(col, row)] = { blocks: true, layers: piece(layers, col, row) };
        }
    }

    return tiles;
}

// The flagpole and flag stand MAP_HEDGE_POLE_X pixels into the hedge, between the letters.
const POLE = MAP_HEDGE_POLE_X % SIZE;

// The mockup's shingles are 6 pixels wide. Here they are 8, and every other course shifts by 4,
// so a row of roof tiles repeats with no seam.
const SHINGLE_COURSES: Offset[] = [[0, 3], [8, 3], [-4, 7], [4, 7], [12, 7], [0, 11], [8, 11]];

function roof(shingle: ColorName, line: ColorName, edge: ColorName): TileArt {
    return {
        blocks: true,
        layers: [
            { color: shingle, path: FULL },
            { color: line, path: 'M0 3h8v1h-8z M4 0h1v3h-1z', at: SHINGLE_COURSES },
            { color: edge, path: 'M0 0h16v3h-16z M0 13h16v3h-16z' }
        ]
    };
}

function wall(face: ColorName, ...details: Layer[]): TileArt {
    return { blocks: true, layers: [{ color: face, path: FULL }, ...details] };
}

const STUCCO_SPECKS: Layer = { color: 'stuccoSpeck', path: 'M2 3h1v1h-1z M6 6h1v1h-1z', at: EVERY_8 };

function awning(stripe: ColorName, between: ColorName): TileArt {
    return {
        blocks: false,
        layers: [
            { color: stripe, path: 'M0 8h4v6h-4z M8 8h4v6h-4z M0 14h4v1h-4z M8 14h4v1h-4z M1 15h2v1h-2z M9 15h2v1h-2z' },
            { color: between, path: 'M4 8h4v6h-4z M12 8h4v6h-4z' }
        ]
    };
}

function door(panel: ColorName, glass: ColorName): TileArt {
    return {
        blocks: false,
        layers: [
            { color: 'ink', path: 'M1 0h14v16h-14z' },
            { color: panel, path: 'M2 1h12v15h-12z' },
            { color: glass, path: 'M4 3h8v6h-8z' },
            { color: 'amber', path: 'M11 11h1v2h-1z' }
        ]
    };
}

// Storefronts are two tiles tall, so a door opening is 24 pixels, as tall as an adult NPC.
// Each tall picture is 16 x 32 (or wider for shop windows) and is cut into an upper and a lower tile.
// The upper piece leaves its top rows clear, so the wall behind it shows through: it goes in the decor layer.
const TALL_TOP = 7;

function tallDoorPicture(panel: ColorName, glass: ColorName): Layer[] {
    return [
        { color: 'ink', path: rectPath(1, TALL_TOP, 14, 32 - TALL_TOP) },
        { color: panel, path: rectPath(2, TALL_TOP + 1, 12, 31 - TALL_TOP) },
        { color: glass, path: rectPath(4, TALL_TOP + 3, 8, 9) },
        { color: 'amber', path: rectPath(11, 21, 1, 3) }
    ];
}

const TALL_GLASS_DOOR: Layer[] = [
    { color: 'ink', path: rectPath(0, TALL_TOP, 16, 32 - TALL_TOP) },
    { color: 'sky', path: `${rectPath(1, TALL_TOP + 1, 6, 31 - TALL_TOP)} ${rectPath(9, TALL_TOP + 1, 6, 31 - TALL_TOP)}` },
    { color: 'glassLight', path: `${rectPath(2, TALL_TOP + 3, 1, 9)} ${rectPath(10, TALL_TOP + 3, 1, 9)}` },
    { color: 'amber', path: `${rectPath(6, 18, 1, 4)} ${rectPath(9, 18, 1, 4)}` }
];

// A shop window as tall as the door, with the display sitting on the counter in the lower tile.
function tallShopWindow(width: number, glass: ColorName, display: Layer[]): Layer[] {
    return [
        { color: 'ink', path: rectPath(1, TALL_TOP + 2, width - 2, 30 - TALL_TOP - 1) },
        { color: glass, path: rectPath(2, TALL_TOP + 3, width - 4, 28 - TALL_TOP - 1) },
        ...display.map((layer) => ({ ...layer, path: movedDown(layer.path, 16) }))
    ];
}

// The paths use absolute moves (M) and relative lines, so moving every M moves the whole shape.
function movedBy(path: string, dx: number, dy: number): string {
    return path.replace(/M(-?\d+) (-?\d+)/g, (_match, x: string, y: string) => `M${Number(x) + dx} ${Number(y) + dy}`);
}

function movedDown(path: string, dy: number): string {
    return movedBy(path, 0, dy);
}

function movedRight(picture: Layer[], dx: number): Layer[] {
    return picture.map((layer) => ({ ...layer, path: movedBy(layer.path, dx, 0) }));
}

const TALL_PINK_WINDOW: Layer[] = [
    { color: 'whiteCream', path: `${rectPath(0, TALL_TOP + 2, 3, 22)} ${rectPath(13, TALL_TOP + 2, 3, 22)}` },
    { color: 'ink', path: rectPath(3, TALL_TOP + 2, 10, 22) },
    { color: 'gold', path: rectPath(4, TALL_TOP + 3, 8, 20) },
    { color: 'whiteCream', path: `${rectPath(7, TALL_TOP + 3, 1, 20)} ${rectPath(4, 19, 8, 1)}` }
];

// A one-tile-wide diner window as tall as the door, with a steel counter and something on it.
function dinerWindow(onCounter: Layer[]): Layer[] {
    return [
        { color: 'ink', path: rectPath(2, TALL_TOP + 2, 12, 23) },
        { color: 'glassLight', path: rectPath(3, TALL_TOP + 3, 10, 21) },
        { color: 'whiteCream', path: rectPath(4, TALL_TOP + 4, 1, 5) },
        { color: 'counterSteel', path: rectPath(3, 24, 10, 6) },
        ...onCounter
    ];
}

// Two tiles wide: one big diner window on each side of the GB Eats door, a plate and a mug on the counter.
const DINER_WIDE_WINDOW: Layer[] = [
    { color: 'ink', path: rectPath(2, TALL_TOP + 2, 28, 23) },
    { color: 'glassLight', path: rectPath(3, TALL_TOP + 3, 26, 21) },
    { color: 'whiteCream', path: `${rectPath(4, TALL_TOP + 4, 1, 5)} ${rectPath(6, TALL_TOP + 4, 1, 3)}` },
    { color: 'counterSteel', path: rectPath(3, 24, 26, 6) },
    { color: 'whiteCream', path: 'M6 23h8v1h-8z M7 22h6v1h-6z M20 20h4v4h-4z M24 21h1v2h-1z' },
    { color: 'amber', path: 'M9 22h2v1h-2z' },
    { color: 'bark', path: 'M21 20h2v1h-2z' }
];

// Steam's front window: two noodle bowls on the counter with steam rising off them, two tiles wide.
const STEAM_WINDOW_PICTURE = tallShopWindow(32, 'cocoa', [
    { color: 'white', path: 'M5 8h1v2h-1z M6 6h1v2h-1z M9 7h1v3h-1z M20 8h1v2h-1z M21 6h1v2h-1z M24 7h1v3h-1z' },
    { color: 'broth', path: 'M4 10h9v1h-9z M19 10h9v1h-9z' },
    { color: 'noodle', path: 'M5 10h2v1h-2z M9 10h3v1h-3z M20 10h3v1h-3z M25 10h2v1h-2z' },
    { color: 'white', path: 'M4 11h9v1h-9z M5 12h7v1h-7z M19 11h9v1h-9z M20 12h7v1h-7z' },
    { color: 'steamOrangeDark', path: 'M4 11h9v1h-9z M19 11h9v1h-9z' },
    { color: 'gold', path: 'M14 4h1v7h-1z M16 5h1v6h-1z' }
]);
// The window frame is orange, like the rest of Steam's trim.
const STEAM_WINDOW = STEAM_WINDOW_PICTURE.map((layer, index) => (index === 0 ? { ...layer, color: 'steamOrangeDark' as ColorName } : layer));

// Bizen's front: paper shoji windows in a red frame, and a dark doorway hung with a red noren curtain.
const BIZEN_SHOJI: Layer[] = [
    { color: 'bizenRed', path: rectPath(1, TALL_TOP + 2, 30, 23) },
    { color: 'shoji', path: rectPath(3, TALL_TOP + 4, 26, 19) },
    { color: 'shojiGrid', path: `${rectPath(9, TALL_TOP + 4, 1, 19)} ${rectPath(16, TALL_TOP + 4, 1, 19)} ${rectPath(22, TALL_TOP + 4, 1, 19)} ${rectPath(3, 17, 26, 1)} ${rectPath(3, 23, 26, 1)}` }
];

const BIZEN_DOOR: Layer[] = [
    { color: 'bizenRed', path: rectPath(1, TALL_TOP, 14, 32 - TALL_TOP) },
    { color: 'bizenNight', path: rectPath(2, TALL_TOP + 1, 12, 31 - TALL_TOP) },
    { color: 'bizenRed', path: rectPath(2, TALL_TOP + 2, 12, 9) },
    { color: 'bizenNight', path: `${rectPath(6, TALL_TOP + 5, 1, 6)} ${rectPath(10, TALL_TOP + 5, 1, 6)}` },
    { color: 'whiteCream', path: `${rectPath(7, TALL_TOP + 4, 3, 1)} ${rectPath(8, TALL_TOP + 3, 1, 3)}` },
    { color: 'ink', path: rectPath(1, TALL_TOP + 1, 14, 1) }
];

// Steam's whole ground floor, five tiles wide: the green door to the apartment upstairs, the shop window in the
// middle, and Steam's door. One picture, because the doors do not line up with tiles: there are 4 pixels of wall on
// each side of both.
const STEAM_FRONT: Layer[] = [
    ...movedRight(tallDoorPicture('shutter', 'gold'), 6),
    ...movedRight(STEAM_WINDOW, 24),
    ...movedRight(tallDoorPicture('steamRed', 'glassLight'), 58)
];

function upperAndLower(picture: Layer[], col = 0): [TileArt, TileArt] {
    return [{ blocks: false, layers: piece(picture, col, 0) }, { blocks: false, layers: piece(picture, col, 1) }];
}

const BABA_TALL = tallShopWindow(48, 'ovenGlow', BABA_WINDOW.slice(2));
const SOCO_TALL = tallShopWindow(32, 'glassLight', SOCO_WINDOW.slice(2));
const GB_EATS_TALL = tallShopWindow(48, 'glassLight', GB_EATS_WINDOW.slice(2));

function tallTiles<Name extends string>(name: Name, picture: Layer[], col = 0): Record<`${Name}Upper` | `${Name}Lower`, TileArt> {
    const [upper, lower] = upperAndLower(picture, col);
    return { [`${name}Upper`]: upper, [`${name}Lower`]: lower } as Record<`${Name}Upper` | `${Name}Lower`, TileArt>;
}

export const TILE_ART = {
    // Ground
    grass: { blocks: false, layers: GRASS },
    grassFlowers: {
        blocks: false,
        layers: [
            ...GRASS,
            { color: 'pink', path: 'M4 6h1v1h-1z M12 3h1v1h-1z' },
            { color: 'gold', path: 'M10 12h1v1h-1z M2 13h1v1h-1z' },
            { color: 'whiteCream', path: 'M6 10h1v1h-1z' }
        ]
    },
    paver: { blocks: false, layers: PAVER },
    paverCurbSouth: { blocks: false, layers: [...PAVER, CURB.south] },
    paverCurbNorth: { blocks: false, layers: [...PAVER, CURB.north] },
    paverCurbEast: { blocks: false, layers: [...PAVER, CURB.east] },
    paverCurbWest: { blocks: false, layers: [...PAVER, CURB.west] },
    paverCurbSouthEast: { blocks: false, layers: [...PAVER, CURB.south, CURB.east] },
    paverCurbSouthWest: { blocks: false, layers: [...PAVER, CURB.south, CURB.west] },
    paverCurbNorthEast: { blocks: false, layers: [...PAVER, CURB.north, CURB.east] },
    paverCurbNorthWest: { blocks: false, layers: [...PAVER, CURB.north, CURB.west] },
    road: { blocks: false, layers: ROAD },
    roadLine: { blocks: false, layers: [...ROAD, { color: 'amber', path: 'M4 14h8v2h-8z' }] },
    crosswalkWest: crosswalk(1),
    crosswalkEast: crosswalk(0),
    water: { blocks: true, layers: WATER },
    waterBank: {
        blocks: true,
        layers: [...WATER, { color: 'wood', path: 'M0 0h16v1h-16z' }, { color: 'waterLight', path: 'M0 1h16v1h-16z' }]
    },
    boardwalk: {
        blocks: false,
        layers: [
            { color: 'plank', path: FULL },
            { color: 'wood', path: SIDING },
            { color: 'wood', path: 'M5 0h1v3h-1z M12 4h1v3h-1z M3 8h1v3h-1z M10 12h1v3h-1z' }
        ]
    },

    // Buildings (clear background, blocks movement)
    roofPurple: roof('shinglePurple', 'shinglePurpleLine', 'skyline'),
    roofRed: roof('shingleRed', 'shingleRedLine', 'roofRedEdge'),
    roofTeal: roof('shingleTeal', 'shingleTealLine', 'roofTealEdge'),
    roofGreen: roof('shingleGreen', 'shingleGreenLine', 'lawn'),
    roofSlate: roof('shingleSlate', 'shingleSlateLine', 'skyline'),
    wallCream: wall('facadeCream', STUCCO_SPECKS),
    wallBrick: wall('brick', { color: 'brickMortar', path: 'M0 3h8v1h-8z M3 0h1v1h-1z M7 2h1v1h-1z', at: EVERY_8_BY_4 }),
    wallPink: wall('facadePink'),
    wallWhite: wall('cream', { color: 'parchment', path: SIDING }),
    wallSage: wall('facadeSage', { color: 'facadeSageLine', path: SIDING }),
    wallNavy: wall('facadeNavy', { color: 'facadeNavyLine', path: 'M3 0h1v16h-1z M11 0h1v16h-1z' }),
    wallMustard: wall('facadeMustard', { color: 'facadeMustardLine', path: SIDING }),
    treeTrunk: { blocks: true, layers: piece(TREE, 0, 1) },
    lampPost: { blocks: true, layers: [{ color: 'ink', path: 'M7 0h2v14h-2z M5 14h6v2h-6z' }] },
    carTopLeft: { blocks: true, layers: piece(CAR, 0, 0) },
    carTopMiddle: { blocks: true, layers: piece(CAR, 1, 0) },
    carTopRight: { blocks: true, layers: piece(CAR, 2, 0) },
    carLeft: { blocks: true, layers: piece(CAR, 0, 1) },
    carMiddle: { blocks: true, layers: piece(CAR, 1, 1) },
    carRight: { blocks: true, layers: piece(CAR, 2, 1) },
    streetSign: {
        blocks: true,
        layers: [
            { color: 'ink', path: 'M7 7h2v9h-2z M0 0h16v7h-16z' },
            { color: 'signGreen', path: 'M1 1h14v5h-14z' },
            { color: 'cream', path: 'M3 2h10v1h-10z M3 4h7v1h-7z' }
        ]
    },
    planter: {
        blocks: true,
        layers: [
            { color: 'bark', path: 'M3 8h10v7h-10z' },
            { color: 'leaf', path: 'M1 4h14v5h-14z' },
            { color: 'leafLight', path: 'M6 5h2v1h-2z M10 7h3v1h-3z' },
            { color: 'pink', path: 'M3 4h2v2h-2z M8 5h2v2h-2z M12 4h2v2h-2z' }
        ]
    },
    sandwichBoard: {
        blocks: true,
        layers: [
            { color: 'ink', path: 'M3 2h10v13h-10z' },
            { color: 'chalkboard', path: 'M4 3h8v10h-8z' },
            { color: 'cream', path: 'M5 5h6v1h-6z M5 8h4v1h-4z M5 11h5v1h-5z' }
        ]
    },

    // Decor (clear background, drawn above the player, never blocks)
    treeCanopy: { blocks: false, layers: piece(TREE, 0, 0) },
    lampHead: {
        blocks: false,
        layers: [
            { color: 'ink', path: 'M5 7h6v6h-6z M7 13h2v3h-2z' },
            { color: 'gold', path: 'M6 8h4v3h-4z' }
        ]
    },
    window: {
        blocks: false,
        layers: [
            { color: 'ink', path: 'M2 3h12v12h-12z M3 2h10v1h-10z' },
            { color: 'sky', path: 'M3 5h4v9h-4z M9 5h4v9h-4z M4 3h8v1h-8z' },
            { color: 'glassLight', path: 'M4 6h1v4h-1z M10 6h1v4h-1z' }
        ]
    },
    windowLit: {
        blocks: false,
        layers: [
            { color: 'shutter', path: 'M0 2h3v12h-3z M13 2h3v12h-3z' },
            { color: 'ink', path: 'M3 2h10v12h-10z' },
            { color: 'gold', path: 'M4 3h8v10h-8z' },
            { color: 'bark', path: 'M7 3h1v10h-1z M4 7h8v1h-8z' }
        ]
    },
    door: door('bark', 'gold'),
    doorGlass: {
        blocks: false,
        layers: [
            { color: 'ink', path: FULL },
            { color: 'sky', path: 'M1 1h6v15h-6z M9 1h6v15h-6z' },
            { color: 'glassLight', path: 'M2 3h1v5h-1z M10 3h1v5h-1z' },
            { color: 'amber', path: 'M6 8h1v3h-1z M9 8h1v3h-1z' }
        ]
    },
    awningRed: awning('awning', 'cream'),
    awningMint: awning('mint', 'whiteCream'),

    // Jack's lawn. These come after the first town tiles, so those keep their ids.
    grassMowed: {
        blocks: false,
        layers: [
            { color: 'lawnMowed', path: FULL },
            { color: 'grass', path: 'M2 5h1v1h-1z M9 11h1v1h-1z M13 2h1v1h-1z' },
            { color: 'grassLight', path: 'M6 8h2v1h-2z M12 13h1v1h-1z' }
        ]
    },
    // The flagpole rises from behind the hedge, between the G and the B.
    flagPole: {
        blocks: true,
        layers: [
            { color: 'whiteCream', path: rectPath(POLE, 0, 1, SIZE) },
            { color: 'steel', path: rectPath(POLE + 1, 0, 1, SIZE) }
        ]
    },
    flagTop: {
        blocks: false,
        layers: [
            { color: 'gold', path: rectPath(POLE, 0, 2, 2) },
            { color: 'whiteCream', path: `${rectPath(POLE, 2, 1, 14)} ${[4, 6, 8].map((y) => rectPath(POLE + 2, y, 8, 1)).join(' ')}` },
            { color: 'steel', path: rectPath(POLE + 1, 2, 1, 14) },
            { color: 'red', path: [3, 5, 7, 9].map((y) => rectPath(POLE + 2, y, 8, 1)).join(' ') },
            { color: 'facadeNavy', path: rectPath(POLE + 2, 3, 4, 4) },
            { color: 'whiteCream', path: `${rectPath(POLE + 3, 4, 1, 1)} ${rectPath(POLE + 5, 4, 1, 1)} ${rectPath(POLE + 4, 5, 1, 1)}` }
        ]
    },
    ...hedgeTiles(),

    // Added for the 480x270 redraw. New tiles always go at the end, so the tiles above keep their ids.
    // Ground: the dashed line up the middle of a north-south street, half on each of its two tiles.
    roadDashEast: { blocks: false, layers: [...ROAD, { color: 'amber', path: 'M15 4h1v8h-1z' }] },
    roadDashWest: { blocks: false, layers: [...ROAD, { color: 'amber', path: 'M0 4h1v8h-1z' }] },

    // Buildings
    wallCreamWest: wall('facadeCream', STUCCO_SPECKS, { color: 'stuccoPilaster', path: 'M0 0h4v16h-4z' }),
    wallCreamEast: wall('facadeCream', STUCCO_SPECKS, { color: 'stuccoPilaster', path: 'M12 0h4v16h-4z' }),
    wallPinkWest: wall('facadePink', { color: 'facadePinkEdge', path: 'M0 0h3v16h-3z' }),
    wallPinkEast: wall('facadePink', { color: 'facadePinkEdge', path: 'M13 0h3v16h-3z' }),
    wallTeal: wall('facadeTeal'),
    wallTealTop: wall('facadeTeal', { color: 'cream', path: 'M0 0h16v2h-16z' }),
    wallTealBand: wall('facadeTeal', { color: 'steel', path: 'M0 0h16v2h-16z' }, { color: 'cream', path: 'M0 2h16v2h-16z' }),
    fence: {
        blocks: true,
        layers: [
            { color: 'bark', path: 'M0 11h16v2h-16z M2 7h2v8h-2z M10 7h2v8h-2z' },
            { color: 'wood', path: 'M2 7h2v1h-2z M10 7h2v1h-2z' }
        ]
    },
    bench: {
        blocks: true,
        layers: [
            { color: 'ink', path: 'M1 14h14v2h-14z', alpha: 0.25 },
            { color: 'bark', path: 'M1 8h14v2h-14z M2 10h2v5h-2z M12 10h2v5h-2z' },
            { color: 'wood', path: 'M1 7h14v1h-14z' }
        ]
    },
    bistroTable: {
        blocks: true,
        layers: [
            { color: 'shutter', path: 'M0 7h2v8h-2z M14 7h2v8h-2z' },
            { color: 'ink', path: 'M3 5h10v2h-10z M7 7h2v6h-2z M5 13h6v2h-6z' },
            { color: 'whiteCream', path: 'M4 5h8v1h-8z' }
        ]
    },

    // Decor
    awningAmber: awning('amber', 'whiteCream'),
    doorTeal: door('shutter', 'gold'),
    doorPlum: door('doorPlum', 'glassLight'),
    doorRed: door('red', 'glassLight'),
    poster: {
        blocks: false,
        layers: [
            { color: 'amber', path: 'M3 1h10v14h-10z' },
            { color: 'red', path: 'M4 2h8v12h-8z' },
            { color: 'gold', path: 'M6 5h4v4h-4z' }
        ]
    },
    marqueeLeft: { blocks: false, layers: [...MARQUEE, { color: 'ink', path: 'M0 8h1v8h-1z' }] },
    marquee: { blocks: false, layers: MARQUEE },
    marqueeRight: { blocks: false, layers: [...MARQUEE, { color: 'ink', path: 'M15 8h1v8h-1z' }] },
    shopBabaLeft: { blocks: false, layers: piece(BABA_WINDOW, 0) },
    shopBabaMiddle: { blocks: false, layers: piece(BABA_WINDOW, 1) },
    shopBabaRight: { blocks: false, layers: piece(BABA_WINDOW, 2) },
    shopSocoLeft: { blocks: false, layers: piece(SOCO_WINDOW, 0) },
    shopSocoRight: { blocks: false, layers: piece(SOCO_WINDOW, 1) },
    shopGbEatsLeft: { blocks: false, layers: piece(GB_EATS_WINDOW, 0) },
    shopGbEatsMiddle: { blocks: false, layers: piece(GB_EATS_WINDOW, 1) },
    shopGbEatsRight: { blocks: false, layers: piece(GB_EATS_WINDOW, 2) },

    // Coco's: pink and white. SoCo: tan, black and white. Added at the end, so every tile above keeps its id.
    roofPink: roof('shinglePink', 'shinglePinkLine', 'roofPinkEdge'),
    wallPinkTrimWest: wall('facadePink', { color: 'whiteCream', path: 'M0 0h3v16h-3z' }),
    wallPinkTrimEast: wall('facadePink', { color: 'whiteCream', path: 'M13 0h3v16h-3z' }),
    awningPink: awning('candyPinkDeep', 'whiteCream'),
    windowPink: {
        blocks: false,
        layers: [
            { color: 'whiteCream', path: 'M0 2h3v12h-3z M13 2h3v12h-3z' },
            { color: 'ink', path: 'M3 2h10v12h-10z' },
            { color: 'gold', path: 'M4 3h8v10h-8z' },
            { color: 'whiteCream', path: 'M7 3h1v10h-1z M4 7h8v1h-8z' }
        ]
    },
    doorWhite: door('whiteCream', 'glassLight'),
    roofBlack: roof('shingleBlack', 'shingleBlackLine', 'roofBlackEdge'),
    wallTan: wall('facadeTan'),
    wallTanWest: wall('facadeTan', { color: 'facadeTanEdge', path: 'M0 0h3v16h-3z' }),
    wallTanEast: wall('facadeTan', { color: 'facadeTanEdge', path: 'M13 0h3v16h-3z' }),
    awningBlack: awning('ink', 'whiteCream'),
    doorBlack: door('shingleBlack', 'glassLight'),

    // Two-tile storefronts (doors as tall as the NPCs). Added at the end, so every tile above keeps its id.
    // Door tiles keep the `door` prefix: the map test looks for it under every doorway.
    ...tallTiles('doorBark', tallDoorPicture('bark', 'gold')),
    ...tallTiles('doorTealTall', tallDoorPicture('shutter', 'gold')),
    ...tallTiles('doorRedTall', tallDoorPicture('red', 'glassLight')),
    ...tallTiles('doorWhiteTall', tallDoorPicture('whiteCream', 'glassLight')),
    ...tallTiles('doorBlackTall', tallDoorPicture('shingleBlack', 'glassLight')),
    ...tallTiles('doorGlassTall', TALL_GLASS_DOOR),
    ...tallTiles('windowPinkTall', TALL_PINK_WINDOW),
    ...tallTiles('shopBabaLeftTall', BABA_TALL, 0),
    ...tallTiles('shopBabaMiddleTall', BABA_TALL, 1),
    ...tallTiles('shopBabaRightTall', BABA_TALL, 2),
    ...tallTiles('shopSocoLeftTall', SOCO_TALL, 0),
    ...tallTiles('shopSocoRightTall', SOCO_TALL, 1),
    ...tallTiles('shopGbEatsLeftTall', GB_EATS_TALL, 0),
    ...tallTiles('shopGbEatsMiddleTall', GB_EATS_TALL, 1),
    ...tallTiles('shopGbEatsRightTall', GB_EATS_TALL, 2),

    // GB Eats in black with a green awning: the door in the middle, two diner windows on each side.
    wallDiner: wall('shingleBlack'),
    wallDinerTop: wall('shingleBlack', { color: 'whiteCream', path: 'M0 0h16v2h-16z' }),
    wallDinerBand: wall('shingleBlack', { color: 'steel', path: 'M0 0h16v2h-16z' }, { color: 'whiteCream', path: 'M0 2h16v2h-16z' }),
    awningGreen: awning('signGreen', 'signGreen'),
    ...tallTiles('windowDinerPlateTall', dinerWindow([
        { color: 'whiteCream', path: 'M4 23h8v1h-8z M5 22h6v1h-6z' },
        { color: 'amber', path: 'M7 22h2v1h-2z' }
    ])),
    ...tallTiles('windowDinerMugTall', dinerWindow([
        { color: 'whiteCream', path: 'M6 20h4v4h-4z M10 21h1v2h-1z' },
        { color: 'bark', path: 'M7 20h2v1h-2z' }
    ])),
    ...tallTiles('windowDinerWideLeftTall', DINER_WIDE_WINDOW, 0),
    ...tallTiles('windowDinerWideRightTall', DINER_WIDE_WINDOW, 1),

    // Steam, the noodle bar: grey walls with dark grey edges, orange shutters, an orange scallop band and a reddish-orange door.
    roofSteam: roof('steamGreyDark', 'steamGreyLine', 'steamGreyLine'),
    wallSteam: wall('steamGrey'),
    wallSteamTrimWest: wall('steamGrey', { color: 'steamGreyLine', path: 'M0 0h3v16h-3z' }),
    wallSteamTrimEast: wall('steamGrey', { color: 'steamGreyLine', path: 'M13 0h3v16h-3z' }),
    windowLitOrange: {
        blocks: false,
        layers: [
            { color: 'steamOrange', path: 'M0 2h3v12h-3z M13 2h3v12h-3z' },
            { color: 'ink', path: 'M3 2h10v12h-10z' },
            { color: 'gold', path: 'M4 3h8v10h-8z' },
            { color: 'bark', path: 'M7 3h1v10h-1z M4 7h8v1h-8z' }
        ]
    },
    ...tallTiles('doorSteamTall', tallDoorPicture('steamRed', 'glassLight')),
    // An orange scalloped band, a decoration across Steam's front between the sign and the door.
    scallopOrange: {
        blocks: false,
        layers: [
            { color: 'steamOrange', path: 'M0 6h16v2h-16z M0 8h4v1h-4z M1 9h2v1h-2z M4 8h4v1h-4z M5 9h2v1h-2z M8 8h4v1h-4z M9 9h2v1h-2z M12 8h4v1h-4z M13 9h2v1h-2z' }
        ]
    },
    // The band's ends stop half a tile short of the building's edges.
    scallopOrangeWestEnd: { blocks: false, layers: [{ color: 'steamOrange', path: 'M8 6h8v2h-8z M8 8h4v1h-4z M9 9h2v1h-2z M12 8h4v1h-4z M13 9h2v1h-2z' }] },
    scallopOrangeEastEnd: { blocks: false, layers: [{ color: 'steamOrange', path: 'M0 6h8v2h-8z M0 8h4v1h-4z M1 9h2v1h-2z M4 8h4v1h-4z M5 9h2v1h-2z' }] },
    ...tallTiles('shopSteamLeftTall', STEAM_WINDOW, 0),
    ...tallTiles('shopSteamRightTall', STEAM_WINDOW, 1),

    // Bizen, the sushi bar: black walls with red posts, a dark tiled roof with red edges, a curved eave that
    // turns up at both ends, shoji windows, a noren curtain over the door and a red paper lantern.
    roofBizen: roof('bizenTile', 'bizenBlack', 'bizenRed'),
    wallBizen: wall('bizenBlack'),
    wallBizenWest: wall('bizenBlack', { color: 'bizenRed', path: 'M0 0h2v16h-2z' }),
    wallBizenEast: wall('bizenBlack', { color: 'bizenRed', path: 'M14 0h2v16h-2z' }),
    eaveBizen: {
        blocks: false,
        layers: [
            { color: 'bizenTile', path: 'M0 4h16v5h-16z' },
            { color: 'bizenRed', path: 'M0 9h16v1h-16z' },
            { color: 'ink', path: 'M1 10h2v1h-2z M5 10h2v1h-2z M9 10h2v1h-2z M13 10h2v1h-2z' }
        ]
    },
    eaveBizenWest: {
        blocks: false,
        layers: [
            { color: 'bizenTile', path: 'M3 4h13v5h-13z M1 2h3v4h-3z M0 1h2v2h-2z' },
            { color: 'bizenRed', path: 'M3 9h13v1h-13z M1 6h2v1h-2z M2 7h1v2h-1z' },
            { color: 'ink', path: 'M5 10h2v1h-2z M9 10h2v1h-2z M13 10h2v1h-2z' }
        ]
    },
    eaveBizenEast: {
        blocks: false,
        layers: [
            { color: 'bizenTile', path: 'M0 4h13v5h-13z M12 2h3v4h-3z M14 1h2v2h-2z' },
            { color: 'bizenRed', path: 'M0 9h13v1h-13z M13 6h2v1h-2z M13 7h1v2h-1z' },
            { color: 'ink', path: 'M1 10h2v1h-2z M5 10h2v1h-2z M9 10h2v1h-2z' }
        ]
    },
    lanternBizen: {
        blocks: false,
        layers: [
            { color: 'ink', path: 'M7 0h1v5h-1z M6 5h4v1h-4z M6 14h4v1h-4z' },
            { color: 'bizenRed', path: 'M6 6h4v1h-4z M5 7h6v6h-6z M6 13h4v1h-4z' },
            { color: 'bizenRedDark', path: 'M5 9h6v1h-6z M5 11h6v1h-6z' }
        ]
    },
    ...tallTiles('shojiBizenLeftTall', BIZEN_SHOJI, 0),
    ...tallTiles('shojiBizenRightTall', BIZEN_SHOJI, 1),
    ...tallTiles('doorBizenTall', BIZEN_DOOR),

    // Steam's ground floor in one picture, and the apartment's window above it, with sky in the glass by day.
    ...tallTiles('doorHomeFrontLeft', STEAM_FRONT, 0),
    ...tallTiles('doorHomeFrontRight', STEAM_FRONT, 1),
    ...tallTiles('shopSteamFront', STEAM_FRONT, 2),
    ...tallTiles('doorSteamFrontLeft', STEAM_FRONT, 3),
    ...tallTiles('doorSteamFrontRight', STEAM_FRONT, 4),
    windowHome: {
        blocks: false,
        layers: [
            { color: 'steamOrange', path: 'M0 2h3v12h-3z M13 2h3v12h-3z' },
            { color: 'ink', path: 'M3 2h10v12h-10z' },
            { color: 'glassLight', path: 'M4 3h8v10h-8z' },
            { color: 'whiteCream', path: 'M7 3h1v10h-1z M4 7h8v1h-8z' }
        ]
    }
} satisfies Record<string, TileArt>;

export type TileName = keyof typeof TILE_ART;

export const TILE_NAMES = Object.keys(TILE_ART) as TileName[];
export const TILESET_WIDTH = TILESET_COLUMNS * SIZE;
export const TILESET_HEIGHT = Math.ceil(TILE_NAMES.length / TILESET_COLUMNS) * SIZE;

export function tileGid(name: TileName): number {
    return TILE_NAMES.indexOf(name) + 1;
}

export function drawTileset(target: PixelTarget): void {
    TILE_NAMES.forEach((name, index) => {
        drawLayers(target, TILE_ART[name].layers, {
            x: (index % TILESET_COLUMNS) * SIZE,
            y: Math.floor(index / TILESET_COLUMNS) * SIZE,
            width: SIZE,
            height: SIZE
        });
    });
}

export function tilesetForMap(): TiledTileset & { tiles: NonNullable<TiledTileset['tiles']> } {
    return {
        firstgid: 1,
        name: TILESET_NAME,
        image: 'tiles.png',
        imagewidth: TILESET_WIDTH,
        imageheight: TILESET_HEIGHT,
        tilewidth: SIZE,
        tileheight: SIZE,
        columns: TILESET_COLUMNS,
        tilecount: TILE_NAMES.length,
        margin: 0,
        spacing: 0,
        tiles: TILE_NAMES.map((name, id) => ({
            id,
            properties: [{ name: 'blocks', type: 'bool', value: TILE_ART[name].blocks }]
        }))
    };
}
