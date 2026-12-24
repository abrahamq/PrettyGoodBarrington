// Loads, writes, and resets the player's progress in localStorage (key "msq-save").
// Each save has a version number, so a later phase can upgrade old saves instead of losing them.
import { DEFAULT_CHARACTER, isCharacterId, type CharacterId } from '../data/characters.ts';
import { SIDE_GAME_IDS, type SideGameId } from '../data/sideGames.ts';
import { isMinigameKey, type MinigameKey } from '../data/shiftTimes.ts';
import { STOPS, type StopId } from '../data/stops.ts';
import { breakfastLevel, savedTipsInARow } from '../logic/breakfast.ts';
import { HOUSING } from '../data/housing.ts';
import { playerLevel, savedPerfects } from '../logic/candyShop.ts';
import { pizzaPlayerLevel, savedDeliveries } from '../logic/doggonePizza.ts';
import { noodlePlayerLevel, savedPerfectBowls } from '../logic/noodleShop.ts';
import { packPlayerLevel } from '../logic/packTruck.ts';
import { pipePlayerLevel } from '../logic/pipeBurst.ts';
import { firstRentDue } from '../logic/rent.ts';
import { savedGoodCones, scoopPlayerLevel } from '../logic/scoopShift.ts';
import { savedPerfectRolls, sushiPlayerLevel } from '../logic/sushiBar.ts';
import { everyJob, isJobId, noJobs, type Jobs } from '../logic/unlocks.ts';
import { browserStore, isRecord, readJson, removeKey, writeJson, type KeyValueStore } from './storage.ts';

export const SAVE_KEY = 'msq-save';
export const SAVE_VERSION = 1;
// Monday at 9:00 AM. The clock's day 0 is a Saturday (src/logic/clock.ts), so Monday is day 2.
export const START_DAY_MINUTES = 2 * 24 * 60 + 9 * 60;

export interface Position {
    x: number;
    y: number;
}

export interface DayWork {
    shifts: number;
    payCents: number;
}

// What the handyman charges for dragging the player home: the day's pay, and his share of it, in cents.
export interface HandymanBill {
    earnedCents: number;
    feeCents: number;
}

// The player's best for the leaderboards, over every run: an eviction does not clear them. The other boards use
// bestScores and sideBests (src/state/records.ts).
export interface Records {
    // The most money at one time, in cents.
    moneyCents: number;
    // The most days lasted before an eviction.
    days: number;
    // The most pay from one shift, in cents.
    shiftPay: Partial<Record<MinigameKey, number>>;
}

export interface SaveData {
    version: typeof SAVE_VERSION;
    character: CharacterId;
    bestScores: Partial<Record<StopId, number>>;
    // Best scores in the side games (src/data/sideGames.ts).
    sideBests: Partial<Record<SideGameId, number>>;
    records: Records;
    // The player's money, in cents: the pay from every finished shift. The name is from Order Up!, which paid tips.
    tips: number;
    dayMinutes: number;
    rentDueMinutes: number;
    weeksPaid: number;
    // Whether the player has read the landlord's letter about the rent.
    letterRead: boolean;
    // Whether the player has read his second letter, about the rent going up.
    riseLetterRead: boolean;
    // The shifts since the player woke up, and their pay in cents, by minigame. The end-of-day screen shows them.
    today: Partial<Record<MinigameKey, DayWork>>;
    // Whether the player has seen the message about getting sleepy, which shows on the first night only.
    toldSleepy: boolean;
    // The first night on the street: the handyman's bill, until the player has read his letter in the morning.
    handymanBill: HandymanBill | null;
    // Whether that first bill is paid. After it, the end-of-day screen takes his fee.
    handymanPaid: boolean;
    // The player's level at Coco's Candy Shop (1-6), kept between visits.
    candyLevel: number;
    // Perfect bags so far toward the next level at Coco's (0-4), kept between visits.
    candyPerfects: number;
    // The player's level at SoCo's Scoop Stack (1-5), kept between visits.
    scoopLevel: number;
    // Good cones so far toward the next level at SoCo's (0-2), kept between visits.
    scoopGood: number;
    // The player's level at Steam (1-6), and the perfect bowls so far toward the next one (0-2), kept between visits.
    noodleLevel: number;
    noodlePerfects: number;
    // The player's level at GB Eats (1-5), and the tipped plates in a row toward the next one (0-2), kept between visits.
    breakfastLevel: number;
    breakfastTips: number;
    // The player's level at Bizen (1-5), and the perfect rolls so far toward the next one (0-5), kept between visits.
    sushiLevel: number;
    sushiPerfects: number;
    // The player's level at Baba Louie's (1-3), and the pizzas delivered so far toward the next one (0-2), kept between visits.
    pizzaLevel: number;
    pizzaDelivered: number;
    // The player's level at Burst Pipe (1-4), for the handyman's next visit.
    pipeLevel: number;
    // The player's level at Pack the Truck (1-4), for the next visit.
    packLevel: number;
    // The shifts worked at each shop, which open the next ones, and the shops that have hired the player.
    jobs: Jobs;
    // null means "start at the map's start point".
    lastPosition: Position | null;
}

export function newSave(character: CharacterId = DEFAULT_CHARACTER): SaveData {
    return {
        version: SAVE_VERSION,
        character,
        bestScores: {},
        sideBests: {},
        records: { moneyCents: 0, days: 0, shiftPay: {} },
        tips: 0,
        dayMinutes: START_DAY_MINUTES,
        rentDueMinutes: firstRentDue(START_DAY_MINUTES, HOUSING),
        weeksPaid: 0,
        letterRead: false,
        riseLetterRead: false,
        today: {},
        toldSleepy: false,
        handymanBill: null,
        handymanPaid: false,
        candyLevel: 1,
        candyPerfects: 0,
        scoopLevel: 1,
        scoopGood: 0,
        noodleLevel: 1,
        noodlePerfects: 0,
        breakfastLevel: 1,
        breakfastTips: 0,
        sushiLevel: 1,
        sushiPerfects: 0,
        pizzaLevel: 1,
        pizzaDelivered: 0,
        pipeLevel: 1,
        packLevel: 1,
        jobs: noJobs(),
        lastPosition: null
    };
}

export function loadSave(store: KeyValueStore | null = browserStore()): SaveData | null {
    return parseSave(readJson(store, SAVE_KEY));
}

// Also reads a save that came from the server (src/net/accountClient.ts).
export function parseSave(stored: unknown): SaveData | null {
    if (!isRecord(stored) || stored.version !== SAVE_VERSION) {
        return null;
    }

    return readVersion1(stored);
}

export function hasSave(store: KeyValueStore | null = browserStore()): boolean {
    return loadSave(store) !== null;
}

export function writeSave(save: SaveData, store: KeyValueStore | null = browserStore()): boolean {
    return writeJson(store, SAVE_KEY, save);
}

export function resetSave(store: KeyValueStore | null = browserStore()): void {
    removeKey(store, SAVE_KEY);
}

// Builds a clean save from stored data. Any missing or broken value gets its new-game default.
function readVersion1(stored: Record<string, unknown>): SaveData {
    const save = newSave(isCharacterId(stored.character) ? stored.character : DEFAULT_CHARACTER);
    const bestScores = isRecord(stored.bestScores) ? stored.bestScores : {};

    for (const stop of STOPS) {
        const score = bestScores[stop.id];
        if (typeof score === 'number') {
            save.bestScores[stop.id] = score;
        }
    }

    const sideBests = isRecord(stored.sideBests) ? stored.sideBests : {};
    for (const id of SIDE_GAME_IDS) {
        const score = sideBests[id];
        if (typeof score === 'number') {
            save.sideBests[id] = score;
        }
    }

    if (isRecord(stored.records)) {
        const { moneyCents, days, shiftPay } = stored.records;
        save.records.moneyCents = isCents(moneyCents) ? moneyCents : 0;
        save.records.days = isCents(days) ? days : 0;
        for (const [key, cents] of Object.entries(isRecord(shiftPay) ? shiftPay : {})) {
            if (isMinigameKey(key) && isCents(cents)) {
                save.records.shiftPay[key] = cents;
            }
        }
    }

    if (typeof stored.tips === 'number') {
        save.tips = stored.tips;
    }

    if (typeof stored.dayMinutes === 'number') {
        save.dayMinutes = stored.dayMinutes;
    }

    save.rentDueMinutes = typeof stored.rentDueMinutes === 'number'
        ? stored.rentDueMinutes
        : firstRentDue(save.dayMinutes, HOUSING);

    if (typeof stored.weeksPaid === 'number' && Number.isInteger(stored.weeksPaid) && stored.weeksPaid >= 0) {
        save.weeksPaid = stored.weeksPaid;
    }

    save.letterRead = stored.letterRead === true;
    save.riseLetterRead = stored.riseLetterRead === true;

    for (const [key, work] of Object.entries(isRecord(stored.today) ? stored.today : {})) {
        if (isMinigameKey(key) && isRecord(work) && typeof work.shifts === 'number' && typeof work.payCents === 'number') {
            save.today[key] = { shifts: work.shifts, payCents: work.payCents };
        }
    }

    save.toldSleepy = stored.toldSleepy === true;
    save.handymanPaid = stored.handymanPaid === true;

    const bill = stored.handymanBill;
    if (isRecord(bill) && isCents(bill.earnedCents) && isCents(bill.feeCents)) {
        save.handymanBill = { earnedCents: bill.earnedCents, feeCents: bill.feeCents };
    }

    if (typeof stored.candyLevel === 'number') {
        save.candyLevel = playerLevel(stored.candyLevel);
    }

    if (typeof stored.candyPerfects === 'number') {
        save.candyPerfects = savedPerfects(stored.candyPerfects);
    }

    if (typeof stored.scoopLevel === 'number') {
        save.scoopLevel = scoopPlayerLevel(stored.scoopLevel);
    }

    if (typeof stored.scoopGood === 'number') {
        save.scoopGood = savedGoodCones(stored.scoopGood);
    }

    if (typeof stored.noodleLevel === 'number') {
        save.noodleLevel = noodlePlayerLevel(stored.noodleLevel);
    }

    if (typeof stored.noodlePerfects === 'number') {
        save.noodlePerfects = savedPerfectBowls(stored.noodlePerfects);
    }

    if (typeof stored.breakfastLevel === 'number') {
        save.breakfastLevel = breakfastLevel(stored.breakfastLevel);
    }

    if (typeof stored.breakfastTips === 'number') {
        save.breakfastTips = savedTipsInARow(stored.breakfastTips);
    }

    if (typeof stored.sushiLevel === 'number') {
        save.sushiLevel = sushiPlayerLevel(stored.sushiLevel);
    }

    if (typeof stored.sushiPerfects === 'number') {
        save.sushiPerfects = savedPerfectRolls(stored.sushiPerfects);
    }

    if (typeof stored.pizzaLevel === 'number') {
        save.pizzaLevel = pizzaPlayerLevel(stored.pizzaLevel);
    }

    if (typeof stored.pizzaDelivered === 'number') {
        save.pizzaDelivered = savedDeliveries(stored.pizzaDelivered);
    }

    if (typeof stored.pipeLevel === 'number') {
        save.pipeLevel = pipePlayerLevel(stored.pipeLevel);
    }

    if (typeof stored.packLevel === 'number') {
        save.packLevel = packPlayerLevel(stored.packLevel);
    }

    // A save from before shops could be locked keeps every shop open.
    save.jobs = stored.jobs === undefined ? everyJob() : readJobs(stored.jobs);

    if (isPosition(stored.lastPosition)) {
        save.lastPosition = { x: stored.lastPosition.x, y: stored.lastPosition.y };
    }

    return save;
}

function readJobs(stored: unknown): Jobs {
    const jobs = noJobs();
    if (!isRecord(stored)) {
        return jobs;
    }

    for (const [job, record] of Object.entries(isRecord(stored.worked) ? stored.worked : {})) {
        if (isJobId(job) && isRecord(record) && typeof record.shifts === 'number' && typeof record.good === 'number') {
            jobs.worked[job] = { shifts: record.shifts, good: record.good };
        }
    }
    jobs.hired = Array.isArray(stored.hired) ? stored.hired.filter(isJobId) : [];

    return jobs;
}

function isCents(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isPosition(value: unknown): value is Position {
    return isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number';
}
