import { describe, expect, it } from 'vitest';
import { allowedOrigin } from '../src/cors.ts';

describe('allowedOrigin', () => {
    const production = { ALLOWED_ORIGINS: 'https://game.example, https://other.example', DEV_ORIGINS: 'false' };

    it('allows only the listed origins in production', () => {
        expect(allowedOrigin('https://game.example', production)).toBe('https://game.example');
        expect(allowedOrigin('https://other.example', production)).toBe('https://other.example');
        expect(allowedOrigin('http://localhost:8080', production)).toBeNull();
        expect(allowedOrigin(null, production)).toBeNull();
    });

    it('allows nobody when the list is empty', () => {
        expect(allowedOrigin('https://game.example', { ALLOWED_ORIGINS: '', DEV_ORIGINS: 'false' })).toBeNull();
    });
});
