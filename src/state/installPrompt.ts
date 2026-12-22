// Holds the browser's install prompt for the Title menu, and reads what the menu needs to know about the browser.
import type { Browser } from '../logic/install.ts';

interface InstallPromptEvent extends Event {
    prompt(): Promise<unknown>;
}

let waitingPrompt: InstallPromptEvent | null = null;
let installedNow = false;

// The browser offers its prompt one time, soon after the page loads, so the listeners start with this module
// (which main.ts loads through the Title scene) and not when the menu opens.
if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        waitingPrompt = event as InstallPromptEvent;
    });
    window.addEventListener('appinstalled', () => {
        waitingPrompt = null;
        installedNow = true;
    });
}

export function currentBrowser(): Browser {
    const displayModes = ['standalone', 'fullscreen'].map((mode) => window.matchMedia(`(display-mode: ${mode})`).matches);
    const fromHomeScreen = (navigator as Navigator & { standalone?: boolean }).standalone === true;

    return {
        standalone: installedNow || fromHomeScreen || displayModes.includes(true),
        canPrompt: waitingPrompt !== null,
        userAgent: navigator.userAgent,
        touchPoints: navigator.maxTouchPoints
    };
}

// A browser lets a page open each prompt one time only.
export async function promptInstall(): Promise<void> {
    const prompt = waitingPrompt;

    waitingPrompt = null;
    await prompt?.prompt();
}
