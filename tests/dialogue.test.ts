// Checks the dialogue data: every stop has a script of the right kind, and business names
// only come from src/data/stops.ts (dialogue uses {stopId} tokens instead of writing names out).
import { describe, expect, it } from 'vitest';
import { BEDTIME, FIRST_FRIDAY_LINES, HANDYMAN_LETTER, JOB_LINES, LINES, NEXT_SHOP_LINES, PLAYED_TODAY, RENT_SCRIPT, SIDE_GAME_SCRIPTS, STOP_SCRIPTS, fillNames, lineForTalk } from '../src/data/dialogue.ts';
import { STOPS } from '../src/data/stops.ts';

describe('STOP_SCRIPTS', () => {
    it('has a playable script for stops with a minigame and a "coming soon" script for the rest', () => {
        for (const stop of STOPS) {
            expect(STOP_SCRIPTS[stop.id].kind, stop.id).toBe(stop.minigame ? 'playable' : 'stub');
        }
    });

    it('keeps choice labels short enough for the choice box', () => {
        for (const script of [...Object.values(STOP_SCRIPTS), ...Object.values(SIDE_GAME_SCRIPTS)]) {
            if (!('kind' in script) || script.kind === 'playable') {
                expect(script.accept.length).toBeLessThanOrEqual(11);
                expect(script.decline.length).toBeLessThanOrEqual(11);
            }
        }
    });
});

describe('FIRST_FRIDAY_LINES', () => {
    it('gives every shop owner a different line that names the New Yorkers and fits one page', () => {
        const shops = STOPS.filter((stop) => stop.id !== 'riverwalk').map((stop) => FIRST_FRIDAY_LINES[stop.id] ?? '');

        expect(new Set(shops).size).toBe(shops.length);
        for (const line of shops) {
            expect(line).toMatch(/New York/);
            expect(line.length).toBeLessThanOrEqual(150);
        }
    });
});

describe('business names', () => {
    it('never writes a business name straight into dialogue', () => {
        const allText = JSON.stringify({ STOP_SCRIPTS, FIRST_FRIDAY_LINES, JOB_LINES, NEXT_SHOP_LINES, SIDE_GAME_SCRIPTS, PLAYED_TODAY, BEDTIME, RENT_SCRIPT, HANDYMAN_LETTER, LINES });

        for (const stop of STOPS) {
            expect(allText, stop.name).not.toContain(stop.name);
        }
    });

    it('fills {stopId} tokens with the name from stops.ts', () => {
        expect(fillNames('Welcome to {soco}!')).toBe('Welcome to SoCo Creamery!');
    });

    it('leaves unknown tokens alone', () => {
        expect(fillNames('{nope}')).toBe('{nope}');
    });
});

describe('lineForTalk', () => {
    const lines = ['one', 'two', 'three'];

    it('shows one line per talk, in order, then starts over', () => {
        expect([0, 1, 2, 3, 4].map((talks) => lineForTalk(lines, talks))).toEqual(['one', 'two', 'three', 'one', 'two']);
    });

    it('always shows the only line of someone with one line', () => {
        expect(lineForTalk(['Woof!'], 0)).toBe('Woof!');
        expect(lineForTalk(['Woof!'], 7)).toBe('Woof!');
    });
});
