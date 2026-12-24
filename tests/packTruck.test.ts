// Checks the Pack the Truck rules: every load can be packed, pieces drop and stack, what sticks out is lost, and the pay.
import { describe, expect, it } from 'vitest';
import { packTruckPay } from '../src/data/extrasPay.ts';
import { PACK, PACK_LEVELS } from '../src/data/packTruck.ts';
import { SIDE_GAMES } from '../src/data/sideGames.ts';
import {
    canLift, driveOff, isAllAboard, landingRow, leftBehind, levelAfterPacking, liftPiece, newPackTruck, packPlayerLevel, packScore,
    putDown, squaresOf, sticksOut, turnPiece, updatePackTruck, type PackTruckState, type Piece
} from '../src/logic/packTruck.ts';

function load(state: PackTruckState, index: number, col: number): PackTruckState {
    return putDown(liftPiece(state, index), col);
}

function packByAnswer(start: PackTruckState): PackTruckState {
    return start.pieces.reduce((state, { answer }, i) => {
        let next = state;
        while (next.pieces[i].turn !== answer.turn) {
            next = turnPiece(next, i);
        }
        return load(next, i, answer.col);
    }, start);
}

// A small made-up load, all on the sidewalk.
function withPieces(...kinds: Piece['kind'][]): PackTruckState {
    const pieces = kinds.map((kind, slot): Piece => ({ kind, turn: 0, place: { at: 'sidewalk', slot }, answer: { turn: 0, col: 0 } }));
    return { status: 'packing', level: 1, elapsedMs: 0, pieces };
}

describe('loads', () => {
    it.each(PACK_LEVELS.map((_, i) => i + 1))('at level %i can always be packed, with the dolls in every one', (level) => {
        for (let seed = 0; seed < 25; seed++) {
            const packed = packByAnswer(newPackTruck(level, seed * 7919));

            expect(isAllAboard(packed)).toBe(true);
            expect(packed.pieces.some(sticksOut)).toBe(false);
            expect(driveOff(packed).status).toBe('won');
            for (const kind of PACK_LEVELS[level - 1].always) {
                expect(packed.pieces.filter((piece) => piece.kind === kind)).toHaveLength(1);
            }
        }
    }, 30_000);

    it('puts three pieces on the sidewalk and brings out another when one is loaded', () => {
        const start = newPackTruck(1, 5);
        const waiting = (state: PackTruckState) => state.pieces.filter((piece) => piece.place.at === 'sidewalk').length;

        expect(waiting(start)).toBe(PACK.slots);
        expect(waiting(load(start, 0, 0))).toBe(PACK.slots);
    });
});

describe('packing', () => {
    it('turns a piece clockwise, and back to the start after four turns', () => {
        expect(squaresOf('chair', 1)).toEqual([[0, 1], [0, 0], [1, 0]]);
        expect(squaresOf('dolls', 4)).toEqual(squaresOf('dolls', 0));
    });

    it('drops pieces straight down onto the bed or the pile', () => {
        const state = load(withPieces('couch', 'dresser', 'cone'), 0, 0);

        expect(state.pieces[0].place).toEqual({ at: 'truck', row: 2, col: 0 });
        expect([landingRow(state, 1, 0), landingRow(state, 1, 3), landingRow(state, 1, 5), landingRow(state, 1, -1)]).toEqual([0, 2, null, null]);
    });

    it('keeps a piece stuck while another is above it', () => {
        const state = load(load(withPieces('couch', 'cone'), 0, 0), 1, 1);

        expect([canLift(state, 0), canLift(state, 1)]).toEqual([false, true]);
        expect(liftPiece(state, 0)).toBe(state);
        expect(turnPiece(state, 1)).toBe(state);
        expect(canLift(load(state, 1, 5), 0)).toBe(true);
    });

    it('puts a piece back on the sidewalk when it is let go off the truck, even when the sidewalk is full', () => {
        const start = newPackTruck(2, 3);
        expect(putDown(liftPiece(start, 0), null)).toEqual(start);

        const back = putDown(liftPiece(load(start, 0, 0), 0), null);
        expect(back.pieces.filter((piece) => piece.place.at === 'sidewalk')).toHaveLength(PACK.slots);
        expect(back.pieces[0].place.at).toBe('sidewalk');
        expect(isAllAboard(packByAnswer(back))).toBe(true);
    });
});

describe('leaving', () => {
    it('loses what sticks out above the line and what is still on the sidewalk', () => {
        let state = withPieces('clock', 'clock', 'cone');
        state = load(load(state, 0, 0), 1, 0);

        expect(state.pieces.map(sticksOut)).toEqual([false, true, false]);
        expect(leftBehind(state)).toBe(2);
        expect(driveOff(state)).toMatchObject({ status: 'lost' });
        expect(packScore(driveOff(state))).toBe(1);
    });

    it('leaves when the time runs out, and stops the clock once everything is packed', () => {
        const start = newPackTruck(1, 1);
        const packed = packByAnswer(start);

        expect(updatePackTruck(start, PACK_LEVELS[0].timeMs)).toMatchObject({ status: 'lost', elapsedMs: PACK_LEVELS[0].timeMs });
        expect(updatePackTruck(packed, 5000)).toBe(packed);
    });
});

describe('levels, pay and score', () => {
    it('moves up after a win, repeats after a loss, and stays in range', () => {
        expect([levelAfterPacking(1, true), levelAfterPacking(2, false), levelAfterPacking(4, true)]).toEqual([2, 2, 4]);
        expect([packPlayerLevel(0), packPlayerLevel(99), packPlayerLevel(Number.NaN)]).toEqual([1, 4, 1]);
    });

    it('pays $10 under 30 seconds, $7 under a minute and $5 after that', () => {
        expect([0, 29_999, 30_000, 59_999, 60_000, 104_000].map(packTruckPay)).toEqual([1000, 1000, 700, 700, 500, 500]);
    });

    it('scores a load as great exactly when it pays the most', () => {
        const wonIn = (elapsedMs: number) => packScore({ ...withPieces(), status: 'won', elapsedMs });

        expect(wonIn(29_999)).toBeGreaterThanOrEqual(SIDE_GAMES.packTruck.greatScore);
        expect(wonIn(30_000)).toBeLessThan(SIDE_GAMES.packTruck.greatScore);
    });
});
