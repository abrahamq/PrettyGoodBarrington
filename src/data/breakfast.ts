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

    // New Yorkers (TO GO tickets): the same odds as Coco's Candy Shop, by in-game weekday.
    newYorkerChance: { quiet: 0.1, busy: 1 / 3 },
    newYorkerPatienceSec: 35,
    taxiMarks: 10,
    walkOutFlashSec: 5,
    flashStepSec: 0.25,

    // How long a served ticket shows its stamp before the next order replaces it.
    stampSec: 1.6,

    // Pay, like Coco's: a base per paid plate, times how good the plate was. New Yorkers pay double.
    platePayCents: 300,
    payMultiplier: { perfect: 1.5, small: 1.25, noTip: 1, noPay: 0 },
    newYorkerPayMultiplier: 2,

    firstTicketNumber: 24,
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

// The HOW TO PLAY box shown before a shift. Each line is one row of 8-pixel text, so it must fit the box.
export const HOW_TO_MAX_CHARS = 50;
export const BREAKFAST_HOW_TO: readonly string[] = [
    'COOK WHAT EACH TICKET SHOWS, THEN SERVE THE PLATE.',
    'TAP THE EGGS, BACON OR SAUSAGE TO START COOKING.',
    'DRAG A POTATO TO A FRY BASKET, BREAD TO A TOASTER.',
    'TAP A TOASTER LEVER TO POP THE TOAST UP OR DOWN.',
    'DRAG FOOD TO A PLATE. DRAG A PLATE DOWN TO SERVE.',
    'OR TAP A THING ONCE, THEN TAP WHERE IT GOES.',
    'A BETTER PLATE PAYS A BIGGER TIP. BURNT: NO TIP.',
    'TO GO TICKETS PAY DOUBLE, BUT THEY WALK OUT FAST.',
    `THE SHIFT LASTS ${BREAKFAST.roundSec / 60} MINUTES FROM YOUR FIRST TAP.`,
    'USE THE MOUSE OR TOUCH. THE [B] KEY QUITS.'
];
export const HOW_TO_BOX = {
    margin: 16,
    lineHeight: 11,
    width: HOW_TO_MAX_CHARS * 8 + 32,
    height: 82 + BREAKFAST_HOW_TO.length * 11
} as const;
