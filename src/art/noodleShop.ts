// Art for the Steam noodle bar, from the playable prototype in docs/mocks/SteamNoodles.html: the orange wall with
// five-petal flowers (480x270 backdrop), the bowl, the broth jug, and the 8 ingredient icons.
// Orange is the main color, with white and black accents. The scene draws everything that moves: the hands and
// dough, the broth and noodles in the bowl, the stream, the ticket and the HUD.
import { NOODLE_SHOP, type IngredientId } from '../data/noodleShop.ts';
import type { ColorName } from '../palette.ts';
import type { Layer } from './paint.ts';
import { rectPath } from './svgPath.ts';

export interface Sprite {
    width: number;
    height: number;
    layers: Layer[];
}

// A sprite from rows of characters: '.' is clear, and each other character is a color from the legend.
// Runs of one color along a row become one rectangle.
export function sprite(legend: Record<string, ColorName>, rows: string[]): Sprite {
    const paths = new Map<string, string[]>();
    rows.forEach((row, y) => {
        let x = 0;
        while (x < row.length) {
            const key = row[x];
            let end = x + 1;
            while (end < row.length && row[end] === key) {
                end++;
            }
            if (key !== '.') {
                paths.set(key, [...(paths.get(key) ?? []), rectPath(x, y, end - x, 1)]);
            }
            x = end;
        }
    });
    const layers = [...paths.entries()].map(([key, parts]) => ({ color: legend[key], path: parts.join(' ') }));
    return { width: Math.max(...rows.map((row) => row.length)), height: rows.length, layers };
}

// The shop's simple five-petal flower, 7x7, with its top-left at (x, y).
const FLOWER_ROWS = ['..ppp..', '..ppp..', 'pp.p.pp', 'ppcccpp', '..ccc..', '.pp.pp.', '.pp.pp.'];
export const FLOWER_SIZE = 7;

export function flower(x: number, y: number, petal: ColorName, center: ColorName): Layer[] {
    const art = sprite({ p: petal, c: center }, FLOWER_ROWS);
    return art.layers.map((layer) => ({ ...layer, at: [[x, y]] }));
}

// A filled oval, row by row, centered on (cx, cy).
function oval(cx: number, cy: number, rx: number, ry: number): string {
    const rows: string[] = [];
    for (let dy = -ry; dy <= ry; dy++) {
        const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2)));
        if (w > 0) {
            rows.push(rectPath(cx - w, cy + dy, 2 * w, 1));
        }
    }
    return rows.join(' ');
}

const COUNTER_Y = NOODLE_SHOP.bowl.counterY;

function wallFlowers(): Layer[] {
    const layers: Layer[] = [];
    for (let row = 0, y = 100; y < COUNTER_Y - 10; y += 20, row++) {
        for (let x = (row % 2) * 14 + 8; x < 480; x += 28) {
            const white = (x * 7 + y * 3) % 5 === 0;
            layers.push(...flower(x - 1, y - 1, white ? 'whiteCream' : 'steamOrangeLight', white ? 'steamOrange' : 'steamOrangeDark'));
        }
    }
    return layers;
}

// Where the HUD sign sits (top right), for the scene's text.
export const SIGN = { x: 328, y: 3, width: 149, height: 98 };

export const NOODLE_SHOP_BACKGROUND: Layer[] = [
    { color: 'steamOrange', path: rectPath(0, 0, 480, COUNTER_Y) },
    ...wallFlowers(),
    { color: 'steamOrangeDark', path: rectPath(0, 90, 480, 2) },

    // The ticket rail, top left
    { color: 'ink', path: `${rectPath(4, 8, 126, 3)} ${rectPath(36, 6, 2, 3)} ${rectPath(98, 6, 2, 3)}` },

    // The sign board, top right: white frame, black board, an orange rule, a flower in each corner
    { color: 'whiteCream', path: rectPath(SIGN.x, SIGN.y, SIGN.width, SIGN.height) },
    { color: 'ink', path: rectPath(SIGN.x + 2, SIGN.y + 2, SIGN.width - 4, SIGN.height - 4) },
    { color: 'steamOrange', path: rectPath(336, 50, 133, 1) },
    ...flower(333, 8, 'whiteCream', 'steamOrange'),
    ...flower(465, 8, 'whiteCream', 'steamOrange'),
    ...flower(333, 88, 'whiteCream', 'steamOrange'),
    ...flower(465, 88, 'whiteCream', 'steamOrange'),

    // The counter: a black top, then white tiles with an orange stripe and a row of black flowers
    { color: 'ink', path: rectPath(0, COUNTER_Y, 480, 6) },
    { color: 'whiteCream', path: rectPath(0, COUNTER_Y + 6, 480, 270 - COUNTER_Y - 6) },
    { color: 'steamOrange', path: rectPath(0, COUNTER_Y + 6, 480, 3) },
    { color: 'steamTileLine', path: Array.from({ length: 30 }, (_v, i) => rectPath(i * 16, COUNTER_Y + 9, 1, 270 - COUNTER_Y - 9)).join(' ') },
    { color: 'steamTileLine', path: [COUNTER_Y + 22, COUNTER_Y + 38].map((y) => rectPath(0, y, 480, 1)).join(' ') },
    ...[40, 160, 280, 400].flatMap((x) => flower(x - 1, 262, 'ink', 'whiteCream'))
];

// The bowl without its broth: white with an orange band of flowers, an ink outline, and the empty inside
// of its rim. Its middle is at BOWL_ORIGIN.x and its rim at BOWL_ORIGIN.y; the scene draws broth, noodles and
// toppings on top.
const RIM_X = 58;
const RIM_Y = 7;
export const BOWL_ORIGIN = { x: RIM_X, y: RIM_Y };

function bowlLayers(): Sprite {
    const rx = NOODLE_SHOP.bowl.rimHalfWidth;
    const depth = COUNTER_Y - 2 - NOODLE_SHOP.bowl.rimY;
    const outline: string[] = [];
    const white: string[] = [];
    const band: string[] = [];
    for (let row = 0; row < depth; row++) {
        const hw = Math.round(rx - row * 0.5);
        outline.push(rectPath(RIM_X - hw - 1, RIM_Y + row, 2 * hw + 2, 1));
        (row >= 13 && row < 24 ? band : white).push(rectPath(RIM_X - hw, RIM_Y + row, 2 * hw, 1));
    }
    return {
        width: RIM_X * 2,
        height: RIM_Y + depth + 2,
        layers: [
            { color: 'ink', path: outline.join(' ') },
            { color: 'whiteCream', path: white.join(' ') },
            { color: 'steamOrange', path: band.join(' ') },
            ...flower(RIM_X - 3, RIM_Y + 15, 'ink', 'whiteCream'),
            ...flower(RIM_X - 33, RIM_Y + 15, 'whiteCream', 'ink'),
            ...flower(RIM_X + 27, RIM_Y + 15, 'whiteCream', 'ink'),
            { color: 'ink', path: rectPath(RIM_X - 26, RIM_Y + depth - 1, 52, 3) },
            { color: 'ink', path: oval(RIM_X, RIM_Y, rx + 1, 7) },
            { color: 'bowlInside', path: oval(RIM_X, RIM_Y, rx - 1, 6) }
        ]
    };
}

export const BOWL = bowlLayers();

// The broth jug: white with an orange band and a flower, a handle on the right, the spout on the left, and a
// trolley on top that rides the rail. Its spout tip is at JUG_SPOUT; the scene pours the stream from there.
export const JUG_SPOUT = { x: 2, y: 16 };
export const JUG_ORIGIN_X = 8;
export const JUG: Sprite = {
    width: 52,
    height: 40,
    layers: [
        { color: 'ink', path: `${rectPath(4, 0, 30, 3)} ${rectPath(9, 10, 34, 30)}` },
        { color: 'whiteCream', path: rectPath(10, 11, 32, 28) },
        { color: 'steamTileLine', path: rectPath(10, 11, 32, 3) },
        { color: 'steamOrange', path: rectPath(10, 18, 32, 11) },
        ...flower(22, 20, 'whiteCream', 'ink'),
        { color: 'ink', path: `${rectPath(42, 15, 8, 3)} ${rectPath(48, 15, 3, 18)} ${rectPath(42, 30, 8, 3)}` },
        { color: 'ink', path: `${rectPath(2, 10, 9, 4)} ${rectPath(1, 13, 3, 3)} ${rectPath(10, 6, 32, 5)}` },
        { color: 'whiteCream', path: rectPath(3, 11, 7, 2) },
        { color: 'broth', path: rectPath(11, 7, 30, 3) }
    ]
};

// The 8 ingredients, 16x16, drawn at 2x in the row and the bowl and at 1x on the ticket.
export const INGREDIENT_ART: Record<IngredientId, Sprite> = {
    pork: sprite({ a: 'porkRind', b: 'porkMeat', c: 'porkFat' }, [
        '................',
        '........a.......',
        '.....aaabaaa....',
        '...aabbbbbbbaa..',
        '..aabbbbcbbbbaa.',
        '..abbbcccccbbba.',
        '.abbbcccbcccbbba',
        '.abbccbbcbbccbba',
        '.abbccbbbbbccbba',
        '.abbccbbbbbccbba',
        '.abbbcccbcccbbba',
        '..abbbcccccbbba.',
        '..aabbbbcbbbbaa.',
        '...aabbbbbbbaa..',
        '.....aaabaaa....',
        '........a.......'
    ]),
    beef: sprite({ a: 'beefLight', b: 'beefDark', c: 'beefMid' }, [
        '................',
        '................',
        '................',
        '......aab.......',
        '......bbb...aab.',
        '......bbbccbbbb.',
        '...ccb...bbbbbb.',
        '...bbb...bbb....',
        '...bbb.aab......',
        '....ccbbbbccb...',
        '....bbbbbbbbb...',
        '....bbb...bbccb.',
        '...aabccbaabbbb.',
        '...bbbbbbbbbbbb.',
        '...bbbbbbbbb....',
        '................'
    ]),
    shrimp: sprite({ a: 'ink', b: 'shrimpOrange', c: 'shrimpStripe', d: 'shrimpTail' }, [
        '................',
        '................',
        '.....abbbbb.....',
        '....bbcbbbbbb...',
        '....bbbbbbbcbb..',
        '....bbb...bbbb..',
        '...........bbbb.',
        '...........bbcb.',
        '............bbb.',
        '............bbb.',
        '.ddd.......bbbb.',
        '.ddd......bbcbb.',
        'ddd....bbbbbbb..',
        'ddd....bcbbbb...',
        '.......bbbb.....',
        '................'
    ]),
    egg: sprite({ a: 'ink', b: 'whiteCream', c: 'yolkOrange', d: 'yolkShine' }, [
        '................',
        '......aaaaa.....',
        '....aabbbbbaa...',
        '....abbbbbbba...',
        '...abbbbbbbbba..',
        '...abbbbbbbbba..',
        '..abbbbbcbbbbba.',
        '..abbbcccccbbba.',
        '..abbcccdcccbba.',
        '..abbccdddccbba.',
        '..abbcccdcccbba.',
        '...abbcccccbba..',
        '...abbbbcbbbba..',
        '....abbbbbbba...',
        '....aabbbbbaa...',
        '......aaaaa.....'
    ]),
    nori: sprite({ a: 'noriDark', b: 'noriGreen', c: 'noriShine' }, [
        '................',
        '...aaaaaaaaaa...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...abcbbbcbba...',
        '...aaaaaaaaaa...',
        '................'
    ]),
    corn: sprite({ a: 'ink', b: 'cornShine', c: 'cornYellow', d: 'cornShade' }, [
        '................',
        '..aaaa....aaaa..',
        '.abbcca..abbcca.',
        '.acccda..acccda.',
        '..acda....acda..',
        '...aa......aa...',
        '......aaaa......',
        '.....abbcca.....',
        '.....acccda.....',
        '......acda......',
        '.......aa.......',
        '..aaaa.....aaaa.',
        '.abbcca...abbcca',
        '.acccda...acccda',
        '..acda.....acda.',
        '...aa.......aa..'
    ]),
    scallion: sprite({ a: 'scallionGreen', b: 'scallionPale' }, [
        '................',
        '................',
        '....a......a....',
        '..aaaaa..aaaaa..',
        '..aabaa..aabaa..',
        '..aaaaa..aaaaa..',
        '....a......a....',
        '.......a........',
        '.....aaaaa......',
        '.....aabaa......',
        '...a.aaaaa..a...',
        '.aaaaa.a..aaaaa.',
        '.aabaa....aabaa.',
        '.aaaaa....aaaaa.',
        '...a........a...',
        '................'
    ]),
    chili: sprite({ a: 'ink', b: 'whiteCream', c: 'chiliOil', d: 'chiliOilDark', e: 'steamOrangeLight', f: 'cornYellow', g: 'cupPleat' }, [
        '................',
        '................',
        '...aaaaaaaaaa...',
        '..abbbbbbbbbba..',
        '.abccdcceccdcba.',
        '.abcfccdccfccba.',
        '.abdceccfccedba.',
        '..abbbbbbbbbba..',
        '..abgbgbgbgbga..',
        '..abgbgbgbgbga..',
        '...abgbgbgbga...',
        '...abgbgbgbga...',
        '....abgbgbga....',
        '....aaaaaaaa....',
        '................',
        '................'
    ]),
};
