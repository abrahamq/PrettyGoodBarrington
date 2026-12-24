// Rent tuning numbers, in one place so playtests can change them without touching the rules (src/logic/rent.ts).
import { MINUTES_PER_DAY } from '../logic/clock.ts';
import type { RentTerms } from '../logic/rent.ts';

export const HOUSING: RentTerms = {
    weeklyRentCents: 20_000,
    // After this many weeks paid, the landlord writes again and the rent goes up.
    weeksBeforeRise: 2,
    risenRentCents: 25_000,
    dueWeekday: 'SUN',
    // A save from before rent gets the letter and at least this long to earn the money.
    minNoticeMinutes: 5 * MINUTES_PER_DAY
};
