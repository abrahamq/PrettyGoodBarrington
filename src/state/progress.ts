// Applies a finished minigame to the save: the best score only goes up, and a score of 0 (for example, from
// quitting) is not recorded. Minigames hand their result back to the Overworld as { stopId, passed, score }.
// Pay does not travel in a result: a minigame banks it when its shift ends or the player quits (bankPay in
// session.ts), so a PLAY AGAIN keeps it.
import { isSideGameId, type SideGameId } from '../data/sideGames.ts';
import type { MinigameKey } from '../data/shiftTimes.ts';
import { STOPS, type StopId } from '../data/stops.ts';
import { breakfastLevel, savedTipsInARow } from '../logic/breakfast.ts';
import { HOUSING } from '../data/housing.ts';
import { playerLevel, savedPerfects } from '../logic/candyShop.ts';
import { nextMorning, passOutCost } from '../logic/day.ts';
import { pizzaPlayerLevel, savedDeliveries } from '../logic/doggonePizza.ts';
import { noodlePlayerLevel, savedPerfectBowls } from '../logic/noodleShop.ts';
import { packPlayerLevel } from '../logic/packTruck.ts';
import { pipePlayerLevel } from '../logic/pipeBurst.ts';
import { settleRent, type RentSettlement } from '../logic/rent.ts';
import { savedGoodCones, scoopPlayerLevel } from '../logic/scoopShift.ts';
import { savedPerfectRolls, sushiPlayerLevel } from '../logic/sushiBar.ts';
import { addShift, isJobId } from '../logic/unlocks.ts';
import { newSave, type DayWork, type SaveData } from './save.ts';
import { isRecord } from './storage.ts';

export interface MinigameResult {
    stopId: StopId;
    passed: boolean;
    score: number;
    // Scoop Stack and Breakfast Rush: true for a shift played to the end, not a quit. With `passed`, it counts as a good shift.
    finished?: boolean;
    // Scoop Stack only: the player's level at the end of the shift, and the good cones so far toward the next one,
    // kept for the next visit.
    scoopLevel?: number;
    scoopGood?: number;
    // Breakfast Rush only: the same, with the tipped plates in a row so far.
    breakfastLevel?: number;
    breakfastTips?: number;
    // Breakfast Rush only: an earlier shift of the same visit (PLAY AGAIN) was good, so the shopkeeper still says so.
    goodEarlier?: boolean;
}

export function applyResult(save: SaveData, result: MinigameResult): SaveData {
    const best = save.bestScores[result.stopId] ?? 0;
    const bestScores = result.score > best ? { ...save.bestScores, [result.stopId]: result.score } : save.bestScores;

    return {
        ...save,
        bestScores,
        scoopLevel: result.scoopLevel === undefined ? save.scoopLevel : scoopPlayerLevel(result.scoopLevel),
        scoopGood: result.scoopGood === undefined ? save.scoopGood : savedGoodCones(result.scoopGood),
        breakfastLevel: result.breakfastLevel === undefined ? save.breakfastLevel : breakfastLevel(result.breakfastLevel),
        breakfastTips: result.breakfastTips === undefined ? save.breakfastTips : savedTipsInARow(result.breakfastTips),
        jobs: result.finished && isJobId(result.stopId) ? addShift(save.jobs, result.stopId, result.passed) : save.jobs
    };
}

// A side game (src/data/sideGames.ts) hands back { sideGameId, passed, score }. Its best score is kept, and a 0 is
// not recorded. Burst Pipe and Pack the Truck also hand back a level.
export interface SideGameResult {
    sideGameId: SideGameId;
    passed: boolean;
    score: number;
    // What the round paid, for the line after it.
    payCents: number;
    // Burst Pipe only: the level for the handyman's next visit. A quit leaves it out.
    pipeLevel?: number;
    // The same for Pack the Truck.
    packLevel?: number;
}

export function applySideGameResult(save: SaveData, result: SideGameResult): SaveData {
    const best = save.sideBests[result.sideGameId] ?? 0;

    return {
        ...save,
        sideBests: result.score > best ? { ...save.sideBests, [result.sideGameId]: result.score } : save.sideBests,
        pipeLevel: result.pipeLevel === undefined ? save.pipeLevel : pipePlayerLevel(result.pipeLevel),
        packLevel: result.packLevel === undefined ? save.packLevel : packPlayerLevel(result.packLevel)
    };
}

export function isSideGameResult(value: unknown): value is SideGameResult {
    return isRecord(value)
        && isSideGameId(value.sideGameId)
        && typeof value.passed === 'boolean'
        && typeof value.score === 'number'
        && typeof value.payCents === 'number'
        && (value.pipeLevel === undefined || typeof value.pipeLevel === 'number')
        && (value.packLevel === undefined || typeof value.packLevel === 'number');
}

// Coco's Candy Shop hands back { level, perfects, payCents, finished, good }. The level and the perfect bags toward
// the next one are kept for the next visit; the pay is here for the candy maker's line.
export interface CandyShopResult {
    level: number;
    perfects: number;
    payCents: number;
    // False when the player quit before the end of the shift.
    finished: boolean;
    // Whether the shift was good enough to count toward opening the next shop.
    good: boolean;
}

export function applyCandyShopResult(save: SaveData, result: CandyShopResult): SaveData {
    return {
        ...save,
        candyLevel: playerLevel(result.level),
        candyPerfects: savedPerfects(result.perfects),
        jobs: result.finished ? addShift(save.jobs, 'cocos', result.good) : save.jobs
    };
}

export function isCandyShopResult(value: unknown): value is CandyShopResult {
    return isRecord(value)
        && typeof value.level === 'number'
        && typeof value.perfects === 'number'
        && typeof value.payCents === 'number'
        && typeof value.finished === 'boolean'
        && typeof value.good === 'boolean';
}

// Steam hands back { level, perfects, payCents, finished, good }. The level and the perfect bowls toward the next one are
// kept for the next visit; the pay is here for the noodle cook's line.
export interface NoodleShopResult {
    level: number;
    perfects: number;
    payCents: number;
    // False when the player quit before the end of the shift.
    finished: boolean;
    // Whether the shift was good enough to count toward opening the next shop.
    good: boolean;
}

export function applyNoodleShopResult(save: SaveData, result: NoodleShopResult): SaveData {
    return {
        ...save,
        noodleLevel: noodlePlayerLevel(result.level),
        noodlePerfects: savedPerfectBowls(result.perfects),
        jobs: result.finished ? addShift(save.jobs, 'steam', result.good) : save.jobs
    };
}

export function isNoodleShopResult(value: unknown): value is NoodleShopResult {
    return isCandyShopResult(value);
}

// Baba Louie's hands back the same as Steam. `perfects` is the pizzas delivered so far toward the next level.
export type PizzaShopResult = NoodleShopResult;

export function applyPizzaShopResult(save: SaveData, result: PizzaShopResult): SaveData {
    return {
        ...save,
        pizzaLevel: pizzaPlayerLevel(result.level),
        pizzaDelivered: savedDeliveries(result.perfects),
        jobs: result.finished ? addShift(save.jobs, 'baba', result.good) : save.jobs
    };
}

export function isPizzaShopResult(value: unknown): value is PizzaShopResult {
    return isCandyShopResult(value);
}

// Bizen hands back { level, perfects, payCents, finished }: the same as Steam, without `good`, because no shop opens
// after it.
export interface SushiBarResult {
    level: number;
    perfects: number;
    payCents: number;
    // False when the player quit before the end of the shift.
    finished: boolean;
}

export function applySushiBarResult(save: SaveData, result: SushiBarResult): SaveData {
    return {
        ...save,
        sushiLevel: sushiPlayerLevel(result.level),
        sushiPerfects: savedPerfectRolls(result.perfects),
        jobs: result.finished ? addShift(save.jobs, 'bizen', true) : save.jobs
    };
}

export function isSushiBarResult(value: unknown): value is SushiBarResult {
    return isRecord(value)
        && typeof value.level === 'number'
        && typeof value.perfects === 'number'
        && typeof value.payCents === 'number'
        && typeof value.finished === 'boolean';
}

// A shift's pay goes to the player's money, to the minigame's line on the end-of-day screen, and to the player's records.
export function addPay(save: SaveData, minigame: MinigameKey, cents: number): SaveData {
    if (cents <= 0) {
        return save;
    }

    const tips = save.tips + cents;
    const { records } = save;
    return {
        ...save,
        tips,
        today: addWork(save, minigame, { shifts: 0, payCents: cents }),
        records: {
            ...records,
            moneyCents: Math.max(records.moneyCents, tips),
            shiftPay: { ...records.shiftPay, [minigame]: Math.max(records.shiftPay[minigame] ?? 0, cents) }
        }
    };
}

// The day that ends now counts, also when it ends in an eviction.
export function recordDays(save: SaveData, days: number): SaveData {
    return { ...save, records: { ...save.records, days: Math.max(save.records.days, days) } };
}

// Counts one more shift today, whether it was finished or not.
export function countShift(save: SaveData, minigame: MinigameKey): SaveData {
    return { ...save, today: addWork(save, minigame, { shifts: 1, payCents: 0 }) };
}

export function playedToday(save: SaveData, minigame: MinigameKey): boolean {
    return (save.today[minigame]?.shifts ?? 0) > 0;
}

function addWork(save: SaveData, minigame: MinigameKey, more: DayWork): SaveData['today'] {
    const { shifts, payCents } = save.today[minigame] ?? { shifts: 0, payCents: 0 };

    return { ...save.today, [minigame]: { shifts: shifts + more.shifts, payCents: payCents + more.payCents } };
}

export function dayPay(save: SaveData): number {
    return Object.values(save.today).reduce((sum, work) => sum + work.payCents, 0);
}

export function sleepUntilMorning(save: SaveData): SaveData {
    return { ...save, dayMinutes: nextMorning(save.dayMinutes), today: {} };
}

// The first night on the street: nothing is taken yet. The handyman's letter brings the bill in the morning.
export function passOutFirstTime(save: SaveData): SaveData {
    const earnedCents = dayPay(save);

    return { ...sleepUntilMorning(save), handymanBill: { earnedCents, feeCents: passOutCost(earnedCents) } };
}

// Pays that first bill, with what the player has if it is not enough.
export function payHandyman(save: SaveData): SaveData {
    return { ...save, tips: save.tips - Math.min(save.tips, save.handymanBill?.feeCents ?? 0), handymanBill: null, handymanPaid: true };
}

// Every later time, the handyman takes his share of the day's pay that same night.
export function passOut(save: SaveData): { save: SaveData; lostCents: number } {
    const lostCents = Math.min(save.tips, passOutCost(dayPay(save)));

    return { save: sleepUntilMorning({ ...save, tips: save.tips - lostCents }), lostCents };
}

export function payRent(save: SaveData): { outcome: RentSettlement['outcome']; save: SaveData } {
    const account = { moneyCents: save.tips, rentDueMinutes: save.rentDueMinutes, weeksPaid: save.weeksPaid };
    const settled = settleRent(account, save.dayMinutes, HOUSING);

    if (settled.outcome !== 'paid') {
        return { outcome: settled.outcome, save };
    }

    const { moneyCents, rentDueMinutes, weeksPaid } = settled.account;
    return { outcome: 'paid', save: { ...save, tips: moneyCents, rentDueMinutes, weeksPaid } };
}

// Back to the first Monday morning with no money and no bill. Everything the player has learned stays: levels, jobs, best scores, records.
export function startOverAfterEviction(save: SaveData): SaveData {
    const { tips, dayMinutes, today, rentDueMinutes, weeksPaid, letterRead, riseLetterRead, handymanBill, lastPosition } = newSave(save.character);

    return { ...save, tips, dayMinutes, today, rentDueMinutes, weeksPaid, letterRead, riseLetterRead, handymanBill, lastPosition };
}

export function isStopId(value: unknown): value is StopId {
    return STOPS.some((stop) => stop.id === value);
}

export function isMinigameResult(value: unknown): value is MinigameResult {
    return isRecord(value)
        && isStopId(value.stopId)
        && typeof value.passed === 'boolean'
        && typeof value.score === 'number'
        && (value.scoopLevel === undefined || typeof value.scoopLevel === 'number')
        && (value.finished === undefined || typeof value.finished === 'boolean')
        && (value.scoopGood === undefined || typeof value.scoopGood === 'number')
        && (value.breakfastLevel === undefined || typeof value.breakfastLevel === 'number')
        && (value.goodEarlier === undefined || typeof value.goodEarlier === 'boolean')
        && (value.breakfastTips === undefined || typeof value.breakfastTips === 'number');
}
