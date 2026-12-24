// What a night does to the save, and what the end-of-day screen (src/scenes/DayEnd.ts) shows about the day.
// The player sleeps or passes out, and on rent night the rent is paid, or they are evicted.
import { HANDYMAN_KEY } from '../art/people.ts';
import { DAY } from '../data/day.ts';
import type { MinigameKey } from '../data/shiftTimes.ts';
import { isInTown } from '../data/schedules.ts';
import { stopById } from '../data/stops.ts';
import { fullWeekdayName, MINUTES_PER_DAY, weekdayName } from '../logic/clock.ts';
import { isOpen } from '../logic/unlocks.ts';
import { dayPay, passOut, passOutFirstTime, payRent, sleepUntilMorning, startOverAfterEviction } from './progress.ts';
import type { SaveData } from './save.ts';

export type DayIcon = 'cone' | 'lollipop' | 'bowl' | 'friedEgg' | 'sushi' | 'clippers' | 'note' | 'wrench' | 'pizza';

export interface DayLine {
    icon: DayIcon;
    name: string;
    shifts: number;
    payCents: number;
    // A shop that has not hired the player yet.
    locked: boolean;
}

export interface DayReport {
    weekday: string;
    shops: DayLine[];
    extras: DayLine[];
    // The money in the morning, the handyman's fee (0 on the first night on the street), and the money before the rent.
    openingCents: number;
    lostCents: number;
    closingCents: number;
    rent: { kind: 'later'; days: number } | { kind: 'paid' | 'evicted' };
    rentCents: number;
}

const SHOPS = [
    { minigame: 'ScoopStack', stopId: 'soco', icon: 'cone' },
    { minigame: 'CandyShop', stopId: 'cocos', icon: 'lollipop' },
    { minigame: 'NoodleShop', stopId: 'steam', icon: 'bowl' },
    { minigame: 'BreakfastRush', stopId: 'gbeats', icon: 'friedEgg' },
    { minigame: 'SushiBar', stopId: 'bizen', icon: 'sushi' }
] as const;

function endNight(save: SaveData, passedOut: boolean): { save: SaveData; lostCents: number } {
    if (passedOut && save.handymanPaid) {
        return passOut(save);
    }

    return { save: passedOut ? passOutFirstTime(save) : sleepUntilMorning(save), lostCents: 0 };
}

// Ends the day. Gives the save for the next morning, or for a new run after an eviction.
export function endDay(save: SaveData, passedOut: boolean, rentCents: number): { report: DayReport; save: SaveData } {
    const line = (minigame: MinigameKey, icon: DayIcon, name: string, locked = false): DayLine =>
        ({ icon, name, shifts: 0, payCents: 0, ...save.today[minigame], locked });
    // Between midnight and dawn it is still the day before.
    const day = Math.floor((save.dayMinutes - DAY.nightEnds) / MINUTES_PER_DAY);
    const night = endNight(save, passedOut);
    const settled = payRent(night.save);
    const rentDay = Math.floor(save.rentDueMinutes / MINUTES_PER_DAY) - 1;

    return {
        report: {
            weekday: fullWeekdayName(day * MINUTES_PER_DAY),
            shops: SHOPS.map(({ minigame, stopId, icon }) => line(minigame, icon, stopById(stopId).sign, !isOpen(save.jobs, stopId))),
            extras: [
                line('HedgeTrim', 'clippers', 'GB BUSH'),
                line('CurtainCall', 'note', stopById('mahaiwe').sign),
                // Only on the days that the handyman is in town.
                ...(isInTown(HANDYMAN_KEY, weekdayName(day * MINUTES_PER_DAY)) ? [line('PipeBurst', 'wrench', 'BURST PIPE')] : []),
                // Only on a day with a shift there.
                ...(save.today.DoggonePizza ? [line('DoggonePizza', 'pizza', stopById('baba').sign)] : [])
            ],
            openingCents: Math.max(0, save.tips - dayPay(save)),
            lostCents: night.lostCents,
            closingCents: night.save.tips,
            rent: settled.outcome === 'notDue' ? { kind: 'later', days: rentDay - day } : { kind: settled.outcome },
            rentCents: settled.outcome === 'paid' ? night.save.tips - settled.save.tips : rentCents
        },
        save: settled.outcome === 'evicted' ? startOverAfterEviction(save) : settled.save
    };
}
