// Every minigame shows the game clock through the one shared badge, and none writes a day or time of its own.
import { describe, expect, it } from 'vitest';
import { clockText, MINUTES_PER_DAY } from '../src/logic/clock.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/layout.ts';
import { CLOCK_BADGE } from '../src/ui/clockBadgeLayout.ts';

const scenes = Object.entries(
    import.meta.glob<string>('../src/scenes/minigames/*.ts', { query: '?raw', import: 'default', eager: true })
).map(([path, source]) => ({ file: path.split('/').pop(), source }));
const DAY_WORDS = /\b(SAT|SUN|MON|TUE|WED|THU|FRI|SATURDAY|SUNDAY|MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY)\b/;

function textLiterals(source: string): string[] {
    return source.split('\n')
        .filter((line) => !line.trim().startsWith('//'))
        .flatMap((line) => line.match(/'[^']*'|"[^"]*"|`[^`]*`/g) ?? []);
}

describe('the clock badge in minigames', () => {
    it('finds the minigame scenes', () => {
        expect(scenes.length).toBeGreaterThanOrEqual(6);
    });

    for (const { file, source } of scenes) {
        it(`${file} adds the shared badge once`, () => {
            expect(source.match(/addClockBadge\(this\)/g)).toHaveLength(1);
        });

        it(`${file} names no weekday of its own`, () => {
            expect(textLiterals(source).filter((text) => DAY_WORDS.test(text))).toEqual([]);
        });
    }

    it('is on the screen and holds the longest clock text', () => {
        const longest = clockText(MINUTES_PER_DAY - 1);

        expect(CLOCK_BADGE.x).toBeGreaterThanOrEqual(0);
        expect(CLOCK_BADGE.y).toBeGreaterThanOrEqual(0);
        expect(CLOCK_BADGE.x + CLOCK_BADGE.width).toBeLessThanOrEqual(GAME_WIDTH);
        expect(CLOCK_BADGE.y + CLOCK_BADGE.height).toBeLessThanOrEqual(GAME_HEIGHT);
        expect(CLOCK_BADGE.width - 2 * CLOCK_BADGE.padding).toBeGreaterThanOrEqual(longest.length * 8);
    });
});
