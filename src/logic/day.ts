// The end of the day: when the player gets sleepy, passes out, and wakes up, and which minigames still fit before
// bed. The times are in src/data/day.ts. `dayMinutes` is the game clock (src/logic/clock.ts).
import type { DayKind } from '../data/newYorkers.ts';
import { DAY } from '../data/day.ts';
import { CLOCK_STEP_MINUTES, MINUTES_PER_DAY, weekdayName } from './clock.ts';

const FIRST_FRIDAY = 6;

function minuteOfDay(dayMinutes: number): number {
    return ((dayMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

function isNightAfter(dayMinutes: number, start: number): boolean {
    const minute = minuteOfDay(dayMinutes);

    return minute >= start || minute < DAY.nightEnds;
}

export function isSleepy(dayMinutes: number): boolean {
    return isNightAfter(dayMinutes, DAY.sleepy);
}

export function isPassOutTime(dayMinutes: number): boolean {
    return isNightAfter(dayMinutes, DAY.passOut);
}

// Whether a minigame that takes `gameMinutes` ends in time if it starts now. It goes by the time the clock on
// screen shows, so a 2-hour shift can start for as long as the clock says 8:30PM.
export function fitsBeforeBed(dayMinutes: number, gameMinutes: number): boolean {
    const shown = Math.floor(minuteOfDay(dayMinutes) / CLOCK_STEP_MINUTES) * CLOCK_STEP_MINUTES;

    return shown >= DAY.nightEnds && shown + gameMinutes <= DAY.lastFinish;
}

// The next 9:00 AM.
export function nextMorning(dayMinutes: number): number {
    const midnight = dayMinutes - minuteOfDay(dayMinutes);
    const morning = midnight + DAY.wakeUp;

    return morning > dayMinutes ? morning : morning + MINUTES_PER_DAY;
}

// The first Monday of a run.
const FIRST_DAY = 2;

// The days of this run that are over. A clock between midnight and dawn still counts as the day before.
export function daysLasted(dayMinutes: number): number {
    return Math.max(0, Math.floor((dayMinutes - DAY.nightEnds) / MINUTES_PER_DAY) - FIRST_DAY);
}

export function passOutCost(dayPayCents: number): number {
    return Math.round(dayPayCents * DAY.passOutShare);
}

// The first Friday of a run. A new run starts on the Monday of day 2, and an eviction starts a new run.
export function isFirstFriday(dayMinutes: number): boolean {
    return Math.floor(dayMinutes / MINUTES_PER_DAY) === FIRST_FRIDAY;
}

// Friday to Sunday is the weekend: more New Yorkers (src/data/newYorkers.ts).
export function dayKind(dayMinutes: number): DayKind {
    return ['FRI', 'SAT', 'SUN'].includes(weekdayName(dayMinutes)) ? 'weekend' : 'weekday';
}
