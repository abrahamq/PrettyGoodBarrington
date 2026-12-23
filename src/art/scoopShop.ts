// Art for Scoop Stack, copied from docs/mocks/SoCo.dc.html: the creamery backdrop (480x270),
// the waffle cone on its stand, the four scoop flavors, and the scoop icons for the HUD.
// The mockup's cone, scoops, and flavor names are left out of the backdrop: the scene draws them.
// The flavor board is 8 pixels wider than the mockup's, so the names fit at this game's 8px text size.
// The mockup's display case of tubs is left out: its color boxes looked like something to tap.
import type { Flavor } from '../logic/scoopStack.ts';
import type { ColorName } from '../palette.ts';
import { patternFill, type Layer, type Pattern } from './paint.ts';
import { rectPath } from './svgPath.ts';

const WALL: Pattern = {
    width: 10,
    height: 10,
    layers: [
        { color: 'facadePink', path: rectPath(0, 0, 10, 10) },
        { color: 'socoWallBand', path: rectPath(0, 0, 3, 10) }
    ]
};

const WAINSCOT: Pattern = {
    width: 10,
    height: 28,
    layers: [
        { color: 'mintWainscot', path: rectPath(0, 0, 10, 28) },
        { color: 'mintTrimDark', path: rectPath(9, 0, 1, 28) },
        { color: 'mintPlankLight', path: rectPath(2, 0, 2, 28) }
    ]
};

const COUNTER_FRONT: Pattern = {
    width: 24,
    height: 6,
    layers: [
        { color: 'counterWood', path: rectPath(0, 0, 24, 6) },
        { color: 'wood', path: 'M0 5h24v1h-24z M11 0h1v5h-1z' }
    ]
};

// Where the scene writes on the flavor board, and where each flavor's 10x8 swatch sits (top-left).
export const FLAVOR_BOARD = {
    titleCenterX: 410,
    weekdayY: 24,
    titleY: 40,
    swatchX: 352,
    nameX: 366,
    rowY: {
        vanilla: 58, darkChoc: 72, strawberry: 86, mintChip: 100, cookieDough: 114, birthdayCake: 128, oreo: 142
    } as Record<Flavor, number>
};

// Flecks on a swatch: [color, x, y] from its top-left, each 1x1.
type Fleck = [ColorName, number, number];

function swatch(flavor: Flavor, base: ColorName, shade: ColorName, flecks: Fleck[] = []): Layer[] {
    const x = FLAVOR_BOARD.swatchX;
    const y = FLAVOR_BOARD.rowY[flavor];

    return [
        { color: base, path: rectPath(x, y, 10, 8) },
        { color: shade, path: rectPath(x, y + 6, 10, 2) },
        ...flecks.map(([color, dx, dy]) => ({ color, path: rectPath(x + dx, y + dy, dx === 2 ? 2 : 1, 1) }))
    ];
}

function lamp(cordX: number): Layer[] {
    return [
        { color: 'ink', path: rectPath(cordX, 0, 1, 18) },
        { color: 'teal', path: `M${cordX - 7} 18h15v3h-15z M${cordX - 9} 21h19v5h-19z` },
        { color: 'gold', path: rectPath(cordX - 4, 26, 9, 2) },
        { color: 'spotlight', path: `M${cordX - 9} 28h19l12 40h-43z`, alpha: 0.15 }
    ];
}

export const SHOP_BACKGROUND: Layer[] = [
    // Pink striped wall, mint plank wainscot. The mockup's wainscot stops 12 pixels above the counter;
    // here it goes down to the counter, so no strip of wall shows under it.
    ...patternFill(WALL, rectPath(0, 0, 480, 150)),
    { color: 'mint', path: rectPath(0, 150, 480, 2) },
    ...patternFill(WAINSCOT, rectPath(0, 152, 480, 42)),

    // Two hanging lamps, one on each side of the cone
    ...lamp(236),
    ...lamp(316),

    // Framed picture of a cow in a field
    { color: 'wood', path: rectPath(166, 34, 58, 44) },
    { color: 'glassLight', path: rectPath(169, 37, 52, 38) },
    { color: 'grass', path: rectPath(169, 60, 52, 15) },
    { color: 'pictureHills', path: 'M169 56h20v4h-20z M196 54h25v6h-25z' },
    { color: 'whiteCream', path: 'M180 54h22v10h-22z M200 52h8v8h-8z' },
    { color: 'ink', path: 'M184 55h5v4h-5z M193 58h4v3h-4z M203 53h3v3h-3z' },
    { color: 'ink', path: 'M181 64h2v5h-2z M187 64h2v5h-2z M194 64h2v5h-2z M199 64h2v5h-2z' },
    { color: 'pink', path: rectPath(204, 58, 4, 2) },
    { color: 'sunlight', path: rectPath(206, 42, 6, 6) },

    // Flavor board, top right: the day's clock, FLAVORS, then a swatch per flavor (the scene writes the clock and
    // the names). Wide enough for BIRTHDAY CAKE; the sliding scoop (up to x 366 at y 42-59) passes over its left edge.
    { color: 'wood', path: rectPath(344, 14, 132, 146) },
    { color: 'flavorBoard', path: rectPath(348, 18, 124, 138) },
    { color: 'flavorBoardLine', path: `${rectPath(358, 36, 104, 1)} ${rectPath(358, 50, 104, 1)}` },
    ...swatch('vanilla', 'vanillaIce', 'vanillaShade'),
    ...swatch('darkChoc', 'bark', 'chocShade'),
    ...swatch('strawberry', 'pink', 'strawberryShade'),
    ...swatch('mintChip', 'mintLight', 'mintTrimDark'),
    ...swatch('cookieDough', 'whiteCream', 'vanillaShade', [['doughSpot', 2, 2], ['chocShade', 6, 1], ['doughSpot', 7, 4], ['chocShade', 3, 4]]),
    ...swatch('birthdayCake', 'cakeBatter', 'cakeShade', [['pink', 1, 1], ['sprinkleBlue', 6, 1], ['sprinkleYellow', 4, 3], ['sprinklePurple', 8, 4], ['mint', 2, 4]]),
    ...swatch('oreo', 'oreoCream', 'oreoShade', [['oreoCrumb', 2, 1], ['oreoCrumb', 7, 2], ['oreoCrumb', 4, 4], ['oreoCrumb', 1, 5], ['oreoCrumb', 8, 5]]),

    // Counter: white top, mint trim, wood front
    { color: 'whiteCream', path: rectPath(0, 194, 480, 6) },
    { color: 'counterEdge', path: rectPath(0, 199, 480, 1) },
    { color: 'mint', path: rectPath(0, 200, 480, 4) },
    ...patternFill(COUNTER_FRONT, rectPath(0, 204, 480, 66))
];

// 26x28: the waffle cone (rows 0-25) on its stand (rows 20-27). Its top row is where the first scoop sits.
export const CONE: Layer[] = [
    { color: 'coneStand', path: 'M2 20h22v4h-22z M10 24h6v4h-6z M4 26h18v2h-18z' },
    { color: 'plank', path: 'M0 0h26v2h-26z M1 2h24v2h-24z M2 4h22v2h-22z M3 6h20v2h-20z M4 8h18v2h-18z M5 10h16v2h-16z M6 12h14v2h-14z M7 14h12v2h-12z M8 16h10v2h-10z M9 18h8v2h-8z M10 20h6v2h-6z M11 22h4v2h-4z M12 24h2v2h-2z' },
    { color: 'ochre', path: 'M1 1h24v1h-24z M2 2h22v2h-22z M3 4h20v2h-20z M4 6h18v2h-18z M5 8h16v2h-16z M6 10h14v2h-14z M7 12h12v2h-12z M8 14h10v2h-10z M9 16h8v2h-8z M10 18h6v2h-6z M11 20h4v2h-4z M12 22h2v2h-2z' },
    { color: 'plank', path: 'M1 1h1v1h-1z M5 1h1v1h-1z M7 1h1v1h-1z M11 1h1v1h-1z M13 1h1v1h-1z M17 1h1v1h-1z M19 1h1v1h-1z M23 1h1v1h-1z M2 2h1v1h-1z M4 2h1v1h-1z M8 2h1v1h-1z M10 2h1v1h-1z M14 2h1v1h-1z M16 2h1v1h-1z M20 2h1v1h-1z M22 2h1v1h-1z M3 3h1v1h-1z M9 3h1v1h-1z M15 3h1v1h-1z M21 3h1v1h-1z M4 4h1v1h-1z M8 4h1v1h-1z M10 4h1v1h-1z M14 4h1v1h-1z M16 4h1v1h-1z M20 4h1v1h-1z M22 4h1v1h-1z M5 5h1v1h-1z M7 5h1v1h-1z M11 5h1v1h-1z M13 5h1v1h-1z M17 5h1v1h-1z M19 5h1v1h-1z M6 6h1v1h-1z M12 6h1v1h-1z M18 6h1v1h-1z M5 7h1v1h-1z M7 7h1v1h-1z M11 7h1v1h-1z M13 7h1v1h-1z M17 7h1v1h-1z M19 7h1v1h-1z M8 8h1v1h-1z M10 8h1v1h-1z M14 8h1v1h-1z M16 8h1v1h-1z M20 8h1v1h-1z M9 9h1v1h-1z M15 9h1v1h-1z M8 10h1v1h-1z M10 10h1v1h-1z M14 10h1v1h-1z M16 10h1v1h-1z M7 11h1v1h-1z M11 11h1v1h-1z M13 11h1v1h-1z M17 11h1v1h-1z M19 11h1v1h-1z M12 12h1v1h-1z M18 12h1v1h-1z M7 13h1v1h-1z M11 13h1v1h-1z M13 13h1v1h-1z M17 13h1v1h-1z M8 14h1v1h-1z M10 14h1v1h-1z M14 14h1v1h-1z M16 14h1v1h-1z M9 15h1v1h-1z M15 15h1v1h-1z M10 16h1v1h-1z M14 16h1v1h-1z M16 16h1v1h-1z M11 17h1v1h-1z M13 17h1v1h-1z M12 18h1v1h-1z M11 19h1v1h-1z M13 19h1v1h-1z M14 20h1v1h-1z M13 23h1v1h-1z' }
];

// 28x18: one scoop. Rows 1-13 are the ball; rows 14-16 are drips that hang over the scoop (or cone) below.
const SCOOP_OUTLINE = 'M8 1h12v1h-12z M6 2h2v1h-2z M20 2h2v1h-2z M5 3h1v1h-1z M22 3h1v1h-1z M4 4h1v1h-1z M23 4h1v1h-1z M3 5h1v1h-1z M24 5h1v1h-1z M2 6h1v1h-1z M25 6h1v1h-1z M1 7h1v4h-1z M26 7h1v4h-1z M0 11h1v2h-1z M27 11h1v2h-1z M1 13h1v2h-1z M26 13h1v1h-1z M4 14h5v1h-5z M11 14h5v1h-5z M18 14h5v1h-5z M25 14h2v1h-2z M2 15h2v2h-2z M9 15h2v1h-2z M16 15h2v2h-2z M23 15h2v1h-2z';
const SCOOP_BODY = 'M8 2h12v1h-12z M6 3h1v1h-1z M9 3h13v1h-13z M5 4h1v1h-1z M8 4h15v1h-15z M4 5h2v1h-2z M7 5h17v1h-17z M3 6h22v1h-22z M2 7h24v4h-24z M1 11h26v1h-26z';
const SCOOP_SHINE = 'M7 3h2v1h-2z M6 4h2v1h-2z M6 5h1v1h-1z';
const SCOOP_SHADE = 'M1 12h26v1h-26z M2 13h24v1h-24z M2 14h2v1h-2z M9 14h2v1h-2z M16 14h2v1h-2z M23 14h2v1h-2z';

function scoop(outline: ColorName, body: ColorName, shine: ColorName, shade: ColorName): Layer[] {
    return [
        { color: outline, path: SCOOP_OUTLINE },
        { color: body, path: SCOOP_BODY },
        { color: shine, path: SCOOP_SHINE },
        { color: shade, path: SCOOP_SHADE }
    ];
}

const PLAIN_SCOOPS: Record<Flavor, Layer[]> = {
    vanilla: scoop('vanillaOutline', 'vanillaIce', 'white', 'vanillaShade'),
    darkChoc: scoop('chocOutline', 'bark', 'chocShine', 'chocShade'),
    strawberry: scoop('strawberryOutline', 'pink', 'strawberryShine', 'strawberryShade'),
    mintChip: scoop('mintOutline', 'mintLight', 'mintShine', 'mintTrimDark'),
    cookieDough: scoop('vanillaOutline', 'whiteCream', 'white', 'vanillaShade'),
    birthdayCake: scoop('cakeOutline', 'cakeBatter', 'whiteCream', 'cakeShade'),
    oreo: scoop('oreoOutline', 'oreoCream', 'white', 'oreoShade')
};

// The scoops on the cone: strawberry has three seeds and mint chip has chips.
export const SCOOPS: Record<Flavor, Layer[]> = {
    ...PLAIN_SCOOPS,
    strawberry: [...PLAIN_SCOOPS.strawberry, { color: 'strawberrySeed', path: 'M10 5h2v2h-2z M18 7h2v2h-2z M7 9h2v2h-2z' }],
    mintChip: [...PLAIN_SCOOPS.mintChip, { color: 'ink', path: 'M9 6h1v1h-1z M16 4h1v1h-1z M20 9h1v1h-1z M12 10h1v1h-1z M5 11h1v1h-1z' }],
    // Cookie dough: light and dark brown chunks in white.
    cookieDough: [
        ...PLAIN_SCOOPS.cookieDough,
        { color: 'doughSpot', path: 'M7 7h2v2h-2z M17 4h2v1h-2z M21 9h2v1h-2z M12 10h2v1h-2z M14 6h1v1h-1z' },
        { color: 'chocShade', path: 'M11 4h2v1h-2z M4 9h2v1h-2z M18 7h2v1h-2z M16 10h1v1h-1z M10 7h1v1h-1z' }
    ],
    // Birthday cake: rainbow sprinkles.
    birthdayCake: [
        ...PLAIN_SCOOPS.birthdayCake,
        { color: 'pink', path: 'M8 5h3v1h-3z M19 10h3v1h-3z' },
        { color: 'sprinkleBlue', path: 'M14 3h3v1h-3z M4 9h1v2h-1z' },
        { color: 'sprinkleYellow', path: 'M12 8h3v1h-3z M22 6h1v2h-1z' },
        { color: 'mint', path: 'M18 5h1v2h-1z M9 10h3v1h-3z' },
        { color: 'sprinklePurple', path: 'M6 7h3v1h-3z M16 8h1v2h-1z' }
    ],
    // Oreo: black cookie crumbs in white.
    oreo: [
        ...PLAIN_SCOOPS.oreo,
        { color: 'oreoCrumb', path: 'M9 4h1v1h-1z M14 3h2v1h-2z M19 5h1v1h-1z M5 8h2v1h-2z M11 7h1v1h-1z M16 8h2v1h-2z M22 9h1v1h-1z M9 10h1v1h-1z M14 10h1v1h-1z M19 11h2v1h-2z M3 10h1v1h-1z' }
    ]
};
