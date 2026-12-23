// Scoop Stack rules (SoCo Creamery). No Phaser here: each function takes a state and returns a new one,
// and the scene only draws the state and passes on taps.
//
// A scoop slides left and right above the cone. Dropping it lets it fall onto the stack. It lands if it is
// within `tolerance` pixels of the top scoop's current position; otherwise it spills and the run is lost.
// Each landing adds the size of its offset to the wobble. The stack sways more with more wobble and more
// scoops, and the wobble slowly settles over time. Too much wobble topples the stack.
// A customer orders a cone of flavors, from the bottom scoop up. The player picks a flavor before each drop.
// A scoop of the wrong flavor that lands also loses the cone. Stack every scoop of the order to win it.
// Most customers wait as long as it takes; an NY visitor has a patience limit (`timeLimitMs`), and running out
// loses the cone. A shift of customers, levels and pay is in src/logic/scoopShift.ts.
//
// Positions are in game pixels. x is measured from the middle of the cone; y grows downward, and a
// scoop's y is its bottom edge.

export type Flavor = 'vanilla' | 'darkChoc' | 'strawberry' | 'mintChip' | 'cookieDough' | 'birthdayCake' | 'oreo';
export type LossReason = 'spill' | 'topple' | 'time' | 'wrongFlavor';
export type WobbleLevel = 'safe' | 'warn' | 'danger';

// The pixel numbers are 1.75 times the ones tuned at 240x160, because the scoop is 28 pixels wide instead of 16.
// So a landing forgives the same share of a scoop, and the scoop crosses its slide range in the same time.
// The fall is 110 pixels at 330 px/s: a third of a second, as before.
export const SCOOP_STACK = {
    // Every flavor, in board order. The first four are always on; the rest unlock with the level
    // (src/data/scoopShift.ts).
    flavors: ['vanilla', 'darkChoc', 'strawberry', 'mintChip', 'cookieDough', 'birthdayCake', 'oreo'] as Flavor[],
    startingFlavors: ['vanilla', 'darkChoc', 'strawberry', 'mintChip'] as Flavor[],
    scoopWidth: 28,
    // How far off-centre a scoop can land and stay on (12.25 until 2026-12-23; raised a little to make the game easier).
    tolerance: 13.5,
    // A landing this close to the scoop below is neat, and earns a bonus (src/data/scoopShift.ts).
    neatTolerance: 3.5,
    toppleWobble: 35,
    // A 3-scoop order topples sooner: with so few landings it could hardly topple at 35.
    smallOrderScoops: 3,
    smallOrderToppleWobble: 20,
    wobbleDecayPerSecond: 3.5,
    swayPeriodMs: 1400,
    swayPerWobble: 0.35,
    swayHeightFactor: 0.25,
    maxSway: 17.5,
    slideRange: 77,
    slideSpeed: 105,
    slideSpeedPerScoop: 26.25,
    slideY: 56,
    fallSpeed: 330,
    coneTopY: 166,
    scoopStep: 13
};

export interface Scoop {
    flavor: Flavor;
    // Where this scoop rests, not counting the sway.
    x: number;
}

export interface ScoopStackState {
    status: 'playing' | 'won' | 'lost';
    lossReason: LossReason | null;
    elapsedMs: number;
    // How long the customer waits, or null for no limit.
    timeLimitMs: number | null;
    slideX: number;
    slideDirection: 1 | -1;
    // What the customer wants, from the bottom scoop up.
    order: Flavor[];
    // The flavors on offer for this cone, in board order: the player can pick only these.
    flavors: Flavor[];
    // The flavor the next drop uses. A scoop that is already falling keeps its own.
    selected: Flavor;
    falling: { x: number; y: number; flavor: Flavor } | null;
    stack: Scoop[];
    wobble: number;
    // Scoops that landed neatly: within `neatTolerance` of the scoop below.
    neatLandings: number;
    // The scoop that missed, so the scene can show it falling off.
    spilled: { x: number; flavor: Flavor } | null;
}

export function newScoopStack(
    order: Flavor[],
    timeLimitMs: number | null = null,
    flavors: Flavor[] = SCOOP_STACK.startingFlavors
): ScoopStackState {
    return {
        status: 'playing',
        lossReason: null,
        elapsedMs: 0,
        timeLimitMs,
        slideX: -SCOOP_STACK.slideRange,
        slideDirection: 1,
        order,
        flavors,
        selected: flavors[0],
        falling: null,
        stack: [],
        wobble: 0,
        neatLandings: 0,
        spilled: null
    };
}

// One flavor per scoop, from `flavors`. No flavor comes twice in a row, so the player has to pick again before
// every drop.
export function randomOrder(
    scoops: number,
    random: () => number = Math.random,
    flavors: Flavor[] = SCOOP_STACK.startingFlavors
): Flavor[] {
    const order: Flavor[] = [];

    for (let i = 0; i < scoops; i++) {
        const choices = flavors.filter((flavor) => flavor !== order[i - 1]);
        order.push(choices[Math.floor(random() * choices.length)]);
    }

    return order;
}

// The flavor the customer wants on top of the stack next, or null when the order is full.
export function wantedFlavor(state: ScoopStackState): Flavor | null {
    return state.order[state.stack.length] ?? null;
}

export function selectFlavor(state: ScoopStackState, flavor: Flavor): ScoopStackState {
    if (state.status !== 'playing' || !state.flavors.includes(flavor)) {
        return state;
    }

    return { ...state, selected: flavor };
}

// Picks the flavor `step` rows down the board (or up, for -1), skipping locked ones and going around at the ends.
export function stepFlavor(state: ScoopStackState, step: 1 | -1): ScoopStackState {
    const flavors = state.flavors;
    const index = flavors.indexOf(state.selected) + step;

    return selectFlavor(state, flavors[(index + flavors.length) % flavors.length]);
}

export function dropScoop(state: ScoopStackState): ScoopStackState {
    if (state.status !== 'playing' || state.falling) {
        return state;
    }

    return { ...state, falling: { x: state.slideX, y: SCOOP_STACK.slideY, flavor: state.selected } };
}

export function updateScoopStack(state: ScoopStackState, deltaMs: number): ScoopStackState {
    if (state.status !== 'playing') {
        return state;
    }

    const seconds = deltaMs / 1000;
    let next: ScoopStackState = {
        ...state,
        elapsedMs: state.elapsedMs + deltaMs,
        wobble: Math.max(0, state.wobble - SCOOP_STACK.wobbleDecayPerSecond * seconds),
        ...slide(state, seconds)
    };

    if (next.falling) {
        const y = next.falling.y + SCOOP_STACK.fallSpeed * seconds;
        next = y >= landingY(next) ? land(next, next.falling.x, next.falling.flavor) : { ...next, falling: { ...next.falling, y } };
    }

    if (next.status === 'playing' && state.timeLimitMs !== null && next.elapsedMs >= state.timeLimitMs) {
        next = { ...next, status: 'lost', lossReason: 'time', falling: null };
    }

    return next;
}

// Resolves a scoop arriving on top of the stack at `dropX`.
export function land(state: ScoopStackState, dropX: number, flavor: Flavor = state.selected): ScoopStackState {
    const offset = dropX - topX(state);

    if (Math.abs(offset) > SCOOP_STACK.tolerance) {
        return { ...state, status: 'lost', lossReason: 'spill', falling: null, spilled: { x: dropX, flavor } };
    }

    const restX = dropX - swayOffset(state);
    const stack = [...state.stack, { flavor, x: state.stack.length === 0 ? dropX : restX }];
    const wobble = state.wobble + Math.abs(offset);
    const neatLandings = state.neatLandings + (Math.abs(offset) <= SCOOP_STACK.neatTolerance ? 1 : 0);
    const landed = { ...state, stack, wobble, neatLandings, falling: null };

    if (flavor !== wantedFlavor(state)) {
        return { ...landed, status: 'lost', lossReason: 'wrongFlavor' };
    }
    if (wobble >= toppleWobbleFor(state)) {
        return { ...landed, status: 'lost', lossReason: 'topple' };
    }
    if (stack.length >= state.order.length) {
        return { ...landed, status: 'won' };
    }

    return landed;
}

// How far the top of the stack leans right now (negative is left). The cone itself never sways.
export function swayOffset(state: ScoopStackState): number {
    const amplitude = Math.min(
        SCOOP_STACK.maxSway,
        state.wobble * SCOOP_STACK.swayPerWobble * (1 + SCOOP_STACK.swayHeightFactor * state.stack.length)
    );

    return amplitude * Math.sin((2 * Math.PI * state.elapsedMs) / SCOOP_STACK.swayPeriodMs);
}

// Where each scoop is drawn right now: its resting place plus its share of the sway (more for higher scoops).
export function scoopOffsets(state: ScoopStackState): number[] {
    const sway = swayOffset(state);
    const count = state.stack.length;

    return state.stack.map((scoop, i) => scoop.x + (sway * (i + 1)) / count);
}

// The y where a falling scoop's bottom touches the top of the stack.
export function landingY(state: ScoopStackState): number {
    return SCOOP_STACK.coneTopY - state.stack.length * SCOOP_STACK.scoopStep;
}

export function wobbleFraction(state: ScoopStackState): number {
    return Math.min(1, state.wobble / toppleWobbleFor(state));
}

// The wobble that topples this cone: lower for a small order.
export function toppleWobbleFor(state: ScoopStackState): number {
    return state.order.length <= SCOOP_STACK.smallOrderScoops ? SCOOP_STACK.smallOrderToppleWobble : SCOOP_STACK.toppleWobble;
}

export function wobbleLevel(state: ScoopStackState): WobbleLevel {
    const fraction = wobbleFraction(state);

    if (fraction < 0.5) {
        return 'safe';
    }
    return fraction < 0.8 ? 'warn' : 'danger';
}

// Time left before the customer gives up, or Infinity for a customer with no limit.
export function timeLeftMs(state: ScoopStackState): number {
    return state.timeLimitMs === null ? Infinity : Math.max(0, state.timeLimitMs - state.elapsedMs);
}

// The share of the customer's patience left, from 1 down to 0 (always 1 with no limit).
export function patienceFraction(state: ScoopStackState): number {
    return state.timeLimitMs === null ? 1 : timeLeftMs(state) / state.timeLimitMs;
}

// 100 points per scoop on the cone that matches the order.
export function scoreFor(state: ScoopStackState): number {
    return state.stack.filter((scoop, i) => scoop.flavor === state.order[i]).length * 100;
}

function topX(state: ScoopStackState): number {
    if (state.stack.length === 0) {
        return 0;
    }
    return state.stack[state.stack.length - 1].x + swayOffset(state);
}

// The sliding scoop speeds up as the stack grows, and turns around at each end of its range.
function slide(state: ScoopStackState, seconds: number): Pick<ScoopStackState, 'slideX' | 'slideDirection'> {
    const range = SCOOP_STACK.slideRange;
    const speed = SCOOP_STACK.slideSpeed + SCOOP_STACK.slideSpeedPerScoop * state.stack.length;
    let x = state.slideX + state.slideDirection * speed * seconds;
    let direction = state.slideDirection;

    if (x > range) {
        x = range - (x - range);
        direction = -1;
    } else if (x < -range) {
        x = -range + (-range - x);
        direction = 1;
    }

    return { slideX: Math.max(-range, Math.min(range, x)), slideDirection: direction };
}
