// Checks that only pull request previews open every shop.
import { describe, expect, it } from 'vitest';
import { JOB_ORDER } from '../src/data/unlocks.ts';
import { isPreviewSite, openEveryShop } from '../src/logic/preview.ts';
import { addShift, isOpen, noJobs } from '../src/logic/unlocks.ts';

describe('isPreviewSite', () => {
    it('knows a pull request preview by its address', () => {
        expect(isPreviewSite('pr-86-main-street-quest-leaderboard.main-street-quest-leaderboard.workers.dev')).toBe(true);
    });

    it('is false for every other address, so the real game stays locked', () => {
        for (const host of [
            'main-street-quest-leaderboard.main-street-quest-leaderboard.workers.dev', 'abrahamq.github.io', 'localhost', '192.168.18.44',
            'pr-86-game.example.com', ''
        ]) {
            expect(isPreviewSite(host), host).toBe(false);
        }
    });
});

describe('openEveryShop', () => {
    it('opens every shop and keeps the shifts already worked', () => {
        const jobs = openEveryShop(addShift(noJobs(), 'soco', false));

        expect(JOB_ORDER.every((job) => isOpen(jobs, job))).toBe(true);
        expect(jobs.worked.soco?.shifts).toBe(1);
        expect(jobs.worked.bizen?.shifts).toBe(0);
    });
});
