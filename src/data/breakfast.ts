// Breakfast Rush (GB Eats) tuning numbers and kitchen layout, from the prototype in docs/mocks/GBEats.dc.html.
// Every number a playtest might change is here. Times are game seconds; money is cents; positions are game pixels
// on the 480x270 screen, the same numbers the prototype uses.

export const BREAKFAST = {
    roundSec: 180,
    // The time bar turns red for the last part of the shift.
    hurrySec: 30,

    // Cook stages: the second at which each stage starts.
    egg: { easy: 10, medium: 20, hard: 30 },
    bacon: { crispy: 8, burnt: 20 },
    sausage: { browned: 10, burnt: 22 },
    toast: { toasted: 8, burnt: 20 },
    fries: { golden: 10, burnt: 30 },
    // Oil flecks on bacon, sausage and home fries once they are ready: slow at first, speeding up until they
    // burn, then staying at the fast speed. Frames a second, over a loop of 4 frames.
    sizzle: { slowFps: 3, fastFps: 16, frames: 4 },
    // Smoke from a slot whose slice is down: a white wisp once toasted, grey smoke for the 4 s before it burns,
    // then black smoke.
    smoke: { white: 8, grey: 16, black: 20 },

    // The player's levels. A level says how many tickets hang at once, what customers order, how long they wait in
    // seconds (null: forever), and the share of New Yorkers (TO GO tickets) on quiet days (Monday to Thursday) and
    // busy ones. `news` shows when it is reached.
    levels: [
        {
            tickets: 2, eggs: ['easy'], breads: ['white', 'wheat'],
            patience: { regular: null, newYorker: 40 }, newYorkers: { quiet: 1 / 10, busy: 1 / 5 }, news: []
        },
        {
            tickets: 3, eggs: ['easy', 'medium'], breads: ['white', 'wheat'],
            patience: { regular: null, newYorker: 40 }, newYorkers: { quiet: 1 / 10, busy: 1 / 5 }, news: ['3 TICKETS', 'OVER MEDIUM EGGS']
        },
        {
            tickets: 3, eggs: ['easy', 'medium', 'hard'], breads: ['white', 'wheat', 'pumpernickel'],
            patience: { regular: null, newYorker: 40 }, newYorkers: { quiet: 1 / 10, busy: 1 / 5 }, news: ['PUMPERNICKEL', 'OVER HARD EGGS']
        },
        {
            tickets: 3, eggs: ['easy', 'medium', 'hard'], breads: ['white', 'wheat', 'pumpernickel'],
            patience: { regular: 45, newYorker: 35 }, newYorkers: { quiet: 1 / 10, busy: 1 / 5 }, news: ['EVERYONE IS IN', 'A HURRY NOW']
        },
        {
            tickets: 3, eggs: ['easy', 'medium', 'hard'], breads: ['white', 'wheat', 'pumpernickel'],
            patience: { regular: 45, newYorker: 35 }, newYorkers: { quiet: 1 / 5, busy: 1 / 3 }, news: ['MORE NEW YORKERS']
        }
    ],
    // Tipped plates in a row to reach the next level.
    tipsToLevelUp: 3,
    taxiMarks: 10,
    walkOutFlashSec: 5,
    flashStepSec: 0.25,

    // How long a served ticket shows its stamp before the next order replaces it.
    stampSec: 1.6,

    // Pay, like Coco's: a base per paid plate, times how good the plate was. New Yorkers pay double.
    platePayCents: 300,
    payMultiplier: { perfect: 1.5, small: 1.25, noTip: 1, noPay: 0 },
    newYorkerPayMultiplier: 2,

    firstTicketNumber: 21,
    tables: ['TABLE 1', 'TABLE 2', 'TABLE 3', 'TABLE 4', 'TABLE 5', 'COUNTER', 'BOOTH']
} as const;

// Where things sit in the kitchen. Each spot is the top-left corner of its sprite.
export const KITCHEN = {
    eggSpots: [[218, 121], [254, 121], [292, 121], [218, 150], [254, 150], [292, 150]],
    meatRows: [[156, 120], [156, 133], [156, 149], [156, 162]],
    basketX: [22, 86],
    basketY: 132,
    slotX: [348, 378, 408, 438],
    plateX: [10, 112, 214],
    plateY: 204,
    loafX: { white: 340, wheat: 386, pumpernickel: 432 }
} as const;
