import { faker } from '@faker-js/faker';
import { describe, expect, it } from 'vitest';
import { ITERATIONS, hashPassword, isValidPassword, passwordMatches } from '../src/passwords.ts';
import { newPassword } from './helpers.ts';

describe('isValidPassword', () => {
    it.each([5, 72])('accepts %i characters', (length) => {
        expect(isValidPassword(faker.string.alphanumeric(length))).toBe(true);
    });

    it.each([
        ['4 characters', faker.string.alphanumeric(4)],
        ['73 characters', faker.string.alphanumeric(73)],
        ['a number', 12345678],
        ['nothing', undefined]
    ])('refuses %s', (_case, password) => {
        expect(isValidPassword(password)).toBe(false);
    });
});

describe('hashPassword', () => {
    it('stores a salt and a digest, and never the password', async () => {
        const password = newPassword();

        const stored = await hashPassword(password);

        expect(stored.salt).toMatch(/^[0-9a-f]{32}$/);
        expect(stored.digest).toMatch(/^[0-9a-f]{64}$/);
        expect(stored.iterations).toBe(ITERATIONS);
        expect(JSON.stringify(stored)).not.toContain(password);
    });

    it('gives the same password a different salt and digest each time', async () => {
        const password = newPassword();

        const [first, second] = await Promise.all([hashPassword(password), hashPassword(password)]);

        expect(first.salt).not.toBe(second.salt);
        expect(first.digest).not.toBe(second.digest);
    });
});

describe('passwordMatches', () => {
    it('matches the right password only', async () => {
        const password = newPassword();
        const stored = await hashPassword(password);

        expect(await passwordMatches(password, stored)).toBe(true);
        expect(await passwordMatches(`${password}x`, stored)).toBe(false);
        expect(await passwordMatches(password.toUpperCase() + password.toLowerCase(), stored)).toBe(false);
    });
});
