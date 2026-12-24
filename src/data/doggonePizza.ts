// The numbers and the three rooms of Doggone Pizza (Baba Louie's). The rules are in src/logic/doggonePizza.ts.
// Distances are in room pixels, speeds in pixels per second, and times in seconds.

export const DOGGONE_PIZZA = {
    runSpeed: 102,
    acceleration: 900,
    gravity: 900,
    jumpSpeed: 302,
    // How fast the player bounces off a dog they land on.
    boopSpeed: 235,
    // A jump still works this long after walking off an edge, and a press this long before landing.
    coyoteSec: 0.09,
    jumpBufferSec: 0.12,
    // No dog can bite for this long after a slice is lost.
    safeSec: 1.7,
    slices: 4,
    startCrusts: 2,
    // How many of each topping an order needs.
    toppingsNeeded: 3,
    // A New Yorker's clock for each room, the grace after it runs out, and how many times the order pays.
    newYorkerSec: [60, 75, 90],
    newYorkerGraceSec: 5,
    newYorkerPayTimes: 2,
    hurrySec: 15,
    tapeMarks: 10,
    // Pay in cents: for the first order (the second pays twice this, the third three times), for each slice that
    // reaches the oven, and for each topping past the ones the order needs.
    orderPayCents: 100,
    slicePayCents: 25,
    extraPayCents: 10
} as const;

export type ToppingId = 'tomato' | 'cheese' | 'basil' | 'mushroom' | 'olive' | 'pepperoni' | 'pepper';
export type DogKind = 'dog' | 'shep' | 'pup';
export type PlatformKind = 'table' | 'bar' | 'shelf' | 'steel' | 'crate' | 'barrel';
export type RoomTheme = 'dining' | 'kitchen' | 'cellar';

export interface PizzaLevel {
    name: string;
    room: string;
    theme: RoomTheme;
    length: number;
    toppings: ToppingId[];
    // Open cellar hatches in the floor: [from x, to x].
    gaps: [number, number][];
    // Crusts to pick up: [x, height above the floor].
    crusts: [number, number][];
    // Things to stand on: [kind, left x, width, height]. The player can jump up through one and drop down from it.
    platforms: [PlatformKind, number, number, number][];
    // Where the toppings float: [x, height above the floor]. They are dealt to the spots in turn, so each topping
    // appears 4 times, one more than the order needs.
    spots: [number, number][];
    dogs: [DogKind, number][];
}

export const PIZZA_LEVELS: PizzaLevel[] = [
    {
        name: 'MARGHERITA', room: 'DINING ROOM', theme: 'dining', length: 1960, toppings: ['tomato', 'cheese', 'basil'],
        gaps: [[830, 872], [1420, 1468]],
        crusts: [[470, 12], [1250, 12]],
        platforms: [
            ['table', 210, 52, 28], ['table', 330, 52, 28], ['shelf', 392, 64, 64], ['bar', 520, 96, 30], ['shelf', 618, 56, 66],
            ['shelf', 690, 56, 100], ['table', 770, 48, 28], ['shelf', 826, 52, 62], ['table', 960, 52, 28], ['bar', 1070, 80, 30],
            ['shelf', 1160, 60, 64], ['shelf', 1236, 60, 98], ['table', 1330, 52, 28], ['shelf', 1420, 50, 58], ['table', 1540, 52, 28],
            ['shelf', 1602, 64, 64], ['bar', 1690, 80, 30]
        ],
        spots: [
            [150, 14], [236, 42], [424, 78], [568, 44], [646, 80], [718, 114], [852, 78], [1010, 14], [1190, 78], [1266, 112],
            [1445, 72], [1634, 78]
        ],
        dogs: [['dog', 300], ['dog', 470], ['dog', 700], ['shep', 1040], ['dog', 1290], ['dog', 1580], ['shep', 1740]]
    },
    {
        name: 'MUSHROOM & OLIVE', room: 'KITCHEN', theme: 'kitchen', length: 2160, toppings: ['tomato', 'cheese', 'mushroom', 'olive'],
        gaps: [[560, 606], [1010, 1060], [1610, 1662]],
        crusts: [[400, 12], [1100, 42], [1500, 12]],
        platforms: [
            ['steel', 190, 90, 30], ['shelf', 290, 60, 66], ['steel', 430, 100, 30], ['shelf', 556, 54, 62], ['shelf', 630, 60, 98],
            ['crate', 720, 28, 24], ['crate', 748, 28, 48], ['shelf', 796, 70, 84], ['steel', 920, 70, 30], ['shelf', 1008, 54, 58],
            ['steel', 1080, 80, 30], ['shelf', 1176, 56, 66], ['shelf', 1250, 56, 100], ['shelf', 1326, 56, 66], ['steel', 1420, 90, 30],
            ['crate', 1560, 28, 24], ['shelf', 1606, 60, 56], ['steel', 1700, 80, 30], ['shelf', 1790, 60, 66], ['shelf', 1866, 50, 100],
            ['steel', 1920, 60, 30]
        ],
        spots: [
            [140, 14], [236, 44], [320, 80], [480, 44], [583, 76], [660, 112], [762, 62], [830, 98], [955, 44], [1035, 72],
            [1204, 80], [1278, 114], [1354, 80], [1636, 70], [1820, 80], [1890, 114]
        ],
        dogs: [
            ['dog', 360], ['pup', 500], ['dog', 690], ['shep', 860], ['pup', 960], ['shep', 1200], ['pup', 1380], ['dog', 1480],
            ['shep', 1740], ['pup', 1880]
        ]
    },
    {
        name: 'THE WORKS', room: 'CELLAR', theme: 'cellar', length: 2420, toppings: ['tomato', 'cheese', 'pepperoni', 'pepper', 'mushroom'],
        gaps: [[420, 466], [880, 934], [1180, 1230], [1700, 1756], [2010, 2056]],
        crusts: [[250, 12], [700, 78], [1290, 12], [1800, 12]],
        platforms: [
            ['barrel', 180, 30, 28], ['crate', 300, 28, 24], ['crate', 328, 28, 48], ['shelf', 378, 50, 84], ['shelf', 446, 50, 54],
            ['barrel', 540, 60, 28], ['shelf', 610, 56, 64], ['shelf', 680, 60, 64], ['shelf', 756, 56, 98], ['crate', 840, 28, 24],
            ['shelf', 882, 50, 56], ['barrel', 960, 60, 28], ['shelf', 1034, 56, 64], ['shelf', 1106, 56, 98], ['shelf', 1180, 50, 64],
            ['crate', 1330, 28, 24], ['crate', 1358, 28, 48], ['shelf', 1406, 60, 86], ['barrel', 1500, 60, 28], ['shelf', 1572, 56, 64],
            ['crate', 1660, 28, 24], ['shelf', 1704, 50, 58], ['shelf', 1772, 56, 94], ['barrel', 1870, 60, 28], ['shelf', 1944, 54, 64],
            ['shelf', 2008, 50, 98], ['barrel', 2090, 60, 28], ['shelf', 2160, 56, 64]
        ],
        spots: [
            [140, 14], [195, 42], [342, 62], [403, 98], [471, 68], [570, 42], [638, 78], [784, 112], [907, 70], [990, 42],
            [1062, 78], [1134, 112], [1205, 78], [1372, 62], [1436, 100], [1600, 78], [1729, 72], [1800, 108], [1971, 78], [2188, 78]
        ],
        dogs: [
            ['pup', 360], ['shep', 560], ['dog', 680], ['pup', 800], ['shep', 1030], ['pup', 1130], ['dog', 1280], ['shep', 1450],
            ['pup', 1590], ['shep', 1860], ['pup', 1960], ['dog', 2120], ['shep', 2220]
        ]
    }
];
