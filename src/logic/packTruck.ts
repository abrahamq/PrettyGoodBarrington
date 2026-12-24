// Pack the Truck rules (the junk guy's side game). No Phaser here: each function takes a state and returns a new one, so
// the rules can be tested. Junk waits on the sidewalk, a few pieces at a time. The player turns pieces and lowers them
// into the truck, where they drop straight down. When the truck leaves, every piece that sticks out above the rail
// falls off. The round is won when nothing is left behind.
// Rows in the bed count down from the rail: row 0 is just under it, and rows above it are negative.
import { JUNK, JUNK_KINDS, PACK, PACK_LEVELS, type JunkKind, type PackLevel } from '../data/packTruck.ts';
import { random, shuffle } from './random.ts';

export type Square = readonly [row: number, col: number];

// Every piece in its four turns, worked out once.
const SHAPES = Object.fromEntries(JUNK_KINDS.map((kind) => {
    const turns: (readonly Square[])[] = [JUNK[kind]];
    while (turns.length < 4) {
        turns.push(turned(turns[turns.length - 1]));
    }
    return [kind, turns];
})) as Record<JunkKind, (readonly Square[])[]>;

function turned(squares: readonly Square[]): Square[] {
    const bottom = Math.max(...squares.map(([row]) => row));

    return squares.map(([row, col]): Square => [col, bottom - row]);
}

export type Place =
    | { at: 'house' }
    | { at: 'sidewalk'; slot: number }
    | { at: 'truck'; row: number; col: number }
    | { at: 'hand' };

export interface Piece {
    kind: JunkKind;
    // Quarter turns clockwise, 0 to 3.
    turn: number;
    place: Place;
    // One place where it fits in a full load. Only the tests look at it.
    answer: { turn: number; col: number };
}

export interface PackTruckState {
    status: 'packing' | 'won' | 'lost';
    level: number;
    elapsedMs: number;
    pieces: Piece[];
}

// The level for a visit, from a save that may be old or broken.
export function packPlayerLevel(level: number): number {
    return Number.isFinite(level) ? Math.min(PACK_LEVELS.length, Math.max(1, Math.floor(level))) : 1;
}

export function levelAfterPacking(level: number, won: boolean): number {
    return packPlayerLevel(won ? level + 1 : level);
}

export function packLevel(state: PackTruckState): PackLevel {
    return PACK_LEVELS[state.level - 1];
}

// The squares of a piece after its turns, from its new top left.
export function squaresOf(kind: JunkKind, turn: number): readonly Square[] {
    return SHAPES[kind][turn % 4];
}

export function sizeOf(kind: JunkKind, turn: number): { cols: number; rows: number } {
    const squares = squaresOf(kind, turn);

    return { cols: 1 + Math.max(...squares.map(([, col]) => col)), rows: 1 + Math.max(...squares.map(([row]) => row)) };
}

export function newPackTruck(level: number, seed: number): PackTruckState {
    const played = packPlayerLevel(level);
    let next = seed;
    const pieces = makeLoad(PACK_LEVELS[played - 1], seed).map((piece): Piece => {
        let roll: number;
        [roll, next] = random(next);
        return { ...piece, turn: Math.floor(roll * 4) };
    });

    return fillSidewalk({ status: 'packing', level: played, elapsedMs: 0, pieces });
}

export function timeLeftMs(state: PackTruckState): number {
    return Math.max(0, packLevel(state).timeMs - state.elapsedMs);
}

export function isAllAboard(state: PackTruckState): boolean {
    return state.pieces.every((piece) => piece.place.at === 'truck');
}

export function sticksOut(piece: Piece): boolean {
    return squaresInTruck(piece).some(([row]) => row < 0);
}

// The clock stops while everything is in the truck under the rail, so the player can look it over before leaving.
export function updatePackTruck(state: PackTruckState, deltaMs: number): PackTruckState {
    if (state.status !== 'packing' || (isAllAboard(state) && !state.pieces.some(sticksOut))) {
        return state;
    }

    const next = { ...state, elapsedMs: Math.min(packLevel(state).timeMs, state.elapsedMs + deltaMs) };
    return timeLeftMs(next) <= 0 ? driveOff(next) : next;
}

export function leftBehind(state: PackTruckState): number {
    return state.pieces.filter((piece) => piece.place.at !== 'truck' || sticksOut(piece)).length;
}

// The truck leaves with what is on it.
export function driveOff(state: PackTruckState): PackTruckState {
    return state.status === 'packing' ? { ...state, status: leftBehind(state) === 0 ? 'won' : 'lost' } : state;
}

// A piece turns on the sidewalk or in the hand, not in the truck.
export function turnPiece(state: PackTruckState, index: number): PackTruckState {
    const { place, turn } = state.pieces[index];

    return place.at === 'sidewalk' || place.at === 'hand' ? withPiece(state, index, { turn: (turn + 1) % 4 }) : state;
}

// From the sidewalk always, and from the truck when nothing is above it.
export function canLift(state: PackTruckState, index: number): boolean {
    const { place } = state.pieces[index];
    if (state.status !== 'packing' || state.pieces.some((piece) => piece.place.at === 'hand')) {
        return false;
    }
    if (place.at !== 'truck') {
        return place.at === 'sidewalk';
    }

    const others = state.pieces.filter((_, i) => i !== index).flatMap(squaresInTruck);
    return squaresInTruck(state.pieces[index]).every(([row, col]) => !others.some(([r, c]) => c === col && r < row));
}

export function liftPiece(state: PackTruckState, index: number): PackTruckState {
    return canLift(state, index) ? withPiece(state, index, { place: { at: 'hand' } }) : state;
}

// The row where a piece would come to rest if it dropped with its left side at `col`, or null if it cannot go there.
export function landingRow(state: PackTruckState, index: number, col: number): number | null {
    const { kind, turn } = state.pieces[index];
    const { cols, rows } = packLevel(state);
    const squares = squaresOf(kind, turn);
    if (col < 0 || col + sizeOf(kind, turn).cols > cols) {
        return null;
    }

    const taken = new Set(state.pieces.filter((_, i) => i !== index).flatMap(squaresInTruck).map(String));
    const fits = (row: number) => squares.every(([r, c]) => row + r < rows && !taken.has(String([row + r, col + c])));
    // Higher than any pile can get.
    let row = -3 * rows;
    while (fits(row + 1)) {
        row++;
    }

    return row < -PACK.highestOver ? null : row;
}

// Lets go of the piece in the hand: into the truck at `col`, or back on the sidewalk for null or a column with no room.
export function putDown(state: PackTruckState, col: number | null): PackTruckState {
    const index = state.pieces.findIndex((piece) => piece.place.at === 'hand');
    if (index < 0) {
        return state;
    }

    const row = col === null ? null : landingRow(state, index, col);
    if (col !== null && row !== null) {
        return fillSidewalk(withPiece(state, index, { place: { at: 'truck', row, col } }));
    }

    const slot = freeSlots(state)[0];
    if (slot !== undefined) {
        return withPiece(state, index, { place: { at: 'sidewalk', slot } });
    }

    // The sidewalk is full, so the piece in the last spot goes back into the house to make room.
    const last = PACK.slots - 1;
    const inTheWay = state.pieces.findIndex(({ place }) => place.at === 'sidewalk' && place.slot === last);
    return withPiece(withPiece(state, inTheWay, { place: { at: 'house' } }), index, { place: { at: 'sidewalk', slot: last } });
}

// A win scores 5 less than 1000 for each second it took. A loss scores the pieces that stayed on, and at least 1,
// because the Overworld reads a 0 as a quit.
export function packScore(state: PackTruckState): number {
    return state.status === 'won'
        ? 1000 - 5 * Math.floor(state.elapsedMs / 1000)
        : Math.max(1, state.pieces.length - leftBehind(state));
}

function squaresInTruck(piece: Piece): Square[] {
    const { place } = piece;

    return place.at === 'truck' ? squaresOf(piece.kind, piece.turn).map(([row, col]): Square => [place.row + row, place.col + col]) : [];
}

function withPiece(state: PackTruckState, index: number, change: Partial<Piece>): PackTruckState {
    return { ...state, pieces: state.pieces.map((piece, i) => (i === index ? { ...piece, ...change } : piece)) };
}

function freeSlots(state: PackTruckState): number[] {
    return Array.from({ length: PACK.slots }, (_, slot) => slot)
        .filter((slot) => !state.pieces.some(({ place }) => place.at === 'sidewalk' && place.slot === slot));
}

function fillSidewalk(state: PackTruckState): PackTruckState {
    return freeSlots(state).reduce((next, slot) => {
        const index = next.pieces.findIndex(({ place }) => place.at === 'house');
        return index < 0 ? next : withPiece(next, index, { place: { at: 'sidewalk', slot } });
    }, state);
}

// Making a load. It fills the bed first and then takes the pieces out again, so every load can be packed.

const EMPTY = -1;
const SPARE = -2;
// Gives up on a filling after this many steps and starts another, which is faster than searching on.
const MOST_STEPS = 80;

interface Placed {
    kind: JunkKind;
    turn: number;
    col: number;
    squares: Square[];
}

function makeLoad(level: PackLevel, firstSeed: number): Piece[] {
    let seed = firstSeed;
    const mix = <T>(items: readonly T[]): T[] => {
        let mixed: T[];
        [mixed, seed] = shuffle(items, seed);
        return mixed;
    };

    for (;;) {
        const placed = fillBed(level, mix);
        const order = placed && loadingOrder(placed, mix);
        if (order) {
            return order.map(({ kind, turn, col }) => ({ kind, turn, place: { at: 'house' }, answer: { turn, col } }));
        }
    }
}

function fillBed(level: PackLevel, mix: <T>(items: readonly T[]) => T[]): Placed[] | null {
    const grid = Array.from({ length: level.rows }, () => new Array<number>(level.cols).fill(EMPTY));
    const placed: Placed[] = [];
    let steps = 0;

    mix(grid[0].map((_, col) => col)).slice(0, level.spare).forEach((col) => (grid[0][col] = SPARE));

    const count = (kind: JunkKind) => placed.filter((piece) => piece.kind === kind).length;
    const fillNext = (): boolean => {
        if (++steps > MOST_STEPS) {
            return false;
        }

        const missing = level.always.filter((kind) => count(kind) === 0);
        const row = grid.findLastIndex((squares) => squares.includes(EMPTY));
        if (row < 0) {
            return missing.length === 0;
        }

        const col = grid[row].indexOf(EMPTY);
        const choices = [...missing, ...mix(level.kinds)].filter((kind) => count(kind) < (kind === 'cone' ? PACK.mostCones : 1));
        for (const kind of choices) {
            for (const turn of mix([0, 1, 2, 3])) {
                const shape = squaresOf(kind, turn);
                for (const [r, c] of shape) {
                    const squares = shape.map(([y, x]): Square => [row + y - r, col + x - c]);
                    if (!squares.every(([y, x]) => grid[y]?.[x] === EMPTY)) {
                        continue;
                    }
                    squares.forEach(([y, x]) => (grid[y][x] = placed.length));
                    placed.push({ kind, turn, col: col - c, squares });
                    if (fillNext()) {
                        return true;
                    }
                    placed.pop();
                    squares.forEach(([y, x]) => (grid[y][x] = EMPTY));
                }
            }
        }

        return false;
    };

    return fillNext() ? placed : null;
}

// An order in which every piece can be lowered straight in from above, or null if some pieces lock together.
function loadingOrder(placed: Placed[], mix: <T>(items: readonly T[]) => T[]): Placed[] | null {
    const order: Placed[] = [];
    let waiting = placed;

    while (waiting.length > 0) {
        const next = mix(waiting).find((piece) =>
            waiting.every((other) => other === piece
                || !other.squares.some(([row, col]) => piece.squares.some(([r, c]) => c === col && r < row))));
        if (!next) {
            return null;
        }
        order.push(next);
        waiting = waiting.filter((piece) => piece !== next);
    }

    return order;
}
