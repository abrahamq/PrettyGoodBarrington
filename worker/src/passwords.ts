import { fromHex, toHex } from './tokens.ts';

export const PASSWORD_MIN_LENGTH = 4;
export const PASSWORD_MAX_LENGTH = 72;
// Each hash costs CPU time, and the Workers Free plan allows little of it. See DECISIONS.md before raising this.
export const ITERATIONS = 100_000;
const SALT_BYTES = 16;
const DIGEST_BITS = 256;

export interface StoredPassword {
    salt: string;
    digest: string;
    iterations: number;
}

export function isValidPassword(password: unknown): password is string {
    return typeof password === 'string' && password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH;
}

export async function hashPassword(password: string): Promise<StoredPassword> {
    const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    return { salt: toHex(salt), digest: toHex(await derive(password, salt, ITERATIONS)), iterations: ITERATIONS };
}

export async function passwordMatches(password: string, stored: StoredPassword): Promise<boolean> {
    const expected = fromHex(stored.digest);
    const actual = await derive(password, fromHex(stored.salt), stored.iterations);

    return actual.byteLength === expected.byteLength && crypto.subtle.timingSafeEqual(actual, expected);
}

// A login for a name with no password still does one hash, so its answer takes as long as a wrong password.
export async function spendHashTime(password: string): Promise<void> {
    await derive(password, new Uint8Array(SALT_BYTES), ITERATIONS);
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array<ArrayBuffer>> {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, DIGEST_BITS);
    return new Uint8Array(bits);
}
