// Locked shops: what is open, and what a shopkeeper says. Each job the player works changes what the others say.
// A shop opens after a good shift at the one before it (src/data/unlocks.ts), and then stays open: a shop that
// came into the order later (Baba Louie's) does not lock the shops after it for a player who works there already.
// The shopkeeper of a newly open shop says the "hired" line once, followed by how to play; after that the shop uses
// its normal lines.
import { JOB_LINES, NEXT_SHOP_LINES, STOP_SCRIPTS } from '../data/dialogue.ts';
import type { StopId } from '../data/stops.ts';
import { GOOD_SHIFTS_TO_OPEN_NEXT, JOB_ORDER, type JobId } from '../data/unlocks.ts';

export interface JobRecord {
    // Shifts played to the end, and how many of them were good. An old save counts as good with no shifts.
    shifts: number;
    good: number;
}

export interface Jobs {
    worked: Partial<Record<JobId, JobRecord>>;
    // The shops whose "hired" line the player has heard.
    hired: JobId[];
}

export interface ShopTalk {
    open: boolean;
    // Whether these paragraphs start with the "hired" line, which is said only once.
    hiring: boolean;
    paragraphs: string[];
}

export function noJobs(): Jobs {
    return { worked: {}, hired: [] };
}

// Every shop open, with no story lines left: for a save from before shops could be locked.
export function everyJob(): Jobs {
    const worked: Jobs['worked'] = {};
    for (const job of JOB_ORDER) {
        worked[job] = { shifts: 0, good: GOOD_SHIFTS_TO_OPEN_NEXT };
    }

    return { worked, hired: JOB_ORDER.slice(1) };
}

export function isJobId(value: unknown): value is JobId {
    return JOB_ORDER.includes(value as JobId);
}

export function addShift(jobs: Jobs, job: JobId, good: boolean): Jobs {
    const before = jobs.worked[job] ?? { shifts: 0, good: 0 };
    const after = { shifts: before.shifts + 1, good: before.good + (good ? 1 : 0) };

    return { ...jobs, worked: { ...jobs.worked, [job]: after } };
}

export function markHired(jobs: Jobs, job: JobId): Jobs {
    return jobs.hired.includes(job) ? jobs : { ...jobs, hired: [...jobs.hired, job] };
}

function hasWorked(jobs: Jobs, job: JobId): boolean {
    return (jobs.worked[job]?.shifts ?? 0) > 0;
}

export function isOpen(jobs: Jobs, stopId: StopId): boolean {
    if (!isJobId(stopId) || stopId === JOB_ORDER[0] || jobs.hired.includes(stopId) || hasWorked(jobs, stopId)) {
        return true;
    }

    return (jobs.worked[JOB_ORDER[JOB_ORDER.indexOf(stopId) - 1]]?.good ?? 0) >= GOOD_SHIFTS_TO_OPEN_NEXT;
}

// What the shopkeeper of a playable stop says. `playedBefore` picks between how to play and "want another shift?".
export function shopTalk(jobs: Jobs, stopId: StopId, playedBefore: boolean): ShopTalk {
    const script = STOP_SCRIPTS[stopId];
    if (script.kind === 'stub') {
        return { open: false, hiring: false, paragraphs: script.text };
    }

    const worked = isJobId(stopId) && hasWorked(jobs, stopId);
    const normal = playedBefore || worked ? script.again : script.intro;
    if (!isJobId(stopId) || stopId === 'soco') {
        return { open: true, hiring: false, paragraphs: normal };
    }

    const lines = JOB_LINES[stopId];
    if (!isOpen(jobs, stopId)) {
        // The latest shop in the order that the player has worked at decides the line.
        const latest = JOB_ORDER.filter((job) => hasWorked(jobs, job) && lines.lockedAfter[job]).at(-1);
        return { open: false, hiring: false, paragraphs: [(latest && lines.lockedAfter[latest]) ?? lines.locked] };
    }
    if (!jobs.hired.includes(stopId)) {
        return { open: true, hiring: true, paragraphs: [lines.hired, ...normal] };
    }

    return { open: true, hiring: false, paragraphs: normal };
}

// What the shopkeeper says after a finished shift that points to the next shop, or null for the shop's normal lines:
// once the next shop has hired the player, and at the last shop.
export function nextShopTalk(jobs: Jobs, job: JobId, good: boolean): string[] | null {
    const next = JOB_ORDER[JOB_ORDER.indexOf(job) + 1];
    if (job === 'bizen' || jobs.hired.includes(next) || hasWorked(jobs, next)) {
        return null;
    }

    return NEXT_SHOP_LINES[job][good ? 'good' : 'bad'];
}
