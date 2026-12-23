// Checks the in-game clock: the HUD text, the time-of-day tint, and how real time advances it.
import { describe, expect, it } from 'vitest';
import { advanceClock, clockText, MAX_SHIFT_GAME_MINUTES, shiftMinutes, tintAt, weekdayName } from '../src/logic/clock.ts';

const at = (hours: number, minutes = 0, day = 0) => day * 1440 + hours * 60 + minutes;

describe('weekdayName', () => {
    it('gives the short weekday name, Saturday first', () => {
        expect([0, 1, 2, 6, 7].map((day) => weekdayName(at(9, 0, day)))).toEqual(['SAT', 'SUN', 'MON', 'FRI', 'SAT']);
    });
});

describe('clockText', () => {
    it('starts the game on Saturday at 2:00 PM', () => {
        expect(clockText(840)).toBe('SAT  2:00PM');
    });

    it('always has 11 characters, so the clock box never changes size', () => {
        expect(clockText(at(0, 10))).toBe('SAT 12:10AM');
        expect(clockText(at(12, 30))).toBe('SAT 12:30PM');
        expect(clockText(at(9, 7))).toHaveLength(11);
    });

    it('moves in 10-minute steps, rounding down', () => {
        expect(clockText(at(14, 0))).toBe('SAT  2:00PM');
        expect(clockText(at(14, 9))).toBe('SAT  2:00PM');
        expect(clockText(at(14, 10))).toBe('SAT  2:10PM');
        expect(clockText(at(14, 59))).toBe('SAT  2:50PM');
        expect(clockText(at(23, 59))).toBe('SAT 11:50PM');
    });

    it('moves to the next weekday after midnight', () => {
        expect(clockText(at(10, 0, 1))).toBe('SUN 10:00AM');
        expect(clockText(at(10, 0, 7))).toBe('SAT 10:00AM');
    });
});

describe('tintAt', () => {
    it('has no tint during the day', () => {
        expect(tintAt(at(14)).alpha).toBe(0);
    });

    it('is a warm orange at golden hour', () => {
        expect(tintAt(at(18))).toEqual({ color: 0xf2963c, alpha: 0.22 });
    });

    it('is a dark blue at night, before and after midnight', () => {
        expect(tintAt(at(21))).toEqual({ color: 0x1c1850, alpha: 0.5 });
        expect(tintAt(at(2))).toEqual({ color: 0x1c1850, alpha: 0.5 });
    });

    it('fades in over half an hour instead of jumping', () => {
        expect(tintAt(at(17, 15))).toEqual({ color: 0xf2963c, alpha: 0.11 });
        expect(tintAt(at(6, 15))).toEqual({ color: 0x1c1850, alpha: 0.25 });
        expect(tintAt(at(19, 45)).alpha).toBeCloseTo(0.36);
    });
});

describe('advanceClock', () => {
    it('adds one game minute for every real second', () => {
        expect(advanceClock({ dayMinutes: 840, carryMs: 0 }, 1000)).toEqual({ dayMinutes: 841, carryMs: 0 });
    });

    it('carries leftover milliseconds to the next frame', () => {
        const first = advanceClock({ dayMinutes: 840, carryMs: 0 }, 700);
        const second = advanceClock(first, 700);

        expect(first).toEqual({ dayMinutes: 840, carryMs: 700 });
        expect(second).toEqual({ dayMinutes: 841, carryMs: 400 });
    });
});

describe('shiftMinutes', () => {
    it('passes one game minute for every real second in a minigame, so 2 minutes are 2 game hours', () => {
        expect(shiftMinutes(1000)).toBe(1);
        expect(shiftMinutes(60 * 1000)).toBe(60);
        expect(shiftMinutes(2 * 60 * 1000)).toBe(2 * 60);
        expect(shiftMinutes(3 * 60 * 1000)).toBe(3 * 60);
    });

    it('rounds down to whole game minutes', () => {
        expect(shiftMinutes(999)).toBe(0);
        expect(shiftMinutes(1999)).toBe(1);
    });

    it('stops at 8 game hours, so a phone left asleep in a minigame does not skip days', () => {
        expect(MAX_SHIFT_GAME_MINUTES).toBe(8 * 60);
        expect(shiftMinutes(8 * 60 * 1000)).toBe(8 * 60);
        expect(shiftMinutes(3 * 60 * 60 * 1000)).toBe(8 * 60);
    });

    it('passes no time when the device clock went backward', () => {
        expect(shiftMinutes(-5000)).toBe(0);
        expect(shiftMinutes(Number.NaN)).toBe(0);
    });
});
