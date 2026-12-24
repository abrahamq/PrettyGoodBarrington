// Which shops start locked, and what opens them. The shopkeepers' lines about it are in src/data/dialogue.ts and
// the rules in src/logic/unlocks.ts.
import type { StopId } from './stops.ts';

// The shops in the order they open. The first is open from the start, and a good shift at each one opens the next.
// A stop that is not here (the Mahaiwe) is always open.
export const JOB_ORDER = ['soco', 'cocos', 'steam', 'baba', 'gbeats', 'bizen'] as const satisfies readonly StopId[];

export type JobId = (typeof JOB_ORDER)[number];

export const GOOD_SHIFTS_TO_OPEN_NEXT = 1;
