// Decides how the Title menu helps a player put the game on their home screen. Only some browsers can show an
// install prompt when the page asks; an iPhone never can, so there the game lists the steps.

export type InstallHelp = 'installed' | 'prompt' | 'iphone' | 'android' | 'other';
export type InstallSteps = Exclude<InstallHelp, 'installed' | 'prompt'>;

export interface Browser {
    // True when the game runs from its home-screen icon, with no browser bars.
    standalone: boolean;
    // True when the browser has offered an install prompt that the page can open.
    canPrompt: boolean;
    userAgent: string;
    touchPoints: number;
}

export const INSTALL_LABEL = 'INSTALL APP';

export const INSTALL_STEPS: Record<InstallSteps, string[]> = {
    iphone: ['TO PLAY FULL SCREEN:', '1. TAP THE SHARE BUTTON', '2. TAP ADD TO HOME SCREEN', '3. TAP ADD'],
    android: ['TO PLAY FULL SCREEN:', '1. OPEN THE BROWSER MENU', '2. TAP INSTALL APP OR', 'ADD TO HOME SCREEN'],
    other: ['TO INSTALL THE GAME:', 'OPEN THE BROWSER MENU,', 'THEN PICK INSTALL OR', 'ADD TO HOME SCREEN']
};

export function installHelp(browser: Browser): InstallHelp {
    if (browser.standalone) {
        return 'installed';
    }
    if (browser.canPrompt) {
        return 'prompt';
    }
    if (isApplePhoneOrTablet(browser)) {
        return 'iphone';
    }

    return /Android/.test(browser.userAgent) ? 'android' : 'other';
}

// An iPad says it is a Mac; only its touch screen tells the two apart.
function isApplePhoneOrTablet(browser: Browser): boolean {
    return /iPhone|iPad|iPod/.test(browser.userAgent) || (/Macintosh/.test(browser.userAgent) && browser.touchPoints > 1);
}
