// The rent rules. Rent is due at the end of a weekday (midnight), once a week. A player with enough money pays
// at that minute; a player without it is evicted. The numbers are in src/data/housing.ts.
import { MINUTES_PER_DAY, weekdayName } from './clock.ts';
import { formatDollars } from './money.ts';

const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;

export interface RentTerms {
    weeklyRentCents: number;
    weeksBeforeRise: number;
    risenRentCents: number;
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

export function hasRentRisen(weeksPaid: number, terms: RentTerms): boolean {
    return weeksPaid >= terms.weeksBeforeRise;
}

// The next rent, for a player who has paid this many weeks.
export function rentAfter(weeksPaid: number, terms: RentTerms): number {
    return hasRentRisen(weeksPaid, terms) ? terms.risenRentCents : terms.weeklyRentCents;
}

export function isRentDue(nowMinutes: number, rentDueMinutes: number): boolean {
    return nowMinutes >= rentDueMinutes;
}

export function settleRent(account: RentAccount, nowMinutes: number, terms: RentTerms): RentSettlement {
    let current = account;

    while (isRentDue(nowMinutes, current.rentDueMinutes)) {
        const rentCents = rentAfter(current.weeksPaid, terms);
        if (current.moneyCents < rentCents) {
            return { outcome: 'evicted', account: current };
        }
        current = {
            moneyCents: current.moneyCents - rentCents,
            rentDueMinutes: current.rentDueMinutes + MINUTES_PER_WEEK,
            weeksPaid: current.weeksPaid + 1
        };
    }

    return { outcome: current === account ? 'notDue' : 'paid', account: current };
}

export function shortDollars(cents: number): string {
    return cents % 100 === 0 ? `$${cents / 100}` : formatDollars(cents);
}
