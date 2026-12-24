// Checks the end of the day: which minigames still fit, when the player gets sleepy and passes out, and the morning.
import { describe, expect, it } from 'vitest';
import { shiftGameMinutes } from '../src/data/shiftTimes.ts';
import { weekdayName } from '../src/logic/clock.ts';
import { fitsBeforeBed, isFirstFriday, isPassOutTime, isSleepy, nextMorning, passOutCost } from '../src/logic/day.ts';

const at = (hours: number, minutes = 0, day = 0) => day * 1440 + hours * 60 + minutes;

describe('fitsBeforeBed', () => {
    it('lets each minigame start until its last start time, for as long as the clock shows it', () => {
        const lastStarts = [
            ['BreakfastRush', at(16, 30)], ['NoodleShop', at(18, 30)],
            ['ScoopStack', at(20, 30)], ['CandyShop', at(20, 30)], ['CurtainCall', at(21, 30)], ['HedgeTrim', at(22)], ['PipeBurst', at(22)]
        ] as const;

        for (const [scene, start] of lastStarts) {
            expect(fitsBeforeBed(start, shiftGameMinutes(scene)), scene).toBe(true);
            expect(fitsBeforeBed(start + 9, shiftGameMinutes(scene)), scene).toBe(true);
            expect(fitsBeforeBed(start + 10, shiftGameMinutes(scene)), scene).toBe(false);
        }
    });

    it('works the same on a later day, and never after midnight', () => {
        expect(fitsBeforeBed(at(20, 45, 3), 120)).toBe(false);
        expect(fitsBeforeBed(at(20, 45, 3), 60)).toBe(true);
        expect(fitsBeforeBed(at(1, 0, 3), 30)).toBe(false);
    });

    it('always ends a shift before the player would pass out', () => {
        for (let start = at(6); start < at(24); start++) {
            for (const minutes of [30, 60, 120, 240, 360]) {
                expect(fitsBeforeBed(start, minutes) && isPassOutTime(start + minutes)).toBe(false);
            }
        }
    });
});

describe('the night', () => {
    it('makes the player sleepy from 10:00 PM and pass out from 11:00 PM, until 6:00 AM', () => {
        expect([at(21, 59), at(22), at(23, 30), at(2, 0, 1), at(6, 0, 1)].map(isSleepy)).toEqual([false, true, true, true, false]);
        expect([at(22, 59), at(23), at(2, 0, 1), at(6, 0, 1)].map(isPassOutTime)).toEqual([false, true, true, false]);
    });

    it('wakes the player at the next 9:00 AM', () => {
        expect(nextMorning(at(22, 15))).toBe(at(9, 0, 1));
        expect(nextMorning(at(9))).toBe(at(9, 0, 1));
        expect(nextMorning(at(2, 0, 1))).toBe(at(9, 0, 1));
    });

    it('costs a quarter of the day\'s pay to pass out, in whole cents', () => {
        expect(passOutCost(4725)).toBe(1181);
        expect(passOutCost(0)).toBe(0);
    });
});

describe('isFirstFriday', () => {
    it('is the Friday of the first week only', () => {
        const day = (number: number): number => number * 24 * 60 + 9 * 60;
        const fridays = Array.from({ length: 21 }, (_unused, i) => i).filter((i) => isFirstFriday(day(i)));

        expect(fridays).toEqual([6]);
        expect(weekdayName(day(6))).toBe('FRI');
    });
});
