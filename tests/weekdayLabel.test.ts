// Every minigame shows the day of the week through the one shared helper, and none shows the game clock's time.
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

describe('the weekday in minigames', () => {
    it('finds the minigame scenes', () => {
        expect(scenes.length).toBeGreaterThanOrEqual(6);
    });

    for (const { file, source } of scenes) {
        it(`${file} adds the shared weekday once, and no clock`, () => {
            expect(source.match(/add(Centered)?Weekday\(this, /g)).toHaveLength(1);
            expect(source).not.toContain('clockText');
        });

        it(`${file} names no weekday of its own`, () => {
            expect(textLiterals(source).filter((text) => DAY_WORDS.test(text))).toEqual([]);
        });
    }
});

describe('New Yorkers in minigames', () => {
    for (const file of ['ScoopStack.ts', 'CandyShop.ts', 'NoodleShop.ts', 'BreakfastRush.ts', 'SushiBar.ts']) {
        it(`${file} takes its odds from the day in the save`, () => {
            expect(scenes.find((scene) => scene.file === file)?.source).toContain('dayKind(currentSave(this).dayMinutes)');
        });
    }
});
