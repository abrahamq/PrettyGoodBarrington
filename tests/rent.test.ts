// Checks the rent rules: when rent is due, and what a due date does to the player's money.
import { describe, expect, it } from 'vitest';
import { HOUSING } from '../src/data/housing.ts';
import { firstRentDue, isRentDue, rentAfter, settleRent, type RentTerms } from '../src/logic/rent.ts';

const DAY = 1440;
const WEEK = 7 * DAY;
const at = (hours: number, minutes = 0, day = 0) => day * DAY + hours * 60 + minutes;
const TERMS: RentTerms = { weeklyRentCents: 20_000, weeksBeforeRise: 10, risenRentCents: 30_000, dueWeekday: 'SUN', minNoticeMinutes: DAY };
const END_OF_FIRST_SUNDAY = 2 * DAY;

describe('HOUSING', () => {
    it('is due on Sunday night, with at least 5 days of notice', () => {
        expect(HOUSING).toMatchObject({ dueWeekday: 'SUN', minNoticeMinutes: 5 * 1440 });
    });

    it('charges $200 for two weeks, then $250', () => {
        expect([0, 1, 2, 3, 10].map((weeksPaid) => rentAfter(weeksPaid, HOUSING))).toEqual([20_000, 20_000, 25_000, 25_000, 25_000]);
    });
});

describe('firstRentDue', () => {
    it('is the end of the first Sunday for a game that starts on Saturday at 2:00 PM', () => {
        expect(firstRentDue(at(14), TERMS)).toBe(END_OF_FIRST_SUNDAY);
    });

    it('is the end of the same Sunday when exactly the notice is left', () => {
        expect(firstRentDue(at(0, 0, 1), TERMS)).toBe(END_OF_FIRST_SUNDAY);
    });

    it('skips to the next Sunday when less than the notice is left', () => {
        expect(firstRentDue(at(0, 10, 1), TERMS)).toBe(END_OF_FIRST_SUNDAY + WEEK);
        expect(firstRentDue(at(23, 50, 1), TERMS)).toBe(END_OF_FIRST_SUNDAY + WEEK);
    });

    it('is the end of the coming Sunday from the middle of a later week', () => {
        expect(firstRentDue(at(9, 0, 4), TERMS)).toBe(END_OF_FIRST_SUNDAY + WEEK);
    });

    it('follows the due weekday in the terms', () => {
        expect(firstRentDue(at(14), { ...TERMS, dueWeekday: 'WED' })).toBe(5 * DAY);
    });
});

describe('isRentDue', () => {
    it('is false until the due minute and true from then on', () => {
        expect(isRentDue(END_OF_FIRST_SUNDAY - 1, END_OF_FIRST_SUNDAY)).toBe(false);
        expect(isRentDue(END_OF_FIRST_SUNDAY, END_OF_FIRST_SUNDAY)).toBe(true);
        expect(isRentDue(END_OF_FIRST_SUNDAY + 500, END_OF_FIRST_SUNDAY)).toBe(true);
    });
});

describe('settleRent', () => {
    const account = { moneyCents: 25_000, rentDueMinutes: END_OF_FIRST_SUNDAY, weeksPaid: 0 };

    it('changes nothing before the due minute', () => {
        expect(settleRent(account, END_OF_FIRST_SUNDAY - 1, TERMS)).toEqual({ outcome: 'notDue', account });
    });

    it('takes the rent at the due minute and moves the due date one week on', () => {
        expect(settleRent(account, END_OF_FIRST_SUNDAY, TERMS)).toEqual({
            outcome: 'paid',
            account: { moneyCents: 5_000, rentDueMinutes: END_OF_FIRST_SUNDAY + WEEK, weeksPaid: 1 }
        });
    });

    it('pays with exactly the rent in hand', () => {
        const result = settleRent({ ...account, moneyCents: 20_000 }, END_OF_FIRST_SUNDAY, TERMS);

        expect(result.outcome).toBe('paid');
        expect(result.account.moneyCents).toBe(0);
    });

    it('evicts a player who is one cent short, and takes no money', () => {
        const short = { ...account, moneyCents: 19_999 };

        expect(settleRent(short, END_OF_FIRST_SUNDAY, TERMS)).toEqual({ outcome: 'evicted', account: short });
    });

    it('pays every week that went by when the clock jumped past more than one due date', () => {
        const rich = { ...account, moneyCents: 65_000 };

        expect(settleRent(rich, END_OF_FIRST_SUNDAY + 2 * WEEK, TERMS)).toEqual({
            outcome: 'paid',
            account: { moneyCents: 5_000, rentDueMinutes: END_OF_FIRST_SUNDAY + 3 * WEEK, weeksPaid: 3 }
        });
    });

    it('charges the higher rent from the week it goes up', () => {
        const terms = { ...TERMS, weeksBeforeRise: 2 };
        const third = { ...account, weeksPaid: 2 };

        expect(settleRent({ ...account, moneyCents: 70_000 }, END_OF_FIRST_SUNDAY + 2 * WEEK, terms).account.moneyCents).toBe(0);
        expect(settleRent({ ...third, moneyCents: 29_999 }, END_OF_FIRST_SUNDAY, terms).outcome).toBe('evicted');
    });

    it('evicts at the first week the money runs out, and keeps the weeks paid before it', () => {
        expect(settleRent(account, END_OF_FIRST_SUNDAY + WEEK, TERMS)).toEqual({
            outcome: 'evicted',
            account: { moneyCents: 5_000, rentDueMinutes: END_OF_FIRST_SUNDAY + WEEK, weeksPaid: 1 }
        });
    });
});
