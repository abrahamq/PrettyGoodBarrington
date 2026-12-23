// Checks the rent rules: when rent is due, what a due date does to the player's money, and the HUD line.
import { describe, expect, it } from 'vitest';
import { HOUSING } from '../src/data/housing.ts';
import { firstRentDue, isRentDue, rentHudText, settleRent, type RentTerms } from '../src/logic/rent.ts';

const DAY = 1440;
const WEEK = 7 * DAY;
const at = (hours: number, minutes = 0, day = 0) => day * DAY + hours * 60 + minutes;
const TERMS: RentTerms = { weeklyRentCents: 20_000, dueWeekday: 'SUN', minNoticeMinutes: DAY };
const END_OF_FIRST_SUNDAY = 2 * DAY;

describe('HOUSING', () => {
    it('charges $200 a week, due on Sunday night, with at least a day of notice', () => {
        expect(HOUSING).toEqual({ weeklyRentCents: 20_000, dueWeekday: 'SUN', minNoticeMinutes: 1440 });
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

    it('evicts at the first week the money runs out, and keeps the weeks paid before it', () => {
        expect(settleRent(account, END_OF_FIRST_SUNDAY + WEEK, TERMS)).toEqual({
            outcome: 'evicted',
            account: { moneyCents: 5_000, rentDueMinutes: END_OF_FIRST_SUNDAY + WEEK, weeksPaid: 1 }
        });
    });
});

describe('rentHudText', () => {
    it('names the rent and the weekday it is due', () => {
        expect(rentHudText(at(14), END_OF_FIRST_SUNDAY, TERMS)).toBe('RENT $200 SUN');
        expect(rentHudText(at(9, 0, 3), END_OF_FIRST_SUNDAY + WEEK, TERMS)).toBe('RENT $200 SUN');
    });

    it('says TODAY on the due day', () => {
        expect(rentHudText(at(0, 0, 1), END_OF_FIRST_SUNDAY, TERMS)).toBe('RENT $200 TODAY');
        expect(rentHudText(at(23, 59, 1), END_OF_FIRST_SUNDAY, TERMS)).toBe('RENT $200 TODAY');
    });

    it('does not say TODAY on the Sunday a week before the due date', () => {
        expect(rentHudText(at(12, 0, 1), END_OF_FIRST_SUNDAY + WEEK, TERMS)).toBe('RENT $200 SUN');
    });

    it('shows the cents of a rent that is not in whole dollars', () => {
        expect(rentHudText(at(14), END_OF_FIRST_SUNDAY, { ...TERMS, weeklyRentCents: 20_050 })).toBe('RENT $200.50 SUN');
    });

    it('says DUE once the due minute is here', () => {
        expect(rentHudText(END_OF_FIRST_SUNDAY, END_OF_FIRST_SUNDAY, TERMS)).toBe('RENT $200 DUE');
    });
});
