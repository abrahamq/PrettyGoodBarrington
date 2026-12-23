// The game time each minigame takes, in game minutes, by Phaser scene key. It is a flat amount: the same for a win, a
// loss, an early finish or a quit, however long the round lasted in real time. PLAY AGAIN is another shift.
const SHIFT_GAME_MINUTES = {
    ScoopStack: 60,
    CandyShop: 60,
    NoodleShop: 120,
    BreakfastRush: 180,
    CurtainCall: 60,
    HedgeTrim: 30
} as const;

export type MinigameKey = keyof typeof SHIFT_GAME_MINUTES;

export function isMinigameKey(value: string): value is MinigameKey {
    return value in SHIFT_GAME_MINUTES;
}

export function shiftGameMinutes(minigame: string): number {
    return isMinigameKey(minigame) ? SHIFT_GAME_MINUTES[minigame] : 0;
}
