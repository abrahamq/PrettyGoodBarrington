// The game time each minigame takes, in game minutes, by Phaser scene key. It is a flat amount: the same for a win, a
// loss, an early finish or a quit, however long the round lasted in real time. PLAY AGAIN is another shift.
const SHIFT_GAME_MINUTES = {
    ScoopStack: 180,
    CandyShop: 180,
    NoodleShop: 300,
    BreakfastRush: 360,
    SushiBar: 300,
    CurtainCall: 60,
    DoggonePizza: 240,
    HedgeTrim: 30,
    PipeBurst: 30,
    PackTruck: 30
} as const;

export type MinigameKey = keyof typeof SHIFT_GAME_MINUTES;

// These can be played one time a day. Starting one uses up the day's try, whether the player wins, loses or quits.
const ONCE_A_DAY: readonly MinigameKey[] = ['CurtainCall', 'HedgeTrim', 'PipeBurst', 'PackTruck'];

export function isOnceADay(minigame: MinigameKey): boolean {
    return ONCE_A_DAY.includes(minigame);
}

export function isMinigameKey(value: string): value is MinigameKey {
    return value in SHIFT_GAME_MINUTES;
}

export function shiftGameMinutes(minigame: string): number {
    return isMinigameKey(minigame) ? SHIFT_GAME_MINUTES[minigame] : 0;
}
