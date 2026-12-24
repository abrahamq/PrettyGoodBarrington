// Pull request previews (.github/workflows/preview.yml) open every shop, so a change can be tried on a phone without
// working up to it first. The real site is never at such an address, and its shops stay locked.
import { GOOD_SHIFTS_TO_OPEN_NEXT, JOB_ORDER } from '../data/unlocks.ts';
import { DAY } from '../data/day.ts';
import { HOUSING } from '../data/housing.ts';
import { MINUTES_PER_DAY, weekdayName } from './clock.ts';
import { firstRentDue } from './rent.ts';
import type { Jobs } from './unlocks.ts';

interface SkippedWeeks {
    dayMinutes: number;
    rentDueMinutes: number;
    weeksPaid: number;
    letterRead: true;
    today: Record<string, never>;
}

export function isPreviewSite(hostname: string): boolean {
    return /^pr-\d+-[a-z0-9-]+\.[a-z0-9.-]+\.workers\.dev$/.test(hostname);
}

// Every shop open. Each still says its "hired" line on the first visit, and the shopkeepers still point to the next shop,
// so those lines can be read on a phone too. Shifts already worked still count.
export function openEveryShop(jobs: Jobs): Jobs {
    const worked = { ...jobs.worked };
    for (const job of JOB_ORDER) {
        const { shifts, good } = worked[job] ?? { shifts: 0, good: 0 };
        worked[job] = { shifts, good: Math.max(good, GOOD_SHIFTS_TO_OPEN_NEXT) };
    }

    return { worked, hired: jobs.hired };
}

// The day asked for at the end of a preview's address (?day=sat), or null. It is for trying things that are only in town
// on some days.
export function previewDay(search: string): string | null {
    return new URLSearchParams(search).get('day')?.slice(0, 3).toUpperCase() ?? null;
}

// The week asked for at the end of a preview's address (?week=3), or null. It is for trying things that come weeks into a run.
export function previewWeek(search: string): number | null {
    const week = Number(new URLSearchParams(search).get('week'));

    return Number.isInteger(week) && week > 1 ? week : null;
}

// What changes in a save to make it the first morning of that week of a run, with every rent before it paid. Nothing if
// the run is that far already.
export function skipToWeek(weeksPaid: number, week: number, firstMorning: number): SkippedWeeks | null {
    if (weeksPaid >= week - 1) {
        return null;
    }

    const dayMinutes = firstMorning + (week - 1) * 7 * MINUTES_PER_DAY;
    return { dayMinutes, rentDueMinutes: firstRentDue(dayMinutes, HOUSING), weeksPaid: week - 1, letterRead: true, today: {} };
}

// What changes in a save to make it the morning of the next such day: nothing if it is that day already, or if there is
// no such day. The rent moves along, so skipping days never evicts anyone.
export function skipToDay(dayMinutes: number, weekday: string): { dayMinutes: number; rentDueMinutes: number; today: Record<string, never> } | null {
    const today = Math.floor(dayMinutes / MINUTES_PER_DAY);
    const days = [0, 1, 2, 3, 4, 5, 6].find((ahead) => weekdayName((today + ahead) * MINUTES_PER_DAY) === weekday);
    if (!days) {
        return null;
    }

    const morning = (today + days) * MINUTES_PER_DAY + DAY.wakeUp;
    return { dayMinutes: morning, rentDueMinutes: firstRentDue(morning, { ...HOUSING, minNoticeMinutes: 0 }), today: {} };
}
