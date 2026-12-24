// Checks which shops are open, and what a shopkeeper says as the player works their way up Main Street.
import { describe, expect, it } from 'vitest';
import { JOB_LINES, STOP_SCRIPTS } from '../src/data/dialogue.ts';
import type { StopId } from '../src/data/stops.ts';
import { JOB_ORDER, type JobId } from '../src/data/unlocks.ts';
import { addShift, everyJob, isOpen, markHired, noJobs, shopTalk, type Jobs } from '../src/logic/unlocks.ts';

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

const twoSoco = worked(['soco', true], ['soco', true]);
const twoCocos = addShift(addShift(markHired(twoSoco, 'cocos'), 'cocos', true), 'cocos', true);
const twoSteam = addShift(addShift(markHired(twoCocos, 'steam'), 'steam', true), 'steam', true);
const twoBaba = addShift(addShift(markHired(twoSteam, 'baba'), 'baba', true), 'baba', true);
const twoGbeats = addShift(addShift(markHired(twoBaba, 'gbeats'), 'gbeats', true), 'gbeats', true);

describe('isOpen', () => {
    it('starts with only the first shop and the Mahaiwe open', () => {
        expect(JOB_ORDER.filter((job) => isOpen(noJobs(), job))).toEqual(['soco']);
        expect(isOpen(noJobs(), 'mahaiwe')).toBe(true);
    });

    it('opens the next shop after two good shifts, not always in a row', () => {
        expect(isOpen(worked(['soco', true], ['soco', false]), 'cocos')).toBe(false);
        expect(isOpen(worked(['soco', true], ['soco', false], ['soco', true]), 'cocos')).toBe(true);
        expect(isOpen(twoSoco, 'steam')).toBe(false);
        expect(isOpen(twoCocos, 'steam')).toBe(true);
        expect(isOpen(twoSteam, 'baba')).toBe(true);
        expect(isOpen(twoSteam, 'gbeats')).toBe(false);
        expect(isOpen(twoBaba, 'gbeats')).toBe(true);
        expect(isOpen(twoBaba, 'bizen')).toBe(false);
        expect(isOpen(twoGbeats, 'bizen')).toBe(true);
    });

    it("keeps a shop open for a player who got in before Baba Louie's joined the order", () => {
        const hiredAtGbeats = markHired(twoSteam, 'gbeats');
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

        const bagged = addShift(twoSoco, 'cocos', false);
        expect(says(bagged, 'steam')).toEqual([JOB_LINES.steam.lockedAfter.soco]);
        expect(says(bagged, 'gbeats')).toEqual([JOB_LINES.gbeats.lockedAfter.cocos]);
    });

    it('gives the sushi chef a "no" for each shop before his', () => {
        const { lockedAfter, hired } = JOB_LINES.bizen;
        expect(says(twoSoco, 'bizen')).toEqual([lockedAfter.soco]);
        expect(says(twoCocos, 'bizen')).toEqual([lockedAfter.cocos]);
        expect(says(twoSteam, 'bizen')).toEqual([lockedAfter.steam]);
        expect(says(twoBaba, 'bizen')).toEqual([lockedAfter.baba]);
        expect(says(addShift(twoBaba, 'gbeats', true), 'bizen')).toEqual([lockedAfter.gbeats]);
        expect(says(twoGbeats, 'bizen')).toEqual([hired, ...script('bizen').intro]);
    });

    it('hires the player once, then explains the game until they finish a shift, then uses the normal line', () => {
        expect(shopTalk(twoSoco, 'cocos', false))
            .toEqual({ open: true, hiring: true, paragraphs: [JOB_LINES.cocos.hired, ...script('cocos').intro] });

        const hired = markHired(twoSoco, 'cocos');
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
