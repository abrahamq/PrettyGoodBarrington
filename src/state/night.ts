// What a night does to the save, and what the end-of-day screen (src/scenes/DayEnd.ts) shows about the day.
// The player sleeps or passes out, and on rent night the rent is paid, or they are evicted.
import { HANDYMAN_KEY, JACK, JUNK_GUY_KEY } from '../art/people.ts';
import { DAY } from '../data/day.ts';
import { daysLasted } from '../logic/day.ts';
import type { MinigameKey } from '../data/shiftTimes.ts';
import { isInTown } from '../data/schedules.ts';
import { stopById } from '../data/stops.ts';
import { fullWeekdayName, MINUTES_PER_DAY, weekdayName } from '../logic/clock.ts';
import { isOpen } from '../logic/unlocks.ts';
import { dayPay, passOut, passOutFirstTime, payRent, recordDays, sleepUntilMorning, startOverAfterEviction } from './progress.ts';
import type { SaveData } from './save.ts';

export type DayIcon = 'cone' | 'lollipop' | 'bowl' | 'friedEgg' | 'sushi' | 'clippers' | 'note' | 'wrench' | 'pizza' | 'roadCone';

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
    // How long this run has lasted, with this day.
    daysLasted: number;
}

const SHOPS = [
    { minigame: 'ScoopStack', stopId: 'soco', icon: 'cone' },
    { minigame: 'CandyShop', stopId: 'cocos', icon: 'lollipop' },
    { minigame: 'NoodleShop', stopId: 'steam', icon: 'bowl' },
    { minigame: 'DoggonePizza', stopId: 'baba', icon: 'pizza' },
    { minigame: 'BreakfastRush', stopId: 'gbeats', icon: 'friedEgg' },
    { minigame: 'SushiBar', stopId: 'bizen', icon: 'sushi' }
] as const;

// The side jobs share one line, because each is played once a day and no two are in town on the same day
// (src/data/schedules.ts): Jack on Monday, Wednesday and Friday, the handyman on Tuesday and Thursday, and the junk guy
// at the weekend.
const SIDE_JOBS = [
    { minigame: 'HedgeTrim', npc: JACK.key, icon: 'clippers', name: 'GB BUSH' },
    { minigame: 'PipeBurst', npc: HANDYMAN_KEY, icon: 'wrench', name: 'BURST PIPE' },
    { minigame: 'PackTruck', npc: JUNK_GUY_KEY, icon: 'roadCone', name: 'JUNK TRUCK' }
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
    const lasted = daysLasted(save.dayMinutes) + 1;
    const ended = recordDays(save, lasted);
    const night = endNight(ended, passedOut);
    const settled = payRent(night.save);
    const rentDay = Math.floor(save.rentDueMinutes / MINUTES_PER_DAY) - 1;

    return {
        report: {
            weekday: fullWeekdayName(day * MINUTES_PER_DAY),
            shops: SHOPS.map(({ minigame, stopId, icon }) => line(minigame, icon, stopById(stopId).sign, !isOpen(save.jobs, stopId))),
            extras: [
                ...SIDE_JOBS.filter(({ npc }) => isInTown(npc, weekdayName(day * MINUTES_PER_DAY)))
                    .map(({ minigame, icon, name }) => line(minigame, icon, name)),
                line('CurtainCall', 'note', stopById('mahaiwe').sign)
            ],
            openingCents: Math.max(0, save.tips - dayPay(save)),
            lostCents: night.lostCents,
            closingCents: night.save.tips,
            rent: settled.outcome === 'notDue' ? { kind: 'later', days: rentDay - day } : { kind: settled.outcome },
            rentCents: settled.outcome === 'paid' ? night.save.tips - settled.save.tips : rentCents,
            daysLasted: lasted
        },
        save: settled.outcome === 'evicted' ? startOverAfterEviction(ended) : settled.save
    };
}
