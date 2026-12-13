import { faker } from '@faker-js/faker';
import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { SAVE_MAX_LENGTH, isValidSave, readSave, writeSave } from '../src/saves.ts';
import { clearDatabase, makeAccount } from './helpers.ts';

function someSave(): Record<string, unknown> {
    return { version: faker.number.int({ min: 1, max: 9 }), money: faker.number.int({ max: 5000 }), note: faker.lorem.words(3) };
}

beforeEach(clearDatabase);

describe('isValidSave', () => {
    it('accepts an object with a version number, whatever its other fields are', () => {
        expect(isValidSave(someSave())).toBe(true);
    });

    it.each([
        ['no version', { money: 5 }],
        ['a version that is not a whole number', { version: '2' }],
        ['a list', [{ version: 1 }]],
        ['text', '{"version":1}'],
        ['nothing', null],
        ['more than 16 KB', { version: 1, filler: 'x'.repeat(SAVE_MAX_LENGTH) }]
    ])('refuses %s', (_case, value) => {
        expect(isValidSave(value)).toBe(false);
    });
});

describe('readSave and writeSave', () => {
    it('has no save for a new account', async () => {
        const { player } = await makeAccount();

        expect(await readSave(env.DB, player.id)).toEqual({ save: null, updatedAt: null });
    });

    it('gives back the last save that was written, for that player only', async () => {
        const [one, other] = await Promise.all([makeAccount(), makeAccount()]);
        const save = someSave();
        await writeSave(env.DB, one.player.id, someSave());

        const updatedAt = await writeSave(env.DB, one.player.id, save);

        expect(await readSave(env.DB, one.player.id)).toEqual({ save, updatedAt });
        expect((await readSave(env.DB, other.player.id)).save).toBeNull();
    });

    it('writes over the save that the device last saw', async () => {
        const { player } = await makeAccount();
        const save = someSave();

        const first = await writeSave(env.DB, player.id, someSave(), null);
        const second = await writeSave(env.DB, player.id, save, first);

        expect(first).not.toBeNull();
        expect(await readSave(env.DB, player.id)).toEqual({ save, updatedAt: second });
    });

    it('refuses a write from a device that did not see the newest save, and keeps that save', async () => {
        const { player } = await makeAccount();
        const now = new Date();
        const old = await writeSave(env.DB, player.id, someSave(), null, now);
        const newest = someSave();
        const newestAt = await writeSave(env.DB, player.id, newest, old, now);

        expect(await writeSave(env.DB, player.id, someSave(), old, now)).toBeNull();
        expect(await writeSave(env.DB, player.id, someSave(), null, now)).toBeNull();
        expect(newestAt).not.toBe(old);
        expect(await readSave(env.DB, player.id)).toEqual({ save: newest, updatedAt: newestAt });
    });

    it('always writes when the player picked this save (no base)', async () => {
        const { player } = await makeAccount();
        await writeSave(env.DB, player.id, someSave());
        const picked = someSave();

        const at = await writeSave(env.DB, player.id, picked);

        expect(await readSave(env.DB, player.id)).toEqual({ save: picked, updatedAt: at });
    });
});
