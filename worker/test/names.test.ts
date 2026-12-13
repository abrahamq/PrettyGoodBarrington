import { faker } from '@faker-js/faker';
import { describe, expect, it } from 'vitest';
import { nameProblem, tidyName } from '../src/names.ts';

describe('tidyName', () => {
    it('trims, squeezes spaces, and uppercases', () => {
        expect(tidyName('  abe   q ')).toBe('ABE Q');
    });

    it('turns a missing name into an empty one', () => {
        expect(tidyName(undefined)).toBe('');
        expect(tidyName(null)).toBe('');
    });
});

describe('nameProblem', () => {
    it('accepts 3 to 10 capitals, digits, and single spaces', () => {
        const word = faker.string.alphanumeric({ length: 3, casing: 'upper' });

        expect(nameProblem(word)).toBeNull();
        expect(nameProblem(faker.string.alphanumeric({ length: 10, casing: 'upper' }))).toBeNull();
        expect(nameProblem(`${word} ${word}`)).toBeNull();
    });

    it.each(['AB', 'ABCDEFGHIJK', 'ABE!', 'ÅBE', 'abe', 'A  B', ''])('says %j is invalid', (name) => {
        expect(nameProblem(name)).toBe('name_invalid');
    });

    it.each(['SHITHEAD', 'NAZI 99', 'SHIT!'])('says %j is not allowed', (name) => {
        expect(nameProblem(name)).toBe('name_not_allowed');
    });
});
