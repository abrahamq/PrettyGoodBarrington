// The days that some people and vehicles are in town, by their sprite key. Anyone not listed here is out every day.
// The names are the ones that weekdayName gives (src/logic/clock.ts).
export type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

const DAYS_IN_TOWN: Record<string, readonly Weekday[]> = {
    'npc-handyman': ['TUE', 'THU'],
    'npc-jack': ['MON', 'WED', 'FRI'],
    'npc-jacob': ['MON', 'TUE'],
    'npc-candice': ['WED', 'SUN'],
    'npc-meghan': ['FRI', 'SAT'],
    'npc-abraham': ['FRI', 'SAT'],
    'npc-chris': ['SAT'],
    // At the weekend the junk truck takes the blue car's place, and a red car parks in front of Coco's.
    'car-blue': ['MON', 'TUE', 'WED', 'THU', 'FRI'],
    'junk-truck': ['SAT', 'SUN'],
    'npc-junkman': ['SAT', 'SUN'],
    'car-red': ['SAT', 'SUN']
};

export function isInTown(key: string, weekday: string): boolean {
    const days: readonly string[] | undefined = DAYS_IN_TOWN[key];

    return days === undefined || days.includes(weekday);
}
