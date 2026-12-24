// The days that some people are in town, by their sprite key. Anyone not listed here is out every day.
// The names are the ones that weekdayName gives (src/logic/clock.ts).
export type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

const DAYS_IN_TOWN: Record<string, readonly Weekday[]> = {
    'npc-handyman': ['TUE', 'THU'],
    'npc-jack': ['MON', 'WED', 'FRI'],
    'npc-jacob': ['MON', 'TUE'],
    'npc-candice': ['WED', 'SUN'],
    'npc-meghan': ['FRI', 'SAT'],
    'npc-abraham': ['FRI', 'SAT'],
    'npc-chris': ['SAT']
};

export function isInTown(npc: string, weekday: string): boolean {
    const days: readonly string[] | undefined = DAYS_IN_TOWN[npc];

    return days === undefined || days.includes(weekday);
}
