// How many customers are New Yorkers. Every shop with a minigame uses these odds.
export type DayKind = 'weekday' | 'weekend';

// The weekend is Friday to Sunday (`dayKind` in src/logic/day.ts). A player at a shop's top level gets more
// New Yorkers there on the weekend.
export const NEW_YORKER_CHANCE = { weekday: 1 / 10, weekend: 1 / 5, weekendAtTopLevel: 1 / 3 };

export function newYorkerChance(day: DayKind, atTopLevel: boolean): number {
    if (day === 'weekday') {
        return NEW_YORKER_CHANCE.weekday;
    }
    return atTopLevel ? NEW_YORKER_CHANCE.weekendAtTopLevel : NEW_YORKER_CHANCE.weekend;
}
