// The shape of a day, in minutes after midnight, and what passing out costs. The rules are in src/logic/day.ts.
export const DAY = {
    wakeUp: 9 * 60,
    // The "zzz..." bubble shows over the player, once a night.
    sleepy: 22 * 60,
    // A minigame can only start if it ends by now, so the player has time to walk home.
    lastFinish: 22 * 60 + 30,
    // Still out on the street: the player passes out.
    passOut: 23 * 60,
    // The night is over: a clock between midnight and now still counts as last night.
    nightEnds: 6 * 60,
    // The share of the day's pay that passing out costs.
    passOutShare: 0.25
} as const;
