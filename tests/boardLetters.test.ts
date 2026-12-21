// Checks that the flavor board's own letters cover every flavor name, so none is drawn with a gap.
import { describe, expect, it } from 'vitest';
import { GLYPHS } from '../src/art/boardLetters.ts';

describe('board letters', () => {
    it('has a 7-row letter for every letter in the flavor names', () => {
        for (const letter of 'VANILLA DARK CHOC STRAWBERRY MINT CHIP'.replace(/ /g, '')) {
            expect(GLYPHS[letter], letter).toHaveLength(7);
        }
    });
});
