// Checks the end of a day: what the end-of-day screen shows, and the save the player wakes up with.
import { describe, expect, it } from 'vitest';
import { addShift, noJobs } from '../src/logic/unlocks.ts';
import { endDay } from '../src/state/night.ts';
import { addPay, countShift, payHandyman } from '../src/state/progress.ts';
import { newSave, type SaveData } from '../src/state/save.ts';

const RENT = 20_000;
const at = (day: number, hours: number) => day * 1440 + hours * 60;
const [MONDAY, SATURDAY, SUNDAY] = [2, 7, 8];

function dayWith(day: number, money: number): SaveData {
    let save: SaveData = { ...newSave(), letterRead: true, tips: money, dayMinutes: at(day, 22) };
    save = countShift(addPay(save, 'ScoopStack', 1000), 'ScoopStack');
    save = countShift(addPay(save, 'ScoopStack', 1500), 'ScoopStack');

    return countShift(save, 'HedgeTrim');
}

describe('endDay', () => {
    it('lists each business with its shifts and pay, and locks the ones that are not open', () => {
        const { report } = endDay(dayWith(MONDAY, 700), false, RENT);

        expect(report.weekday).toBe('MONDAY');
        expect(report.shops.map((line) => [line.name, line.shifts, line.payCents, line.locked])).toEqual([
            ['SOCO', 2, 2500, false], ["COCO'S", 0, 0, true], ['STEAM', 0, 0, true], ["BABA LOUIE'S", 0, 0, true],
            ['GB EATS', 0, 0, true], ['BIZEN', 0, 0, true]
        ]);
        expect(report.extras.map((line) => [line.name, line.shifts])).toEqual([['GB BUSH', 1], ['MAHAIWE', 0]]);
        expect([report.openingCents, report.lostCents, report.closingCents]).toEqual([700, 0, 3200]);
    });

    it('gives the side jobs one line, for whoever is in town that day', () => {
        const week = Array.from({ length: 7 }, (_unused, i) =>
            endDay(dayWith(MONDAY + i, 0), false, RENT).report.extras.map((line) => line.name));
        const [bush, pipe, junk] = [['GB BUSH', 'MAHAIWE'], ['BURST PIPE', 'MAHAIWE'], ['JUNK TRUCK', 'MAHAIWE']];

        expect(week).toEqual([bush, pipe, bush, pipe, bush, junk, junk]);
    });

    it("lists Baba Louie's with the shops, after Steam", () => {
        const worked = countShift(addPay(dayWith(MONDAY, 0), 'DoggonePizza', 450), 'DoggonePizza');

        expect(endDay(worked, false, RENT).report.shops[3]).toMatchObject({ name: "BABA LOUIE'S", shifts: 1, payCents: 450 });
    });

    it('shows a shop as open on the night it opens', () => {
        const jobs = addShift(addShift(noJobs(), 'soco', true), 'soco', true);

        expect(endDay({ ...dayWith(MONDAY, 0), jobs }, false, RENT).report.shops[1].locked).toBe(false);
    });

    it('counts the days to Sunday', () => {
        expect(endDay(dayWith(MONDAY, 0), false, RENT).report.rent).toEqual({ kind: 'later', days: 6 });
        expect(endDay(dayWith(SATURDAY, 0), false, RENT).report.rent).toEqual({ kind: 'later', days: 1 });
    });

    it('wakes the player up the next morning with an empty day', () => {
        expect(endDay(dayWith(MONDAY, 700), false, RENT).save).toMatchObject({ dayMinutes: at(MONDAY + 1, 9), tips: 3200, today: {} });
    });

    it('takes a quarter of the day\'s pay when the player passed out, after the first time', () => {
        const { report, save } = endDay({ ...dayWith(MONDAY, 700), handymanPaid: true }, true, RENT);

        expect([report.lostCents, report.closingCents, save.tips]).toEqual([625, 2575, 2575]);
    });

    it('takes nothing on the first night on the street, and leaves the bill for the morning', () => {
        const { report, save } = endDay(dayWith(MONDAY, 700), true, RENT);

        expect([report.lostCents, report.closingCents, save.tips]).toEqual([0, 3200, 3200]);
        expect(save).toMatchObject({ handymanBill: { earnedCents: 2500, feeCents: 625 }, handymanPaid: false });
        expect(payHandyman(save)).toMatchObject({ tips: 2575, handymanBill: null, handymanPaid: true });
    });

    it('takes the rent before the first bill, which never takes more than the player has left', () => {
        const { report, save } = endDay(dayWith(SUNDAY, 17_600), true, RENT);

        expect(report.rent.kind).toBe('paid');
        expect([save.tips, payHandyman(save).tips]).toEqual([100, 0]);
    });

    it('drops the first bill at an eviction, so the letter still comes the next time', () => {
        expect(endDay(dayWith(SUNDAY, 0), true, RENT).save).toMatchObject({ handymanBill: null, handymanPaid: false });
    });

    it('takes the rent on Sunday night, and counts to the next Sunday after that', () => {
        const { report, save } = endDay(dayWith(SUNDAY, 40_000), false, RENT);

        expect(report).toMatchObject({ rent: { kind: 'paid' }, rentCents: RENT, closingCents: 42_500 });
        expect(save).toMatchObject({ tips: 22_500, weeksPaid: 1, dayMinutes: at(9, 9) });
        expect(endDay({ ...save, dayMinutes: at(9, 22) }, false, RENT).report.rent).toEqual({ kind: 'later', days: 6 });
    });

    it('charges $250 on the third Sunday, and goes back to $200 with both letters after an eviction', () => {
        const third = { ...dayWith(SUNDAY, 30_000), weeksPaid: 2, riseLetterRead: true };
        expect(endDay(third, false, 25_000).report).toMatchObject({ rent: { kind: 'paid' }, rentCents: 25_000 });

        const { report, save } = endDay({ ...third, tips: 24_999 }, false, 25_000);
        expect(report.rent.kind).toBe('evicted');
        expect(save).toMatchObject({ weeksPaid: 0, letterRead: false, riseLetterRead: false });
    });

    it('evicts a player who is short on Sunday night, and passing out can be what makes them short', () => {
        expect(endDay(dayWith(SUNDAY, 15_000), false, RENT).report.rent.kind).toBe('evicted');
        expect(endDay(dayWith(SUNDAY, 17_500), false, RENT).report.rent.kind).toBe('paid');

        const { report, save } = endDay({ ...dayWith(SUNDAY, 17_500), candyLevel: 3, handymanPaid: true }, true, RENT);
        expect(report.rent.kind).toBe('evicted');
        expect(save).toMatchObject({ tips: 0, today: {}, letterRead: false, lastPosition: null, dayMinutes: at(MONDAY, 9), candyLevel: 3 });
    });

    it('counts the days this run lasted, and keeps the longest one after an eviction', () => {
        const first = endDay(dayWith(MONDAY, 0), false, RENT);
        expect([first.report.daysLasted, first.save.records.days]).toEqual([1, 1]);

        const evicted = endDay(dayWith(SUNDAY, 0), true, RENT);
        expect([evicted.report.daysLasted, evicted.save.records.days]).toEqual([7, 7]);
        expect(endDay({ ...dayWith(MONDAY, 0), records: evicted.save.records }, false, RENT).save.records.days).toBe(7);
    });

    it('still belongs to the day before when it is past midnight', () => {
        expect(endDay({ ...dayWith(MONDAY, 0), dayMinutes: at(MONDAY + 1, 1) }, true, RENT).report)
            .toMatchObject({ weekday: 'MONDAY', rent: { kind: 'later', days: 6 } });
    });
});
