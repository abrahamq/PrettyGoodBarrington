// Breakfast Rush rules (GB Eats). No Phaser here: each function takes a state and returns a new one.
//
// The player runs a breakfast line: a 2-basket fryer for home fries, a griddle for eggs, bacon and sausage, and a
// 4-slot toaster. There are no cook timers on screen: food changes look as it cooks. Each item remembers when it
// started cooking (`born`, in game seconds) and its stage is worked out from the clock. Food keeps cooking while it
// is held; it stops only when it lands on a plate. A toaster slice stops when popped up and picks up where it left
// off when pushed back down.
//
// Three plates sit on the counter, not tied to any ticket. A plate holds one egg, one meat, one slice and one serving
// of home fries. Dragging a plate into the serve pass gives it to the ticket it matches best (see matchTicket) and
// pays $3 times a multiplier (New Yorkers pay double). After its stamp shows, the ticket leaves, the
// tickets to its right move left, and the next order joins on the right, so the leftmost has always waited longest. New Yorkers, and
// from level 4 everyone, walk out when their patience is up, after a 5 s warning flash in which they can still be served. The shift lasts 3 minutes and starts on the first press. Numbers are in src/data/breakfast.ts.
import { BREAKFAST } from '../data/breakfast.ts';
import { random } from './random.ts';

export type EggStage = 'raw' | 'easy' | 'medium' | 'hard';
export type OrderEgg = Exclude<EggStage, 'raw'>;
export type MeatKind = 'bacon' | 'sausage';
export type MeatStage = 'raw' | 'crispy' | 'browned' | 'burnt';
export type BreadKind = 'white' | 'wheat' | 'pumpernickel';
export type ToastLevel = 'plain' | 'toasted' | 'burnt';
export type FriesStage = 'raw' | 'golden' | 'burnt';
export type Smoke = 'none' | 'white' | 'grey' | 'black';
export type PlateResult = 'perfect' | 'small' | 'noTip' | 'noPay';

export interface Meat {
    kind: MeatKind;
    stage: MeatStage;
}

export interface Bread {
    kind: BreadKind;
    level: ToastLevel;
}

export interface Plate {
    egg: EggStage | null;
    meat: Meat | null;
    bread: Bread | null;
    fries: FriesStage | null;
}

export interface Ticket {
    number: number;
    where: string;
    newYorker: boolean;
    born: number;
    // Seconds until the ticket starts to flash, or null for a customer who waits forever.
    patienceSec: number | null;
    // When the customer ran out of patience; the ticket flashes red, the last chance to serve it, then the customer walks out.
    leaving: number | null;
    egg: OrderEgg;
    meat: Meat;
    bread: Bread;
}

// What a served ticket shows until `until`, before the next order replaces it.
export interface Stamp {
    result: PlateResult;
    cents: number;
    until: number;
}

export interface Cooking {
    born: number;
}

export interface MeatCooking {
    kind: MeatKind;
    born: number;
}

// A slice that is down keeps toasting from `born`; a slice that is up keeps the level it had when it popped, and the
// seconds it has toasted, so it picks up where it left off.
export type Slot =
    | { bread: BreadKind; down: true; born: number }
    | { bread: BreadKind; down: false; level: ToastLevel; seconds?: number };

// The item in the player's hand, and where it goes back to if the drop misses.
export type Held =
    | { cat: 'egg'; born: number; from: number }
    | { cat: 'meat'; kind: MeatKind; born: number; from: number }
    | { cat: 'fries'; born: number; from: number }
    | { cat: 'bread'; bread: BreadKind; level: ToastLevel; seconds?: number; from: number | null }
    | { cat: 'potato' }
    | { cat: 'plate'; index: number };

// Everything the player can press, tap or drop onto.
export type Target =
    | { kind: 'carton' }
    | { kind: 'baconPack' }
    | { kind: 'sausageTray' }
    | { kind: 'potatoes' }
    | { kind: 'loaf'; bread: BreadKind }
    | { kind: 'egg' | 'meat' | 'basket' | 'slot' | 'lever' | 'plate'; index: number }
    | { kind: 'pass' }
    | { kind: 'trash' };

// What happened during the last call, so the scene can play sounds and show popups.
export type BreakfastEvent =
    | { kind: 'sizzle' }
    | { kind: 'toasterDown' }
    | { kind: 'pop' }
    | { kind: 'served'; plate: number; ticket: number; result: PlateResult; cents: number }
    | { kind: 'levelUp'; level: number }
    | { kind: 'walkOut'; ticket: number }
    | { kind: 'trash' }
    | { kind: 'over' };

export interface BreakfastState {
    time: number;
    running: boolean;
    over: boolean;
    eggs: (Cooking | null)[];
    meats: (MeatCooking | null)[];
    baskets: (Cooking | null)[];
    slots: (Slot | null)[];
    plates: Plate[];
    // Left to right, the longest wait first.
    tickets: Ticket[];
    stamps: (Stamp | null)[];
    held: Held | null;
    // The plate with the gold frame; tapping the trash can with nothing held empties it.
    active: number;
    served: number;
    unpaid: number;
    payCents: number;
    nextNumber: number;
    // The player's level (1-5), and the tipped plates in a row so far toward the next one. Both carry over between
    // shifts. A plate without a tip or a walk-out ends the row; a level is never lost.
    level: number;
    tipsInARow: number;
    // Friday to Sunday: more New Yorkers.
    busyDay: boolean;
    // False in the practice order: a ticket that leaves makes no new one.
    refill: boolean;
    seed: number;
    events: BreakfastEvent[];
}

const ORDER_MEATS: Meat[] = [{ kind: 'bacon', stage: 'crispy' }, { kind: 'sausage', stage: 'browned' }];
const ORDER_LEVELS: ToastLevel[] = ['plain', 'toasted'];

export const EMPTY_PLATE: Plate = { egg: null, meat: null, bread: null, fries: null };

export interface ShiftOptions {
    level?: number;
    tipsInARow?: number;
    busyDay?: boolean;
}

// A new shift, with the level's tickets on the rail.
export function newBreakfast(seed: number, { level = 1, tipsInARow = 0, busyDay = false }: ShiftOptions = {}): BreakfastState {
    return fillRail({
        time: 0,
        running: false,
        over: false,
        eggs: new Array(6).fill(null),
        meats: new Array(4).fill(null),
        baskets: new Array(2).fill(null),
        slots: new Array(4).fill(null),
        plates: [EMPTY_PLATE, EMPTY_PLATE, EMPTY_PLATE],
        tickets: [],
        stamps: [],
        held: null,
        active: 0,
        served: 0,
        unpaid: 0,
        payCents: 0,
        nextNumber: BREAKFAST.firstTicketNumber,
        level: breakfastLevel(level),
        tipsInARow: savedTipsInARow(tipsInARow),
        busyDay,
        refill: true,
        seed,
        events: []
    });
}

// A saved level, kept within 1 to the top level.
export function breakfastLevel(value: number): number {
    return Math.max(1, Math.min(BREAKFAST.levels.length, Math.floor(value) || 1));
}

export function savedTipsInARow(value: number): number {
    return Math.max(0, Math.min(BREAKFAST.tipsToLevelUp - 1, Math.floor(value) || 0));
}

function rules(level: number): typeof BREAKFAST.levels[number] {
    return BREAKFAST.levels[level - 1];
}

// Friday to Sunday are busy days: more New Yorkers. `weekday` is the clock's short name ('MON', 'SAT', ...).
export function isBusyDay(weekday: string): boolean {
    return ['FRI', 'SAT', 'SUN'].includes(weekday);
}

export function newYorkerChance(level: number, busyDay: boolean): number {
    const { quiet, busy } = rules(level).newYorkers;
    return busyDay ? busy : quiet;
}

// Stages, from seconds of cooking

export function eggStage(seconds: number): EggStage {
    const { easy, medium, hard } = BREAKFAST.egg;
    return seconds < easy ? 'raw' : seconds < medium ? 'easy' : seconds < hard ? 'medium' : 'hard';
}

export function meatStage(kind: MeatKind, seconds: number): MeatStage {
    if (kind === 'bacon') {
        return seconds < BREAKFAST.bacon.crispy ? 'raw' : seconds < BREAKFAST.bacon.burnt ? 'crispy' : 'burnt';
    }
    return seconds < BREAKFAST.sausage.browned ? 'raw' : seconds < BREAKFAST.sausage.burnt ? 'browned' : 'burnt';
}

export function toastLevel(seconds: number): ToastLevel {
    return seconds < BREAKFAST.toast.toasted ? 'plain' : seconds < BREAKFAST.toast.burnt ? 'toasted' : 'burnt';
}

export function friesStage(seconds: number): FriesStage {
    return seconds < BREAKFAST.fries.golden ? 'raw' : seconds < BREAKFAST.fries.burnt ? 'golden' : 'burnt';
}

export function smokeFor(seconds: number): Smoke {
    const { white, grey, black } = BREAKFAST.smoke;
    return seconds < white ? 'none' : seconds < grey ? 'white' : seconds < black ? 'grey' : 'black';
}

// Which oil-fleck frame to show on meat or fries cooked `seconds`, or -1 before they are ready. The speed rises
// steadily from slowFps when ready to fastFps when burnt, then stays there. The frame is the total of that speed
// over time, so it needs no state and never jumps backward.
export function sizzleFrame(kind: MeatKind | 'fries', seconds: number): number {
    const [ready, burnt] = kind === 'bacon'
        ? [BREAKFAST.bacon.crispy, BREAKFAST.bacon.burnt]
        : kind === 'sausage'
            ? [BREAKFAST.sausage.browned, BREAKFAST.sausage.burnt]
            : [BREAKFAST.fries.golden, BREAKFAST.fries.burnt];
    if (seconds < ready) {
        return -1;
    }
    const { slowFps, fastFps, frames } = BREAKFAST.sizzle;
    const span = burnt - ready;
    const t = Math.min(seconds - ready, span);
    const phase = slowFps * t + ((fastFps - slowFps) * t * t) / (2 * span) + fastFps * Math.max(0, seconds - burnt);
    return Math.floor(phase) % frames;
}

// How long a slice has toasted so far.
function toastSeconds({ level, seconds }: { level: ToastLevel; seconds?: number }): number {
    return seconds ?? (level === 'plain' ? 0 : level === 'toasted' ? BREAKFAST.toast.toasted : BREAKFAST.toast.burnt);
}

// The toast level a slot shows right now.
export function slotLevel(state: BreakfastState, slot: Slot): ToastLevel {
    return slot.down ? toastLevel(state.time - slot.born) : slot.level;
}

// Tickets

// Black marks left on a ticket's patience tape, from 10 down to 0. A customer who waits forever has no tape.
export function taxiMarks(ticket: Ticket, time: number): number {
    if (ticket.patienceSec === null) {
        return 0;
    }
    const left = Math.ceil(BREAKFAST.taxiMarks * (1 - (time - ticket.born) / ticket.patienceSec));
    return Math.max(0, Math.min(BREAKFAST.taxiMarks, left));
}

// True while a leaving customer's ticket border is lit red (it switches every 0.25 s).
export function flashOn(ticket: Ticket, time: number): boolean {
    return ticket.leaving !== null && Math.floor((time - ticket.leaving) / BREAKFAST.flashStepSec) % 2 === 0;
}

export function timeLeft(state: BreakfastState): number {
    return Math.max(0, BREAKFAST.roundSec - state.time);
}

// Scoring

// Each of the four items is wrong (missing or the wrong kind), burnt, poorly cooked, or right. Eggs never burn.
// Two or more wrong: no pay. One wrong or anything burnt: no tip. Anything poor: a small tip. Otherwise perfect.
export function scorePlate(plate: Plate, ticket: Ticket): PlateResult {
    let wrong = 0;
    let burnt = 0;
    let poor = 0;

    if (!plate.egg) {
        wrong++;
    } else if (plate.egg !== ticket.egg) {
        poor++;
    }

    if (!plate.meat || plate.meat.kind !== ticket.meat.kind) {
        wrong++;
    } else if (plate.meat.stage === 'burnt') {
        burnt++;
    } else if (plate.meat.stage !== ticket.meat.stage) {
        poor++;
    }

    if (!plate.bread || plate.bread.kind !== ticket.bread.kind) {
        wrong++;
    } else if (plate.bread.level === 'burnt') {
        burnt++;
    } else if (plate.bread.level !== ticket.bread.level) {
        poor++;
    }

    if (!plate.fries) {
        wrong++;
    } else if (plate.fries === 'burnt') {
        burnt++;
    } else if (plate.fries !== 'golden') {
        poor++;
    }

    if (wrong >= 2) {
        return 'noPay';
    }
    if (wrong > 0 || burnt > 0) {
        return 'noTip';
    }
    return poor > 0 ? 'small' : 'perfect';
}

export function payFor(result: PlateResult, newYorker: boolean): number {
    const customer = newYorker ? BREAKFAST.newYorkerPayMultiplier : 1;
    return Math.round(BREAKFAST.platePayCents * BREAKFAST.payMultiplier[result] * customer);
}

export function plateIsEmpty(plate: Plate): boolean {
    return !plate.egg && !plate.meat && !plate.bread && !plate.fries;
}

// A ticket that shows a stamp can't take a plate. One that is flashing red still can.
export function ticketIsOpen(state: BreakfastState, index: number): boolean {
    return state.stamps[index] === null;
}

const RESULT_RANK: Record<PlateResult, number> = { perfect: 3, small: 2, noTip: 1, noPay: 0 };

// The open ticket a plate goes to: the best result first, then a New Yorker (double pay, and on a clock), then the
// order that has waited longest. A plate that fits nothing still goes somewhere, as no pay, to the order that has
// waited longest (never a New Yorker ahead of it, which would waste them). Null when no ticket is open.
export function matchTicket(state: BreakfastState, plate: Plate): { ticket: number; result: PlateResult } | null {
    let best: { ticket: number; result: PlateResult } | null = null;

    state.tickets.forEach((ticket, index) => {
        if (!ticketIsOpen(state, index)) {
            return;
        }
        const result = scorePlate(plate, ticket);
        if (!best) {
            best = { ticket: index, result };
            return;
        }
        const other = state.tickets[best.ticket];
        const better = RESULT_RANK[result] - RESULT_RANK[best.result]
            || (result === 'noPay' ? 0 : Number(ticket.newYorker) - Number(other.newYorker))
            || other.born - ticket.born
            || other.number - ticket.number;
        if (better > 0) {
            best = { ticket: index, result };
        }
    });

    return best;
}

export function canServe(state: BreakfastState, plateIndex: number): boolean {
    return !plateIsEmpty(state.plates[plateIndex]) && matchTicket(state, state.plates[plateIndex]) !== null;
}

// The clock

export function start(state: BreakfastState): BreakfastState {
    return state.running || state.over ? state : { ...state, running: true };
}

export function update(state: BreakfastState, deltaMs: number): BreakfastState {
    if (!state.running || state.over) {
        return state.events.length ? { ...state, events: [] } : state;
    }

    // Kept to whole milliseconds, so frames of 100 ms add up exactly.
    const time = Math.min(BREAKFAST.roundSec, Math.round(state.time * 1000 + deltaMs) / 1000);
    let next: BreakfastState = { ...state, time, events: [] };

    // Each ticket there was at the start of the frame, once. When one leaves, the next slides into its index.
    for (let index = 0, left = next.tickets.length; left > 0; left--) {
        const ticket = next.tickets[index];
        const stamp = next.stamps[index];

        if (stamp && time >= stamp.until) {
            next = nextTicket(next, index);
        } else if (!stamp && ticket.leaving !== null && time - ticket.leaving >= BREAKFAST.walkOutFlashSec) {
            next = nextTicket({ ...next, unpaid: next.unpaid + 1, tipsInARow: 0, events: [...next.events, { kind: 'walkOut', ticket: index }] }, index);
        } else {
            if (!stamp && ticket.patienceSec !== null && ticket.leaving === null && time - ticket.born >= ticket.patienceSec) {
                next = { ...next, tickets: setAt(next.tickets, index, { ...ticket, leaving: time }) };
            }
            index++;
        }
    }

    if (time >= BREAKFAST.roundSec) {
        next = { ...next, over: true, held: null, events: [...next.events, { kind: 'over' }] };
    }

    return next;
}

// Pressing on something: sources make food, cooking food and plates are picked up.
export function pickUp(state: BreakfastState, target: Target): BreakfastState {
    if (state.over || state.held) {
        return state;
    }
    const next = { ...state, events: [] as BreakfastEvent[] };

    switch (target.kind) {
        case 'carton': {
            const spot = next.eggs.indexOf(null);
            return spot < 0 ? next : { ...next, eggs: setAt(next.eggs, spot, { born: next.time }), events: [{ kind: 'sizzle' }] };
        }
        case 'baconPack':
        case 'sausageTray': {
            const row = next.meats.indexOf(null);
            const kind: MeatKind = target.kind === 'baconPack' ? 'bacon' : 'sausage';
            return row < 0 ? next : { ...next, meats: setAt(next.meats, row, { kind, born: next.time }), events: [{ kind: 'sizzle' }] };
        }
        case 'potatoes':
            return { ...next, held: { cat: 'potato' } };
        case 'loaf':
            return { ...next, held: { cat: 'bread', bread: target.bread, level: 'plain', from: null } };
        case 'egg': {
            const egg = next.eggs[target.index];
            return egg ? { ...next, eggs: setAt(next.eggs, target.index, null), held: { cat: 'egg', born: egg.born, from: target.index } } : next;
        }
        case 'meat': {
            const meat = next.meats[target.index];
            return meat
                ? { ...next, meats: setAt(next.meats, target.index, null), held: { cat: 'meat', kind: meat.kind, born: meat.born, from: target.index } }
                : next;
        }
        case 'basket': {
            const basket = next.baskets[target.index];
            return basket ? { ...next, baskets: setAt(next.baskets, target.index, null), held: { cat: 'fries', born: basket.born, from: target.index } } : next;
        }
        case 'slot': {
            const slot = next.slots[target.index];
            return slot && !slot.down
                ? { ...next, slots: setAt(next.slots, target.index, null), held: { cat: 'bread', bread: slot.bread, level: slot.level, seconds: slot.seconds, from: target.index } }
                : next;
        }
        case 'plate':
            return plateIsEmpty(next.plates[target.index])
                ? { ...next, active: target.index }
                : { ...next, active: target.index, held: { cat: 'plate', index: target.index } };
        default:
            return next;
    }
}

// A tap with nothing held: a toaster lever pops its slice up or pushes it down; the trash can empties the active plate.
export function tap(state: BreakfastState, target: Target): BreakfastState {
    if (state.over || state.held) {
        return state;
    }

    if (target.kind === 'lever') {
        const slot = state.slots[target.index];
        if (!slot) {
            return state;
        }
        const flipped: Slot = slot.down
            ? { bread: slot.bread, down: false, level: toastLevel(state.time - slot.born), seconds: state.time - slot.born }
            : { bread: slot.bread, down: true, born: state.time - toastSeconds(slot) };
        return { ...state, slots: setAt(state.slots, target.index, flipped), events: [{ kind: flipped.down ? 'toasterDown' : 'pop' }] };
    }
    if (target.kind === 'trash' && !plateIsEmpty(state.plates[state.active])) {
        return { ...state, plates: setAt(state.plates, state.active, EMPTY_PLATE), events: [{ kind: 'trash' }] };
    }
    return { ...state, events: [] };
}

// Can the held item go onto this target?
export function canDrop(state: BreakfastState, target: Target): boolean {
    const held = state.held;
    if (!held || state.over) {
        return false;
    }
    if (target.kind === 'trash') {
        return true;
    }

    switch (held.cat) {
        case 'potato':
            return target.kind === 'basket' && state.baskets[target.index] === null;
        case 'plate':
            return (target.kind === 'pass' && canServe(state, held.index)) || (target.kind === 'plate' && target.index === held.index);
        case 'bread':
            return (target.kind === 'slot' && state.slots[target.index] === null) || (target.kind === 'plate' && state.plates[target.index].bread === null);
        case 'egg':
            return target.kind === 'plate' && state.plates[target.index].egg === null;
        case 'meat':
            return target.kind === 'plate' && state.plates[target.index].meat === null;
        case 'fries':
            return target.kind === 'plate' && state.plates[target.index].fries === null;
    }
}

// The places the held item can go, for the gold outlines.
export function dropTargets(state: BreakfastState): Target[] {
    const all: Target[] = [
        ...[0, 1, 2, 3].map((index): Target => ({ kind: 'slot', index })),
        ...[0, 1].map((index): Target => ({ kind: 'basket', index })),
        ...[0, 1, 2].map((index): Target => ({ kind: 'plate', index })),
        { kind: 'pass' },
        { kind: 'trash' }
    ];
    return all.filter((target) => canDrop(state, target));
}

// Letting go of the held item over `target` (or over nothing). A drop that can't happen puts the item back.
export function drop(state: BreakfastState, target: Target | null): BreakfastState {
    const held = state.held;
    if (!held || state.over) {
        return state;
    }
    if (!target || !canDrop(state, target)) {
        return putBack(state);
    }

    const next: BreakfastState = { ...state, held: null, events: [] };

    if (target.kind === 'trash') {
        return held.cat === 'plate'
            ? { ...next, plates: setAt(next.plates, held.index, EMPTY_PLATE), events: [{ kind: 'trash' }] }
            : { ...next, events: [{ kind: 'trash' }] };
    }
    if (target.kind === 'pass' && held.cat === 'plate') {
        return serve(next, held.index);
    }
    if (target.kind === 'basket') {
        return { ...next, baskets: setAt(next.baskets, target.index, { born: next.time }), events: [{ kind: 'sizzle' }] };
    }
    if (target.kind === 'slot' && held.cat === 'bread') {
        const slot: Slot = { bread: held.bread, down: true, born: next.time - toastSeconds(held) };
        return { ...next, slots: setAt(next.slots, target.index, slot), events: [{ kind: 'toasterDown' }] };
    }
    if (target.kind === 'plate') {
        return { ...next, active: target.index, plates: setAt(next.plates, target.index, addToPlate(next, next.plates[target.index], held)) };
    }
    return next;
}

// An item dropped where it can't go returns to where it came from, still cooking. A potato or a slice
// straight off a loaf has nowhere to go back to, so it is simply dropped.
export function putBack(state: BreakfastState): BreakfastState {
    const held = state.held;
    if (!held) {
        return state;
    }
    const next: BreakfastState = { ...state, held: null, events: [] };

    switch (held.cat) {
        case 'egg':
            return next.eggs[held.from] ? next : { ...next, eggs: setAt(next.eggs, held.from, { born: held.born }) };
        case 'meat':
            return next.meats[held.from] ? next : { ...next, meats: setAt(next.meats, held.from, { kind: held.kind, born: held.born }) };
        case 'fries':
            return next.baskets[held.from] ? next : { ...next, baskets: setAt(next.baskets, held.from, { born: held.born }) };
        case 'bread':
            return held.from === null || next.slots[held.from]
                ? next
                : { ...next, slots: setAt(next.slots, held.from, { bread: held.bread, down: false, level: held.level, seconds: held.seconds }) };
        default:
            return next;
    }
}

// What the shift paid, in cents.
export function shiftPay(state: BreakfastState): number {
    return state.payCents;
}

// What a held food item would be if it landed on a plate right now.
export function heldAsPlateItem(state: BreakfastState, held: Held): Partial<Plate> {
    switch (held.cat) {
        case 'egg':
            return { egg: eggStage(state.time - held.born) };
        case 'meat':
            return { meat: { kind: held.kind, stage: meatStage(held.kind, state.time - held.born) } };
        case 'fries':
            return { fries: friesStage(state.time - held.born) };
        case 'bread':
            return { bread: { kind: held.bread, level: held.level } };
        default:
            return {};
    }
}

function addToPlate(state: BreakfastState, plate: Plate, held: Held): Plate {
    return { ...plate, ...heldAsPlateItem(state, held) };
}

function serve(state: BreakfastState, plateIndex: number): BreakfastState {
    const match = matchTicket(state, state.plates[plateIndex]);
    if (!match) {
        return state;
    }
    const index = match.ticket;
    const ticket = state.tickets[index];
    const result = match.result;
    const cents = payFor(result, ticket.newYorker);
    const paid = result !== 'noPay';

    return countTip({
        ...state,
        plates: setAt(state.plates, plateIndex, EMPTY_PLATE),
        // Served in time: the red flash stops.
        tickets: setAt(state.tickets, index, { ...ticket, leaving: null }),
        stamps: setAt(state.stamps, index, { result, cents, until: state.time + BREAKFAST.stampSec }),
        served: state.served + (paid ? 1 : 0),
        unpaid: state.unpaid + (paid ? 0 : 1),
        payCents: state.payCents + cents,
        active: plateIndex,
        events: [{ kind: 'served', plate: plateIndex, ticket: index, result, cents }]
    }, result === 'perfect' || result === 'small');
}

// Counts a served plate toward the next level. A new level's extra ticket comes at once. The practice order
// (no refill) doesn't count.
function countTip(state: BreakfastState, tipped: boolean): BreakfastState {
    if (!state.refill || state.level === BREAKFAST.levels.length) {
        return state;
    }
    const tipsInARow = tipped ? state.tipsInARow + 1 : 0;
    if (tipsInARow < BREAKFAST.tipsToLevelUp) {
        return { ...state, tipsInARow };
    }
    const level = state.level + 1;
    return fillRail({ ...state, level, tipsInARow: 0, events: [...state.events, { kind: 'levelUp', level }] });
}

// Takes the ticket at `index` off the rail and hangs a new order at the right end.
function nextTicket(before: BreakfastState, index: number): BreakfastState {
    const state = {
        ...before,
        tickets: before.tickets.filter((_ticket, i) => i !== index),
        stamps: before.stamps.filter((_stamp, i) => i !== index)
    };
    return state.refill ? fillRail(state) : state;
}

function fillRail(state: BreakfastState): BreakfastState {
    let next = state;
    while (next.tickets.length < rules(next.level).tickets) {
        next = addOrder(next);
    }
    return next;
}

// A random order the level allows, at the right end of the rail.
function addOrder(state: BreakfastState): BreakfastState {
    const { eggs, breads, patience } = rules(state.level);
    const [newYorkerRoll, seed1] = random(state.seed);
    const [whereRoll, seed2] = random(seed1);
    const [eggRoll, seed3] = random(seed2);
    const [meatRoll, seed4] = random(seed3);
    const [breadRoll, seed5] = random(seed4);
    const [levelRoll, seed6] = random(seed5);
    const newYorker = newYorkerRoll < newYorkerChance(state.level, state.busyDay);

    const ticket: Ticket = {
        number: state.nextNumber,
        where: newYorker ? 'TO GO' : pick(BREAKFAST.tables, whereRoll),
        newYorker,
        born: state.time,
        patienceSec: newYorker ? patience.newYorker : patience.regular,
        leaving: null,
        egg: pick<OrderEgg>(eggs, eggRoll),
        meat: pick(ORDER_MEATS, meatRoll),
        bread: { kind: pick<BreadKind>(breads, breadRoll), level: pick(ORDER_LEVELS, levelRoll) }
    };

    return { ...state, tickets: [...state.tickets, ticket], stamps: [...state.stamps, null], nextNumber: state.nextNumber + 1, seed: seed6 };
}

function pick<T>(items: readonly T[], roll: number): T {
    return items[Math.floor(roll * items.length)];
}

function setAt<T>(items: T[], index: number, value: T): T[] {
    return items.map((item, i) => (i === index ? value : item));
}
