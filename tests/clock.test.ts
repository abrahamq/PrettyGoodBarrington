// Checks the in-game clock: the HUD text, the time-of-day tint, and how real time advances it.
import { describe, expect, it } from 'vitest';
import { advanceClock, clockText, fullWeekdayName, tintAt, weekdayName } from '../src/logic/clock.ts';
import { START_DAY_MINUTES } from '../src/state/save.ts';

const at = (hours: number, minutes = 0, day = 0) => day * 1440 + hours * 60 + minutes;

describe('weekdayName', () => {
    it('gives the short weekday name, Saturday first', () => {
        expect([0, 1, 2, 6, 7].map((day) => weekdayName(at(9, 0, day)))).toEqual(['SAT', 'SUN', 'MON', 'FRI', 'SAT']);
    });
});

describe('clockText', () => {
    it('starts the game on Monday at 9:00 AM', () => {
        expect(clockText(START_DAY_MINUTES)).toBe('MON  9:00AM');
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

describe('fullWeekdayName', () => {
    it('names the same day as the clock', () => {
        for (let day = 0; day < 8; day++) {
            expect(fullWeekdayName(at(9, 0, day)).slice(0, 3)).toBe(weekdayName(at(9, 0, day)));
        }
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
    it('adds three game minutes for every real second', () => {
        expect(advanceClock({ dayMinutes: 840, carryMs: 0 }, 1000)).toEqual({ dayMinutes: 843, carryMs: 0 });
    });

    it('carries leftover milliseconds to the next frame', () => {
        const first = advanceClock({ dayMinutes: 840, carryMs: 0 }, 250);
        const second = advanceClock(first, 250);

        expect(first).toEqual({ dayMinutes: 840, carryMs: 250 });
        expect(second.dayMinutes).toBe(841);
        expect(second.carryMs).toBeCloseTo(500 - 1000 / 3);
    });
});
