// Rent tuning numbers, in one place so playtests can change them without touching the rules (src/logic/rent.ts).
import { MINUTES_PER_DAY } from '../logic/clock.ts';
import type { RentTerms } from '../logic/rent.ts';

export const HOUSING: RentTerms = {
    weeklyRentCents: 20_000,
    dueWeekday: 'SUN',
    minNoticeMinutes: MINUTES_PER_DAY
};
