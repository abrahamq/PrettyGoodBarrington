// Steam noodle bar rules. No Phaser here: each function takes a state and returns a new one, and the scene
// only draws the state and passes on input. The numbers are in src/data/noodleShop.ts.
//
// One customer at a time hangs a ticket: one meat and two toppings. Each bowl takes three steps, one screen each:
//   pull:  the hands stretch and fold the dough in a steady rhythm. A tap while the dough is stretched tight
//          doubles the strands; a tap off the beat snaps it back to 1. At 128 strands (silky) the noodles drop
//          into a bowl by themselves.
//   pour:  the bowl wanders the counter. Holding pushes the broth jug right; letting go lets it drift left.
//          The bowl fills while the stream lands in it. How much of the pour hit the bowl rates it clean, OK or messy.
//   top:   the 8 ingredients sit in a row over the bowl, which sweeps end to end. A tap drops one straight down;
//          it lands only if the bowl is under it. Once three have landed, the bowl serves itself.
// If the customer's patience runs out after the noodles dropped, they get the bowl as it is; if it runs out
// while you're still pulling, they leave. The shift is a fixed 2 minutes.
//
// Money is counted in cents. The scene adds a finished shift's pay to the player's money (bankPay in session.ts).
import { newYorkerChance, type DayKind } from '../data/newYorkers.ts';
import {
    INGREDIENTS, MEATS, NOODLE_SHOP, TOPPINGS, type IngredientId, type MeatId, type ToppingId
} from '../data/noodleShop.ts';
import { random, randomIndex, shuffle } from './random.ts';

export type Stage = 'pull' | 'drop' | 'pour' | 'top' | 'done';
export type PourQuality = 'clean' | 'ok' | 'messy';

export interface Ticket {
    id: number;
    meat: MeatId;
    toppings: [ToppingId, ToppingId];
    nyVisitor: boolean;
    patienceMs: number;
    patienceLeftMs: number;
    // Set once the ticket is on its way off the rail.
    leaving: { kind: 'served' | 'gone'; ms: number } | null;
    // How long the ticket has been up, for its slide-in.
    ageMs: number;
}

export interface Pull {
    // Where the hands are in their stretch cycle, in radians. 0 is hands together; pi is widest.
    phase: number;
    strands: number;
    pulls: number;
    // The cycle the last good pull came in, so one stretch can't be pulled twice.
    lastCycle: number;
    // Counts down while the dough lies snapped.
    snapMs: number;
    // Counts down from silky to the drop.
    autoMs: number;
}

export interface Bowl {
    x: number;
    // 0 to 1.
    fill: number;
    noodles: number;
    pour: PourQuality | null;
    items: IngredientId[];
}

export interface Pour {
    jugX: number;
    jugSpeed: number;
    onMs: number;
    offMs: number;
    onTarget: boolean;
}

export interface Falling {
    item: IngredientId;
    // Left edge of the 32x32 icon, and its top.
    x: number;
    y: number;
    speed: number;
    missed: boolean;
}

// Things that happened during one step, for the scene's sounds and pop-up words. Cleared at the start of
// every update and action.
export type NoodleEvent =
    | { kind: 'goodPull'; strands: number }
    | { kind: 'snap' }
    | { kind: 'silky' }
    | { kind: 'pourStart' }
    | { kind: 'pourDone'; quality: PourQuality }
    | { kind: 'spill'; x: number }
    | { kind: 'landed'; item: IngredientId }
    | { kind: 'missed'; item: IngredientId; x: number }
    | { kind: 'alreadyIn'; item: IngredientId }
    | { kind: 'served'; result: ServeResult }
    | { kind: 'left' }
    | { kind: 'newTicket' }
    | { kind: 'levelUp'; level: number };

export interface ServeResult {
    // How many of the ticket's three items are in the bowl.
    right: number;
    timeUp: boolean;
    payCents: number;
    tipCents: number;
}

export interface NoodleShopState {
    stage: Stage;
    stageMs: number;
    elapsedMs: number;
    shiftLeftMs: number;
    seed: number;
    day: DayKind;
    level: number;
    perfects: number;
    ticket: Ticket | null;
    nextTicketMs: number;
    nextTicketId: number;
    pull: Pull;
    bowl: Bowl;
    pour: Pour | null;
    // Where the wandering bowl is heading, and when it picks a new spot.
    wander: { targetX: number; retargetMs: number } | null;
    sweepDirection: 1 | -1;
    falling: Falling[];
    serveInMs: number | null;
    served: number;
    // Perfect bowls this shift; unlike `perfects`, a level up does not reset it.
    perfectBowls: number;
    payCents: number;
    tipCents: number;
    events: NoodleEvent[];
}

const TAU = Math.PI * 2;

export function freshPull(): Pull {
    return { phase: 0, strands: 1, pulls: 0, lastCycle: -1, snapMs: 0, autoMs: 0 };
}

function emptyBowl(): Bowl {
    return { x: NOODLE_SHOP.bowl.restX, fill: 0, noodles: 0, pour: null, items: [] };
}

// Clamps a saved level to the range, 1 to 6.
export function noodlePlayerLevel(level: number): number {
    return Math.min(NOODLE_SHOP.topLevel, Math.max(1, Math.round(level)));
}

// Clamps a saved count of perfect bowls toward the next level, 0 to 2.
export function savedPerfectBowls(perfects: number): number {
    return Math.min(NOODLE_SHOP.perfectsToLevelUp - 1, Math.max(0, Math.round(perfects)));
}

// A new shift. `level` is the player's saved level, and `perfects` their perfect bowls so far toward the next one.
export function newNoodleShop(seed: number, day: DayKind = 'weekday', level = 1, perfects = 0): NoodleShopState {
    return {
        stage: 'pull',
        stageMs: 0,
        elapsedMs: 0,
        shiftLeftMs: NOODLE_SHOP.shiftMs,
        seed,
        day,
        level: noodlePlayerLevel(level),
        perfects: savedPerfectBowls(perfects),
        ticket: null,
        nextTicketMs: NOODLE_SHOP.firstTicketMs,
        nextTicketId: 1,
        pull: freshPull(),
        bowl: emptyBowl(),
        pour: null,
        wander: null,
        sweepDirection: 1,
        falling: [],
        serveInMs: null,
        served: 0,
        perfectBowls: 0,
        payCents: 0,
        tipCents: 0,
        events: []
    };
}

// The next customer's ticket: a meat and two different toppings. The day and the player's level set the
// odds of a New Yorker (src/data/newYorkers.ts).
export function newTicket(id: number, day: DayKind, seed: number, level = 1): [Ticket, number] {
    let next = seed;
    let meatIndex: number;
    [meatIndex, next] = randomIndex(next, MEATS.length);
    let toppings: ToppingId[];
    [toppings, next] = shuffle(TOPPINGS, next);
    let roll: number;
    [roll, next] = random(next);

    const nyVisitor = roll < newYorkerChance(day, level === NOODLE_SHOP.topLevel);
    const patienceMs = patienceFor(nyVisitor);
    const ticket: Ticket = {
        id,
        meat: MEATS[meatIndex],
        toppings: [toppings[0], toppings[1]],
        nyVisitor,
        patienceMs,
        patienceLeftMs: patienceMs,
        leaving: null,
        ageMs: 0
    };
    return [ticket, next];
}

export function patienceFor(nyVisitor: boolean): number {
    return nyVisitor ? NOODLE_SHOP.nyPatienceMs : NOODLE_SHOP.patienceMs;
}

// Hangs a regular's or a New Yorker's ticket right away, with fresh dough. The first shift picks its first customers.
export function hangTicket(state: NoodleShopState, nyVisitor: boolean): NoodleShopState {
    const [made, seed] = newTicket(state.nextTicketId, state.day, state.seed, state.level);
    const patienceMs = patienceFor(nyVisitor);
    return {
        ...state, seed, nextTicketId: state.nextTicketId + 1, nextTicketMs: 0, pull: freshPull(),
        ticket: { ...made, nyVisitor, patienceMs, patienceLeftMs: patienceMs }
    };
}

// Winds the shift's clock and the customer's patience back to full, for a first bowl with no hurry.
export function withoutHurry(state: NoodleShopState): NoodleShopState {
    const { ticket } = state;
    return { ...state, shiftLeftMs: NOODLE_SHOP.shiftMs, ticket: ticket && { ...ticket, patienceLeftMs: ticket.patienceMs } };
}

export function wantedItems(ticket: Ticket): IngredientId[] {
    return [ticket.meat, ...ticket.toppings];
}

// ---------- pull ----------

// How long one stretch-and-fold takes now. Each good pull and each level speeds it up.
export function pullPeriodMs(pulls: number, level: number): number {
    const { periodMs, periodPerPull, periodPerLevel } = NOODLE_SHOP.pull;
    return periodMs * periodPerPull ** pulls * periodPerLevel ** (level - 1);
}

// How tight the dough must be for a good pull: higher means a narrower window.
export function pullThreshold(pulls: number, level: number): number {
    const { threshold, thresholdPerPull, thresholdPerLevel, maxThreshold } = NOODLE_SHOP.pull;
    return Math.min(maxThreshold, threshold + thresholdPerPull * pulls + thresholdPerLevel * (level - 1));
}

// How far apart the hands are: 0 together, 1 widest. stretch = (1 - cos(phase)) / 2.
export function stretchOf(phase: number): number {
    return (1 - Math.cos(phase)) / 2;
}

export function cycleOf(phase: number): number {
    return Math.floor(phase / TAU);
}

// True while a tap now would be a good pull. The scene shows TAP over the dough then.
export function isTight(state: NoodleShopState): boolean {
    const pull = state.pull;
    return state.stage === 'pull' && pull.snapMs <= 0 && pull.strands < NOODLE_SHOP.pull.silkyStrands
        && cycleOf(pull.phase) !== pull.lastCycle && stretchOf(pull.phase) >= pullThreshold(pull.pulls, state.level);
}

export function gradeName(strands: number): string {
    return NOODLE_SHOP.grades.find((grade) => strands >= grade.strands)?.name ?? '';
}

// A tap during the pull. Tight: the strands double. Off the beat: the dough snaps back to 1.
// A second tap in the same stretch does nothing.
export function tapPull(state: NoodleShopState): NoodleShopState {
    const pull = state.pull;
    if (state.stage !== 'pull' || pull.snapMs > 0 || pull.strands >= NOODLE_SHOP.pull.silkyStrands) {
        return state;
    }
    const cycle = cycleOf(pull.phase);
    if (cycle === pull.lastCycle) {
        return state;
    }

    const events: NoodleEvent[] = [];
    let next: Pull;
    if (stretchOf(pull.phase) >= pullThreshold(pull.pulls, state.level)) {
        const strands = pull.strands * 2;
        const silky = strands >= NOODLE_SHOP.pull.silkyStrands;
        next = { ...pull, strands, pulls: pull.pulls + 1, lastCycle: cycle, autoMs: silky ? NOODLE_SHOP.pull.autoPourMs : 0 };
        events.push({ kind: 'goodPull', strands });
        if (silky) {
            events.push({ kind: 'silky' });
        }
    } else {
        next = { ...pull, strands: 1, pulls: 0, snapMs: NOODLE_SHOP.pull.snapMs };
        events.push({ kind: 'snap' });
    }
    return { ...state, pull: next, events };
}

// ---------- toppings ----------

export function slotLeft(index: number): number {
    return NOODLE_SHOP.toppings.slotX + index * NOODLE_SHOP.toppings.slotStep;
}

// Which slot of the row is at (x, y), or -1.
export function slotAt(x: number, y: number): number {
    const { slotY, slotWidth, slotHeight } = NOODLE_SHOP.toppings;
    if (y < slotY || y > slotY + slotHeight) {
        return -1;
    }
    return INGREDIENTS.findIndex((_item, index) => x >= slotLeft(index) && x <= slotLeft(index) + slotWidth);
}

// Drops ingredient `index` (0-7, the row's order) straight down from its slot. At most three items can be in
// the bowl or in the air at once, and each ingredient only once.
export function dropIngredient(state: NoodleShopState, index: number): NoodleShopState {
    const item = INGREDIENTS[index];
    if (state.stage !== 'top' || !item || state.serveInMs !== null) {
        return state;
    }
    if (state.bowl.items.includes(item) || state.falling.some((falling) => falling.item === item)) {
        return { ...state, events: [{ kind: 'alreadyIn', item }] };
    }
    if (state.bowl.items.length + state.falling.length >= 3) {
        return state;
    }

    const { slotWidth, slotY, iconSize } = NOODLE_SHOP.toppings;
    const falling: Falling = { item, x: slotLeft(index) + (slotWidth - iconSize) / 2, y: slotY + 3, speed: 0, missed: false };
    return { ...state, falling: [...state.falling, falling], events: [] };
}

// ---------- serving ----------

// A served bowl. All three right: base pay plus a tip (more for a clean pour, half for a messy one, double
// for a New Yorker). Three in with any wrong: base pay, no tip. Out of time: base pay if two of the three
// are in, nothing if fewer.
export function scoreBowl(ticket: Ticket, bowl: Bowl, timeUp: boolean): ServeResult {
    const right = wantedItems(ticket).filter((item) => bowl.items.includes(item)).length;
    const quality = bowl.pour ?? 'messy';

    if (right === 3) {
        let tip = NOODLE_SHOP.perfectTipCents + (quality === 'clean' ? NOODLE_SHOP.cleanPourTipCents : 0);
        if (quality === 'messy') {
            tip *= NOODLE_SHOP.messyTipFactor;
        }
        if (ticket.nyVisitor) {
            tip *= NOODLE_SHOP.nyTipFactor;
        }
        return { right, timeUp, payCents: NOODLE_SHOP.baseCents, tipCents: Math.round(tip) };
    }
    const paid = !timeUp || right === 2;
    return { right, timeUp, payCents: paid ? NOODLE_SHOP.baseCents : 0, tipCents: 0 };
}

function serve(state: NoodleShopState, timeUp: boolean): NoodleShopState {
    const ticket = state.ticket;
    if (!ticket || ticket.leaving) {
        return state;
    }

    const result = scoreBowl(ticket, state.bowl, timeUp);
    const events: NoodleEvent[] = [...state.events, { kind: 'served', result }];
    let { level, perfects, perfectBowls } = state;
    if (result.right === 3 && state.bowl.pour !== 'messy') {
        perfects++;
        perfectBowls++;
        if (perfects >= NOODLE_SHOP.perfectsToLevelUp && level < NOODLE_SHOP.topLevel) {
            level++;
            perfects = 0;
            events.push({ kind: 'levelUp', level });
        }
    }

    return {
        ...backToPull(state),
        ticket: { ...ticket, leaving: { kind: 'served', ms: 0 } },
        level,
        perfects,
        perfectBowls,
        served: state.served + 1,
        payCents: state.payCents + result.payCents + result.tipCents,
        tipCents: state.tipCents + result.tipCents,
        events
    };
}

function backToPull(state: NoodleShopState): NoodleShopState {
    return {
        ...state,
        stage: 'pull',
        stageMs: 0,
        pull: freshPull(),
        bowl: emptyBowl(),
        pour: null,
        wander: null,
        falling: [],
        serveInMs: null
    };
}

// ---------- update ----------

// Moves the shift on by `deltaMs`. `holding` is true while the player holds the pour button down.
export function updateNoodleShop(state: NoodleShopState, deltaMs: number, holding: boolean): NoodleShopState {
    if (state.stage === 'done') {
        return state.events.length ? { ...state, events: [] } : state;
    }

    let next: NoodleShopState = {
        ...state,
        events: [],
        elapsedMs: state.elapsedMs + deltaMs,
        stageMs: state.stageMs + deltaMs,
        shiftLeftMs: Math.max(0, state.shiftLeftMs - deltaMs)
    };
    if (next.shiftLeftMs <= 0) {
        return { ...next, stage: 'done', stageMs: 0 };
    }

    switch (next.stage) {
        case 'pull':
            next = updatePull(next, deltaMs);
            break;
        case 'drop':
            next = updateDrop(next);
            break;
        case 'pour':
            next = updatePour(next, deltaMs, holding);
            break;
        case 'top':
            next = updateToppings(next, deltaMs);
            break;
    }
    return updateTicket(next, deltaMs);
}

function updatePull(state: NoodleShopState, deltaMs: number): NoodleShopState {
    const pull = { ...state.pull };
    if (pull.autoMs > 0) {
        pull.autoMs -= deltaMs;
        if (pull.autoMs <= 0) {
            return startDrop({ ...state, pull: { ...pull, autoMs: 0 } });
        }
        return { ...state, pull };
    }
    if (pull.snapMs > 0) {
        pull.snapMs -= deltaMs;
        if (pull.snapMs <= 0) {
            Object.assign(pull, { snapMs: 0, phase: 0, lastCycle: -1 });
        }
        return { ...state, pull };
    }
    pull.phase += (TAU / pullPeriodMs(pull.pulls, state.level)) * deltaMs;
    return { ...state, pull };
}

function startDrop(state: NoodleShopState): NoodleShopState {
    return {
        ...state,
        stage: 'drop',
        stageMs: 0,
        bowl: { ...emptyBowl(), x: NOODLE_SHOP.bowl.enterX, noodles: state.pull.strands }
    };
}

function updateDrop(state: NoodleShopState): NoodleShopState {
    const { enterX, restX, enterMs, dropMs } = NOODLE_SHOP.bowl;
    const k = Math.min(1, state.stageMs / enterMs);
    const x = enterX + (restX - enterX) * (1 - (1 - k) ** 3);
    const next = { ...state, bowl: { ...state.bowl, x } };
    return state.stageMs >= dropMs ? startPour(next) : next;
}

function bowlSpeed(state: NoodleShopState, step: 'pour' | 'toppings'): number {
    const base = step === 'pour' ? NOODLE_SHOP.pour.wanderSpeed : NOODLE_SHOP.toppings.sweepSpeed;
    const ny = state.ticket?.nyVisitor ? NOODLE_SHOP.nyBowlSpeed[step] : 1;
    return base * ny * (1 + NOODLE_SHOP.bowlSpeedPerLevel[step] * (state.level - 1));
}

function pickWanderTarget(state: NoodleShopState): [{ targetX: number; retargetMs: number }, number] {
    const { laneMinX, laneMaxX, retargetMinMs, retargetMaxMs } = NOODLE_SHOP.pour;
    const [a, afterA] = random(state.seed);
    const [b, afterB] = random(afterA);
    const jumpiness = 1 + NOODLE_SHOP.retargetPerLevel * (state.level - 1);
    return [{
        targetX: laneMinX + a * (laneMaxX - laneMinX),
        retargetMs: (retargetMinMs + b * (retargetMaxMs - retargetMinMs)) / jumpiness
    }, afterB];
}

function startPour(state: NoodleShopState): NoodleShopState {
    const [wander, seed] = pickWanderTarget(state);
    const { jugMinX, jugMaxX } = NOODLE_SHOP.pour;
    return {
        ...state,
        stage: 'pour',
        stageMs: 0,
        seed,
        bowl: { ...state.bowl, x: NOODLE_SHOP.bowl.restX },
        wander,
        pour: { jugX: (jugMinX + jugMaxX) / 2, jugSpeed: 0, onMs: 0, offMs: 0, onTarget: true },
        events: [...state.events, { kind: 'pourStart' }]
    };
}

// The stream lands in the bowl when the jug's spout is inside the rim, less an inset.
export function streamInBowl(jugX: number, bowlX: number, level: number): boolean {
    const inset = level === 1 ? NOODLE_SHOP.pour.rimInsetLevel1 : NOODLE_SHOP.pour.rimInset;
    return Math.abs(jugX - bowlX) < NOODLE_SHOP.bowl.rimHalfWidth - inset;
}

export function pourQuality(onMs: number, offMs: number): PourQuality {
    const share = onMs + offMs > 0 ? onMs / (onMs + offMs) : 1;
    if (share >= NOODLE_SHOP.pour.clean) {
        return 'clean';
    }
    return share >= NOODLE_SHOP.pour.messy ? 'ok' : 'messy';
}

function updatePour(state: NoodleShopState, deltaMs: number, holding: boolean): NoodleShopState {
    const P = NOODLE_SHOP.pour;
    const seconds = deltaMs / 1000;
    const pour = { ...(state.pour as Pour) };
    let { seed } = state;
    let wander = state.wander ? { ...state.wander } : null;

    // The jug: pushed right while held, drifting left otherwise, gently at first.
    const ease = Math.min(1, P.driftEaseStart + state.stageMs / P.driftEaseMs);
    pour.jugSpeed += (holding ? P.pushAccel : -P.driftAccel * ease) * seconds;
    pour.jugSpeed = Math.max(-P.maxDriftSpeed * ease, Math.min(P.maxPushSpeed, pour.jugSpeed));
    pour.jugX += pour.jugSpeed * seconds;
    if (pour.jugX < P.jugMinX) {
        pour.jugX = P.jugMinX;
        pour.jugSpeed = Math.abs(pour.jugSpeed) * P.bounce;
    }
    if (pour.jugX > P.jugMaxX) {
        pour.jugX = P.jugMaxX;
        pour.jugSpeed = -Math.abs(pour.jugSpeed) * P.bounce;
    }

    // The bowl wanders toward a spot, and picks a new one now and then.
    let bowlX = state.bowl.x;
    if (wander) {
        wander.retargetMs -= deltaMs;
        if (wander.retargetMs <= 0 || Math.abs(wander.targetX - bowlX) < 1) {
            [wander, seed] = pickWanderTarget({ ...state, seed });
        }
        const step = bowlSpeed(state, 'pour') * seconds;
        const gap = wander.targetX - bowlX;
        bowlX += Math.abs(gap) < step ? gap : Math.sign(gap) * step;
    }

    pour.onTarget = streamInBowl(pour.jugX, bowlX, state.level);
    let fill = state.bowl.fill;
    const events = [...state.events];
    if (pour.onTarget) {
        fill += deltaMs / P.fillMs;
        pour.onMs += deltaMs;
    } else {
        pour.offMs += deltaMs;
        events.push({ kind: 'spill', x: pour.jugX });
    }

    const next = { ...state, seed, wander, pour, bowl: { ...state.bowl, x: bowlX, fill: Math.min(1, fill) }, events };
    if (fill < 1) {
        return next;
    }

    const quality = pourQuality(pour.onMs, pour.offMs);
    return {
        ...next,
        stage: 'top',
        stageMs: 0,
        pour: null,
        wander: null,
        sweepDirection: bowlX < NOODLE_SHOP.bowl.restX ? 1 : -1,
        bowl: { ...next.bowl, pour: quality },
        events: [...events, { kind: 'pourDone', quality }]
    };
}

function updateToppings(state: NoodleShopState, deltaMs: number): NoodleShopState {
    const T = NOODLE_SHOP.toppings;
    const seconds = deltaMs / 1000;
    const events = [...state.events];

    // The bowl sweeps end to end at a steady speed.
    let x = state.bowl.x + state.sweepDirection * bowlSpeed(state, 'toppings') * seconds;
    let sweepDirection = state.sweepDirection;
    if (x >= T.sweepMaxX) {
        x = T.sweepMaxX;
        sweepDirection = -1;
    }
    if (x <= T.sweepMinX) {
        x = T.sweepMinX;
        sweepDirection = 1;
    }

    const items = [...state.bowl.items];
    const falling: Falling[] = [];
    const rimY = NOODLE_SHOP.bowl.rimY;
    for (const item of state.falling) {
        const speed = item.speed + T.gravity * seconds;
        const moved = { ...item, speed, y: item.y + speed * seconds };
        const middle = moved.x + T.iconSize / 2;

        if (!moved.missed && moved.y + T.iconSize - 4 >= rimY) {
            if (Math.abs(middle - x) < NOODLE_SHOP.bowl.rimHalfWidth - T.landInset) {
                items.push(moved.item);
                events.push({ kind: 'landed', item: moved.item });
                continue;
            }
            moved.missed = true;
        }
        if (moved.missed && moved.y + T.iconSize >= NOODLE_SHOP.bowl.counterY) {
            events.push({ kind: 'missed', item: moved.item, x: middle });
            continue;
        }
        falling.push(moved);
    }

    let serveInMs = state.serveInMs;
    if (serveInMs === null && items.length >= 3) {
        serveInMs = T.serveDelayMs;
    } else if (serveInMs !== null) {
        serveInMs -= deltaMs;
    }

    const next = { ...state, sweepDirection, falling, serveInMs, bowl: { ...state.bowl, x, items }, events };
    return serveInMs !== null && serveInMs <= 0 ? serve(next, false) : next;
}

function updateTicket(state: NoodleShopState, deltaMs: number): NoodleShopState {
    const ticket = state.ticket;
    if (!ticket) {
        const nextTicketMs = state.nextTicketMs - deltaMs;
        if (nextTicketMs > 0) {
            return { ...state, nextTicketMs };
        }
        const [made, seed] = newTicket(state.nextTicketId, state.day, state.seed, state.level);
        return {
            ...state,
            seed,
            ticket: made,
            nextTicketId: state.nextTicketId + 1,
            nextTicketMs: 0,
            events: [...state.events, { kind: 'newTicket' }]
        };
    }

    if (ticket.leaving) {
        const ms = ticket.leaving.ms + deltaMs;
        const length = ticket.leaving.kind === 'served' ? NOODLE_SHOP.servedLeaveMs : NOODLE_SHOP.goneLeaveMs;
        if (ms >= length) {
            return { ...state, ticket: null, nextTicketMs: NOODLE_SHOP.nextTicketMs };
        }
        return { ...state, ticket: { ...ticket, leaving: { ...ticket.leaving, ms } } };
    }

    const patienceLeftMs = ticket.patienceLeftMs - deltaMs;
    const aged = { ...ticket, ageMs: ticket.ageMs + deltaMs, patienceLeftMs: Math.max(0, patienceLeftMs) };
    if (patienceLeftMs > 0) {
        return { ...state, ticket: aged };
    }
    // Out of time. After the noodles dropped, the customer takes the bowl as it is; before, they leave.
    if (state.stage !== 'pull') {
        return serve({ ...state, ticket: aged }, true);
    }
    return {
        ...state,
        ticket: { ...aged, leaving: { kind: 'gone', ms: 0 } },
        events: [...state.events, { kind: 'left' }]
    };
}
