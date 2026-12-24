// Pull request previews (.github/workflows/preview.yml) open every shop, so a change can be tried on a phone without
// working up to it first. The real site is never at such an address, and its shops stay locked.
import { GOOD_SHIFTS_TO_OPEN_NEXT, JOB_ORDER } from '../data/unlocks.ts';
import type { Jobs } from './unlocks.ts';

export function isPreviewSite(hostname: string): boolean {
    return /^pr-\d+-[a-z0-9-]+\.[a-z0-9.-]+\.workers\.dev$/.test(hostname);
}

// Every shop open and hiring done. Shifts already worked still count, and a shop not worked at yet still gives its
// first-shift lesson.
export function openEveryShop(jobs: Jobs): Jobs {
    const worked = { ...jobs.worked };
    for (const job of JOB_ORDER) {
        const { shifts, good } = worked[job] ?? { shifts: 0, good: 0 };
        worked[job] = { shifts, good: Math.max(good, GOOD_SHIFTS_TO_OPEN_NEXT) };
    }

    return { worked, hired: JOB_ORDER.slice(1) };
}
