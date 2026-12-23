// How many customers are New Yorkers. Every shop with a minigame uses these odds, at every level.
export type DayKind = 'weekday' | 'weekend';

// The weekend is Friday to Sunday (`dayKind` in src/logic/day.ts).
export const NEW_YORKER_CHANCE: Record<DayKind, number> = { weekday: 1 / 10, weekend: 1 / 3 };
