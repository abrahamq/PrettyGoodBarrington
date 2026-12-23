// The minigames that take a set amount of game time, in game minutes, by Phaser scene key. The player pays it
// however the round goes: win, lose, finish early, or quit. Every other minigame takes the real time spent in it
// (shiftMinutes in src/logic/clock.ts).
const SET_GAME_MINUTES: Readonly<Record<string, number>> = {
    CurtainCall: 60,
    HedgeTrim: 30
};

export function setGameMinutes(scene: string): number | undefined {
    return SET_GAME_MINUTES[scene];
}
