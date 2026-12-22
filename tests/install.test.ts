// Checks which install help the Title menu gives in each kind of browser.
import { describe, expect, it } from 'vitest';
import { INSTALL_STEPS, installHelp, type Browser } from '../src/logic/install.ts';
import { GAME_WIDTH } from '../src/layout.ts';
import { pixelTextWidth } from '../src/ui/text.ts';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0';

function browser(userAgent: string, changes: Partial<Browser> = {}): Browser {
    return { standalone: false, canPrompt: false, userAgent, touchPoints: 0, ...changes };
}

describe('installHelp', () => {
    it('offers nothing once the game runs from the home screen', () => {
        expect(installHelp(browser(IPHONE, { standalone: true }))).toBe('installed');
        expect(installHelp(browser(ANDROID, { standalone: true, canPrompt: true }))).toBe('installed');
    });

    it('opens the browser\'s own prompt when there is one', () => {
        expect(installHelp(browser(ANDROID, { canPrompt: true }))).toBe('prompt');
        expect(installHelp(browser(WINDOWS, { canPrompt: true }))).toBe('prompt');
    });

    it('lists the Share steps on an iPhone, and on an iPad that says it is a Mac', () => {
        expect(installHelp(browser(IPHONE, { touchPoints: 5 }))).toBe('iphone');
        expect(installHelp(browser(IPAD, { touchPoints: 5 }))).toBe('iphone');
    });

    it('does not take a Mac without a touch screen for an iPad', () => {
        expect(installHelp(browser(IPAD))).toBe('other');
    });

    it('lists the browser menu steps on Android with no prompt, and anywhere else', () => {
        expect(installHelp(browser(ANDROID))).toBe('android');
        expect(installHelp(browser(WINDOWS))).toBe('other');
    });
});

describe('INSTALL_STEPS', () => {
    it('fits every line on the screen', () => {
        for (const line of Object.values(INSTALL_STEPS).flat()) {
            expect(pixelTextWidth(line)).toBeLessThan(GAME_WIDTH - 40);
        }
    });
});
