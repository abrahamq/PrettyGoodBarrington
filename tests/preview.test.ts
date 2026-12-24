// Checks that only pull request previews open every shop.
import { describe, expect, it } from 'vitest';
import { JOB_ORDER } from '../src/data/unlocks.ts';
import { isPreviewSite, openEveryShop } from '../src/logic/preview.ts';
import { weekdayName } from '../src/logic/clock.ts';
import { newSave } from '../src/state/save.ts';
import { previewSave } from '../src/state/session.ts';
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

describe('previewSave', () => {
    it('starts on the day in the address, with that week\'s rent still ahead', () => {
        const save = previewSave(newSave(), '?day=sat');

        expect([weekdayName(save.dayMinutes), save.dayMinutes % 1440]).toEqual(['SAT', 540]);
        expect(weekdayName(save.rentDueMinutes - 1)).toBe('SUN');
        expect(save.rentDueMinutes).toBeGreaterThan(save.dayMinutes);
    });

    it('starts on the Monday of the week in the address, with the rents before it paid', () => {
        const save = previewSave(newSave(), '?week=3');

        expect(save).toMatchObject({ dayMinutes: 16 * 1440 + 540, rentDueMinutes: 23 * 1440, weeksPaid: 2, letterRead: true, riseLetterRead: false });
        expect(previewSave({ ...save, dayMinutes: 18 * 1440 }, '?week=3').dayMinutes).toBe(18 * 1440);
        expect(weekdayName(previewSave(newSave(), '?week=3&day=sun').dayMinutes)).toBe('SUN');
        expect(previewSave(newSave(), '?week=soon').weeksPaid).toBe(0);
    });

    it('leaves the day alone without one, with a wrong one, or when it is that day already', () => {
        const saturday = { ...previewSave(newSave(), '?day=sat'), dayMinutes: 7 * 1440 + 800 };

        expect(previewSave(newSave(), '').dayMinutes).toBe(newSave().dayMinutes);
        expect(previewSave(newSave(), '?day=someday').dayMinutes).toBe(newSave().dayMinutes);
        expect(previewSave(saturday, '?day=Saturday').dayMinutes).toBe(saturday.dayMinutes);
    });
});
