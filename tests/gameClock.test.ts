// Every minigame shows the game clock through the one shared helper, and none writes a day or time of its own.
import { describe, expect, it } from 'vitest';

const scenes = Object.entries(
    import.meta.glob<string>('../src/scenes/minigames/*.ts', { query: '?raw', import: 'default', eager: true })
).map(([path, source]) => ({ file: path.split('/').pop(), source }));
const DAY_WORDS = /\b(SAT|SUN|MON|TUE|WED|THU|FRI|SATURDAY|SUNDAY|MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY)\b/;

function textLiterals(source: string): string[] {
    return source.split('\n')
        .filter((line) => !line.trim().startsWith('//'))
        .flatMap((line) => line.match(/'[^']*'|"[^"]*"|`[^`]*`/g) ?? []);
}

describe('the game clock in minigames', () => {
    it('finds the minigame scenes', () => {
        expect(scenes.length).toBeGreaterThanOrEqual(6);
    });

    for (const { file, source } of scenes) {
        it(`${file} adds the shared game clock once`, () => {
            expect(source.match(/addGameClock\(this, /g)).toHaveLength(1);
        });

        it(`${file} names no weekday of its own`, () => {
            expect(textLiterals(source).filter((text) => DAY_WORDS.test(text))).toEqual([]);
        });
    }
});
