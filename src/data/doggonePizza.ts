// The numbers and the three maps of Doggone Pizza (Baba Louie's). The rules are in src/logic/doggonePizza.ts.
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
    // A shift is two minutes of orders. This many delivered pizzas move the player up a level, and this many in one
    // shift make it a good shift, which counts toward opening the next shop.
    shiftSec: 120,
    deliveriesToLevelUp: 3,
    deliveriesForGoodShift: 2,
    // Pay in cents, by level: the pizza, then a tip for each slice left and each spare topping. A New Yorker doubles
    // the tip. Set so that a clean two minutes pays what a clean shift at Steam does, about $16, at every level.
    basePayCents: [200, 300, 400],
    slicePayCents: 50,
    extraPayCents: 10,
    newYorkerTipTimes: 2,
    // A New Yorker's clock for each level, and the grace after it runs out.
    newYorkerSec: [35, 45, 55],
    newYorkerGraceSec: 5,
    hurrySec: 15,
    tapeMarks: 10,
    // An old board breaks this long after the player steps on it, and is back this long after that step.
    crumbleSec: 0.6,
    crumbleBackSec: 3.6,
    // One entry per level: how fast the dogs go, and how far off a shepherd sees the player, how long it barks
    // before it charges, and how fast it charges.
    dogsByLevel: [
        { speed: 1, seePx: 120, warnSec: 0.45, chargeSpeed: 126 },
        { speed: 1.25, seePx: 135, warnSec: 0.36, chargeSpeed: 138 },
        { speed: 1.45, seePx: 150, warnSec: 0.3, chargeSpeed: 150 }
    ]
} as const;

export type ToppingId = 'tomato' | 'cheese' | 'basil' | 'mushroom' | 'olive' | 'pepperoni' | 'pepper';
export type DogKind = 'dog' | 'shep' | 'pup';
export type PlatformKind = 'table' | 'bar' | 'shelf' | 'steel' | 'crate' | 'barrel' | 'belt' | 'tray' | 'crumb';
export type RoomTheme = 'dining' | 'kitchen' | 'cellar';

// [kind, left x, width, height above the floor], and for three kinds more:
//   a belt, [.., speed]: carries the player along;
//   a tray, [.., across, up, seconds]: hangs from the ceiling and moves that far and back in that time;
//   a crumb: an old board that breaks soon after the player steps on it, and comes back later.
export type PlatformSpec = [kind: PlatformKind, left: number, width: number, height: number, a?: number, b?: number, sec?: number];

export interface PizzaLevel {
    name: string;
    room: string;
    // A warning on the order card about what is new in this room.
    tip?: string;
    theme: RoomTheme;
    length: number;
    toppings: ToppingId[];
    // Open cellar hatches in the floor: [from x, to x].
    gaps: [number, number][];
    // Crusts to pick up: [x, height above the floor].
    crusts: [number, number][];
    // Things to stand on. The player can jump up through one and drop down from it.
    platforms: PlatformSpec[];
    // Where the toppings float: [x, height above the floor]. They are dealt to the spots in turn, so each topping
    // appears 4 times, one more than the order needs.
    spots: [number, number][];
    // [kind, x], or [kind, x, height] for a dog on the platform of that height.
    dogs: [kind: DogKind, x: number, height?: number][];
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
        name: 'MUSHROOM & OLIVE', room: 'KITCHEN', tip: 'MIND THE BELTS!', theme: 'kitchen', length: 2300,
        toppings: ['tomato', 'cheese', 'mushroom', 'olive'],
        gaps: [[420, 540], [900, 960], [1180, 1360], [1760, 1880]],
        crusts: [[590, 64], [1390, 12], [1900, 12]],
        platforms: [
            ['steel', 170, 70, 30], ['belt', 250, 120, 30, -55], ['shelf', 300, 56, 68], ['tray', 425, 40, 34, 75, 0, 3.6],
            ['shelf', 456, 48, 78], ['crate', 570, 28, 24], ['crate', 598, 28, 48], ['shelf', 650, 60, 84], ['shelf', 734, 56, 112],
            ['belt', 780, 110, 30, 60], ['shelf', 905, 50, 62], ['steel', 990, 80, 30], ['shelf', 1090, 54, 66],
            ['tray', 1185, 38, 30, 60, 0, 3.2], ['tray', 1296, 38, 34, 0, 50, 3.4], ['belt', 1400, 130, 30, -60], ['shelf', 1440, 50, 68],
            ['shelf', 1512, 50, 100], ['steel', 1590, 70, 30], ['crate', 1690, 28, 24], ['crate', 1718, 28, 48],
            ['tray', 1768, 38, 52, 70, 0, 3], ['shelf', 1800, 44, 94], ['steel', 1920, 80, 30], ['shelf', 2020, 56, 66],
            ['shelf', 2090, 50, 100]
        ],
        spots: [
            [140, 14], [326, 82], [480, 92], [680, 98], [762, 126], [836, 44], [930, 76], [1030, 44], [1117, 80], [1315, 98],
            [1465, 82], [1537, 114], [1625, 44], [1822, 108], [2048, 80], [2115, 114]
        ],
        dogs: [
            ['pup', 370], ['dog', 690], ['shep', 800], ['dog', 1030, 30], ['shep', 1130], ['pup', 1430], ['dog', 1520], ['shep', 1650],
            ['pup', 1960], ['shep', 2070]
        ]
    },
    {
        name: 'THE WORKS', room: 'CELLAR', tip: 'OLD BOARDS BREAK!', theme: 'cellar', length: 2700,
        toppings: ['tomato', 'cheese', 'pepperoni', 'pepper', 'mushroom'],
        gaps: [[330, 470], [760, 1040], [1240, 1300], [1500, 1780], [2060, 2240]],
        crusts: [[490, 12], [1132, 62], [1810, 38], [2260, 12]],
        platforms: [
            ['barrel', 190, 60, 28], ['crumb', 340, 40, 40], ['crumb', 402, 40, 70], ['barrel', 520, 90, 28], ['shelf', 630, 50, 66],
            ['crumb', 690, 40, 98], ['crumb', 770, 38, 30], ['tray', 830, 36, 40, 0, 52, 3.4], ['shelf', 895, 76, 92],
            ['crumb', 990, 40, 58], ['crate', 1090, 28, 24], ['crate', 1118, 28, 48], ['shelf', 1170, 50, 84], ['crumb', 1250, 40, 56],
            ['barrel', 1340, 60, 28], ['shelf', 1420, 50, 64], ['tray', 1505, 36, 34, 70, 0, 3.2], ['crumb', 1625, 36, 60],
            ['tray', 1675, 36, 60, 70, 0, 2.8], ['crate', 1800, 28, 24], ['crate', 1828, 28, 48], ['shelf', 1876, 60, 86],
            ['shelf', 1956, 50, 112], ['crumb', 2066, 36, 30], ['crumb', 2120, 36, 58], ['crumb', 2176, 36, 84],
            ['barrel', 2290, 90, 28], ['shelf', 2400, 56, 64], ['crumb', 2476, 40, 98]
        ],
        spots: [
            [140, 14], [420, 84], [565, 42], [655, 80], [710, 112], [848, 108], [935, 108], [1008, 74], [1195, 98], [1270, 70],
            [1370, 42], [1445, 78], [1643, 76], [1745, 76], [1906, 100], [1981, 126], [2138, 74], [2194, 100], [2428, 78], [2496, 114]
        ],
        dogs: [
            ['shep', 250], ['pup', 565, 28], ['shep', 690], ['dog', 935, 92], ['pup', 1090], ['shep', 1190], ['pup', 1370],
            ['shep', 1450], ['pup', 1850], ['shep', 1990], ['dog', 2030], ['dog', 2335, 28], ['shep', 2430], ['pup', 2510]
        ]
    }
];
