// Where the minigames' clock badge sits: the bottom right, just above the [B] QUIT button, the one spot that is
// free in every minigame. Kept apart from ClockBadge.ts so tests can read it without Phaser.
import { GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';

const TEXT_WIDTH = 11 * 8;
const PADDING = 4;
const WIDTH = TEXT_WIDTH + PADDING * 2;
const HEIGHT = 8 + PADDING * 2;

export const CLOCK_BADGE = {
    x: GAME_WIDTH - 8 - WIDTH,
    y: GAME_HEIGHT - 56,
    width: WIDTH,
    height: HEIGHT,
    padding: PADDING,
    depth: 10
} as const;
