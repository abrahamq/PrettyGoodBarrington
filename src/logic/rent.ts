// The rent rules. Rent is due at the end of a weekday (midnight), once a week. A player with enough money pays
// at that minute; a player without it is evicted. The numbers are in src/data/housing.ts.
import { MINUTES_PER_DAY, weekdayName } from './clock.ts';
import { formatDollars } from './money.ts';

const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;

export interface RentTerms {
    weeklyRentCents: number;
    dueWeekday: string;
    minNoticeMinutes: number;
}

export interface RentAccount {
    moneyCents: number;
    rentDueMinutes: number;
    weeksPaid: number;
}

export interface RentSettlement {
    outcome: 'notDue' | 'paid' | 'evicted';
    account: RentAccount;
}

export function firstRentDue(nowMinutes: number, terms: RentTerms): number {
    let due = (Math.floor(nowMinutes / MINUTES_PER_DAY) + 1) * MINUTES_PER_DAY;

    while (weekdayName(due - 1) !== terms.dueWeekday || due - nowMinutes < terms.minNoticeMinutes) {
        due += MINUTES_PER_DAY;
    }

    return due;
}

export function isRentDue(nowMinutes: number, rentDueMinutes: number): boolean {
    return nowMinutes >= rentDueMinutes;
}

export function settleRent(account: RentAccount, nowMinutes: number, terms: RentTerms): RentSettlement {
    let current = account;

    while (isRentDue(nowMinutes, current.rentDueMinutes)) {
        if (current.moneyCents < terms.weeklyRentCents) {
            return { outcome: 'evicted', account: current };
        }
        current = {
            moneyCents: current.moneyCents - terms.weeklyRentCents,
            rentDueMinutes: current.rentDueMinutes + MINUTES_PER_WEEK,
            weeksPaid: current.weeksPaid + 1
        };
    }

    return { outcome: current === account ? 'notDue' : 'paid', account: current };
}

export function rentHudText(nowMinutes: number, rentDueMinutes: number, terms: RentTerms): string {
    const minutesLeft = rentDueMinutes - nowMinutes;
    const when = minutesLeft <= 0 ? 'DUE' : minutesLeft <= MINUTES_PER_DAY ? 'TODAY' : weekdayName(rentDueMinutes - 1);

    return `RENT ${shortDollars(terms.weeklyRentCents)} ${when}`;
}

export function shortDollars(cents: number): string {
    return cents % 100 === 0 ? `$${cents / 100}` : formatDollars(cents);
}
