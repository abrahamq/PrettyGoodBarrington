// The game time each minigame takes, in game minutes, by Phaser scene key. It is a flat amount: the same for a win, a
// loss, an early finish or a quit, however long the round lasted in real time. PLAY AGAIN is another shift.
const SHIFT_GAME_MINUTES: Readonly<Record<string, number>> = {
    ScoopStack: 120,
    CandyShop: 60,
    NoodleShop: 120,
    BreakfastRush: 180,
    CurtainCall: 60,
    HedgeTrim: 30
};

export function shiftGameMinutes(minigame: string): number {
    return SHIFT_GAME_MINUTES[minigame] ?? 0;
}
