// Checks which shops are open, and what a shopkeeper says as the player works their way up Main Street.
import { describe, expect, it } from 'vitest';
import { JOB_LINES, NEXT_SHOP_LINES, STOP_SCRIPTS } from '../src/data/dialogue.ts';
import type { StopId } from '../src/data/stops.ts';
import { JOB_ORDER, type JobId } from '../src/data/unlocks.ts';
import { addShift, everyJob, isOpen, markHired, nextShopTalk, noJobs, shopTalk, type Jobs } from '../src/logic/unlocks.ts';

function worked(...shifts: [JobId, boolean][]): Jobs {
    return shifts.reduce((jobs, [job, good]) => addShift(jobs, job, good), noJobs());
}

function script(stopId: StopId): { intro: string[]; again: string[] } {
    const found = STOP_SCRIPTS[stopId];
    if (found.kind === 'stub') {
        throw new Error(`${stopId} has no minigame`);
    }

    return found;
}

const says = (jobs: Jobs, stopId: StopId): string[] => shopTalk(jobs, stopId, false).paragraphs;

const goodSoco = worked(['soco', true]);
const goodCocos = addShift(markHired(goodSoco, 'cocos'), 'cocos', true);
const goodSteam = addShift(markHired(goodCocos, 'steam'), 'steam', true);
const goodBaba = addShift(markHired(goodSteam, 'baba'), 'baba', true);
const goodGbeats = addShift(markHired(goodBaba, 'gbeats'), 'gbeats', true);

describe('isOpen', () => {
    it('starts with only the first shop and the Mahaiwe open', () => {
        expect(JOB_ORDER.filter((job) => isOpen(noJobs(), job))).toEqual(['soco']);
        expect(isOpen(noJobs(), 'mahaiwe')).toBe(true);
    });

    it('opens the next shop after one good shift', () => {
        expect(isOpen(worked(['soco', false], ['soco', false]), 'cocos')).toBe(false);
        expect(isOpen(worked(['soco', false], ['soco', true]), 'cocos')).toBe(true);
        expect(isOpen(goodSoco, 'steam')).toBe(false);
        expect(isOpen(goodCocos, 'steam')).toBe(true);
        expect(isOpen(goodSteam, 'baba')).toBe(true);
        expect(isOpen(goodSteam, 'gbeats')).toBe(false);
        expect(isOpen(goodBaba, 'gbeats')).toBe(true);
        expect(isOpen(goodBaba, 'bizen')).toBe(false);
        expect(isOpen(goodGbeats, 'bizen')).toBe(true);
    });

    it("keeps a shop open for a player who got in before Baba Louie's joined the order", () => {
        const hiredAtGbeats = markHired(goodSteam, 'gbeats');
        const workedAtGbeats = addShift(hiredAtGbeats, 'gbeats', false);

        expect(isOpen(hiredAtGbeats, 'gbeats')).toBe(true);
        expect(isOpen(workedAtGbeats, 'gbeats')).toBe(true);
        expect(shopTalk(workedAtGbeats, 'gbeats', true).paragraphs).toEqual(script('gbeats').again);
    });
});

describe('shopTalk', () => {
    it('turns away a player who has never worked', () => {
        for (const job of ['cocos', 'steam', 'baba', 'gbeats', 'bizen'] as const) {
            expect(shopTalk(noJobs(), job, false)).toEqual({ open: false, hiring: false, paragraphs: [JOB_LINES[job].locked] });
        }
    });

    it('changes the "no" after the first shift at each shop, good or not', () => {
        const scooped = worked(['soco', false]);
        expect(says(scooped, 'cocos')).toEqual([JOB_LINES.cocos.locked]);
        expect(says(scooped, 'steam')).toEqual([JOB_LINES.steam.lockedAfter.soco]);
        expect(says(scooped, 'gbeats')).toEqual([JOB_LINES.gbeats.lockedAfter.soco]);

        const bagged = addShift(goodSoco, 'cocos', false);
        expect(says(bagged, 'steam')).toEqual([JOB_LINES.steam.lockedAfter.soco]);
        expect(says(bagged, 'gbeats')).toEqual([JOB_LINES.gbeats.lockedAfter.cocos]);
    });

    it('gives the sushi chef a "no" for each shop before his', () => {
        const { lockedAfter, hired } = JOB_LINES.bizen;
        expect(says(goodSoco, 'bizen')).toEqual([lockedAfter.soco]);
        expect(says(goodCocos, 'bizen')).toEqual([lockedAfter.cocos]);
        expect(says(goodSteam, 'bizen')).toEqual([lockedAfter.steam]);
        expect(says(goodBaba, 'bizen')).toEqual([lockedAfter.baba]);
        expect(says(addShift(goodBaba, 'gbeats', false), 'bizen')).toEqual([lockedAfter.gbeats]);
        expect(says(goodGbeats, 'bizen')).toEqual([hired, ...script('bizen').intro]);
    });

    it('hires the player once, then explains the game until they finish a shift, then uses the normal line', () => {
        expect(shopTalk(goodSoco, 'cocos', false))
            .toEqual({ open: true, hiring: true, paragraphs: [JOB_LINES.cocos.hired, ...script('cocos').intro] });

        const hired = markHired(goodSoco, 'cocos');
        expect(says(hired, 'cocos')).toEqual(script('cocos').intro);
        expect(says(addShift(hired, 'cocos', false), 'cocos')).toEqual(script('cocos').again);
    });

    it('uses only normal lines in a save from before shops could be locked', () => {
        for (const job of JOB_ORDER) {
            expect(says(everyJob(), job)).toEqual(script(job).intro);
            expect(shopTalk(everyJob(), job, true).paragraphs).toEqual(script(job).again);
        }
    });
});

describe('nextShopTalk', () => {
    it('points to the next shop until it has hired the player', () => {
        for (const [i, job] of JOB_ORDER.entries()) {
            if (job === 'bizen') {
                continue;
            }
            const jobs = addShift(noJobs(), job, true);
            expect(nextShopTalk(jobs, job, true)).toEqual(NEXT_SHOP_LINES[job].good);
            expect(nextShopTalk(jobs, job, false)).toEqual(NEXT_SHOP_LINES[job].bad);
            expect(nextShopTalk(markHired(jobs, JOB_ORDER[i + 1]), job, true)).toBeNull();
            expect(nextShopTalk(addShift(jobs, JOB_ORDER[i + 1], false), job, true)).toBeNull();
        }
    });

    it('leaves the last shop, and a save from before shops could be locked, with the normal lines', () => {
        expect(nextShopTalk(goodGbeats, 'bizen', true)).toBeNull();
        expect(JOB_ORDER.every((job) => nextShopTalk(everyJob(), job, true) === null)).toBe(true);
    });
});
