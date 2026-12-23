// Title screen, matching docs/mocks/Main.dc.html: the sunset backdrop, the logo, and the main menu
// (Continue, New Game, Leaderboard, Account, Options, and Install App in a browser tab).
// New Game opens Character Select; the old save stays until the player picks a boy there.
// The menu is for a logged-in player only: with no account on this device, the Account screen opens in its place.
import { Scene } from 'phaser';
import { TEXTURES } from '../art/textures.ts';
import { CENTER_X, GAME_HEIGHT } from '../layout.ts';
import { INSTALL_LABEL, INSTALL_STEPS, installHelp } from '../logic/install.ts';
import { colorNumber } from '../palette.ts';
import { accountClient } from '../net/accountClient.ts';
import { forgetAccount, loadAccount, saveAccount } from '../state/account.ts';
import { currentBrowser, promptInstall } from '../state/installPrompt.ts';
import { hasSave, loadSave } from '../state/save.ts';
import { startGame } from '../state/session.ts';
import { Menu, menuSize, type MenuItem } from '../ui/Menu.ts';
import { addPixelText, addShadowedText, centeredX, pixelTextWidth } from '../ui/text.ts';

const PLACE = 'GREAT BARRINGTON, MA';
const TAGLINE = 'A downtown adventure in the Berkshires';
const TAGLINE_PADDING = { x: 7, y: 3 };
const PLACE_Y = 12;
const LOGO_Y = [26, 56];
const LOGO_SIZE = 24;
const TAGLINE_Y = 94;
const MENU_TOP = 122;
const MENU_BOTTOM = GAME_HEIGHT - 2;
const CONFIRM_TOP = 140;
const LOG_IN_FIRST = 'LOG IN OR SIGN UP TO PLAY';

interface TitleData {
    // The Account screen sets this when it sends the player back, so the two screens cannot send each other in a loop.
    saveChecked?: boolean;
}

export class Title extends Scene {
    private menu?: Menu;
    // Counts visits to this screen, so a reply that arrives after the player left is ignored.
    private visit = 0;

    constructor() {
        super('Title');
    }

    create(data: TitleData): void {
        this.menu = undefined;
        this.visit += 1;
        this.add.image(0, 0, TEXTURES.titleBackground).setOrigin(0);
        addHeading(this);
        this.openMenu();
        if (!data.saveChecked) {
            this.checkAccountSave();
        }
    }

    private openMenu(): void {
        const account = loadAccount();
        if (!account) {
            this.scene.start('Account', { message: LOG_IN_FIRST });
            return;
        }

        const install: MenuItem[] = installHelp(currentBrowser()) === 'installed'
            ? []
            : [{ label: INSTALL_LABEL, onSelect: () => this.install() }];
        const items: MenuItem[] = [
            { label: 'CONTINUE', enabled: hasSave(), onSelect: () => this.continueGame() },
            { label: 'NEW GAME', onSelect: () => this.newGame() },
            { label: 'LEADERBOARD', onSelect: () => this.scene.start('Leaderboard', {}) },
            { label: `ACCOUNT: ${account.username}`, onSelect: () => this.scene.start('Account', {}) },
            { label: 'OPTIONS', onSelect: () => this.scene.start('Options') },
            ...install
        ];
        // With the install row, the menu is taller than the room under MENU_TOP, so it starts higher.
        const top = Math.min(MENU_TOP, MENU_BOTTOM - menuSize(items.map((item) => item.label)).height);

        this.menu?.destroy();
        this.menu = new Menu(this, CENTER_X, top, items);
    }

    // Opens the browser's install prompt where there is one; elsewhere (an iPhone has none) lists the steps.
    private install(): void {
        const help = installHelp(currentBrowser());

        if (help === 'installed') {
            this.openMenu();
            return;
        }
        if (help === 'prompt') {
            const reopen = (): void => {
                if (this.scene.isActive()) {
                    this.openMenu();
                }
            };
            // A browser can refuse to open its prompt; the menu comes back either way.
            void promptInstall().then(reopen, reopen);
            return;
        }

        this.menu?.destroy();
        this.menu = new Menu(this, CENTER_X, CONFIRM_TOP, [{ label: 'OK', onSelect: () => this.openMenu() }], {
            heading: INSTALL_STEPS[help],
            onCancel: () => this.openMenu()
        });
    }

    // Asks the server, in the background, if another device stored a newer save. If so, the Account screen asks
    // which save to keep. With no network, nothing happens and the game plays on.
    private checkAccountSave(): void {
        const account = loadAccount();
        const visit = this.visit;
        if (!account) {
            return;
        }

        void accountClient().loadSave(account.token).then((loaded) => {
            const current = loadAccount();
            if (visit !== this.visit || !this.scene.isActive() || current?.token !== account.token) {
                return;
            }

            if (!loaded.ok && loaded.error === 'unknown_player') {
                // The session ended (after 30 days), or the account is gone.
                forgetAccount();
                this.scene.start('Account', { message: 'PLEASE LOG IN AGAIN' });
                return;
            }
            if (loaded.ok && loaded.value.updatedAt !== current.saveUpdatedAt) {
                saveAccount({ ...current, saveConflict: true });
            }
            if (loadAccount()?.saveConflict) {
                this.scene.start('Account', {});
            }
        });
    }

    private newGame(): void {
        if (!hasSave()) {
            this.chooseCharacter();
            return;
        }

        this.menu?.destroy();
        this.menu = new Menu(this, CENTER_X, CONFIRM_TOP, [
            { label: 'NO', onSelect: () => this.openMenu() },
            { label: 'YES', onSelect: () => this.chooseCharacter() }
        ], {
            heading: ['ERASE YOUR SAVE', 'AND START OVER?'],
            onCancel: () => this.openMenu()
        });
    }

    private continueGame(): void {
        const save = loadSave();

        if (save) {
            startGame(this, save);
        }
    }

    private chooseCharacter(): void {
        this.scene.start('CharacterSelect');
    }
}

function addHeading(scene: Scene): void {
    addShadowedText(scene, centeredX(PLACE, CENTER_X), PLACE_Y, PLACE, 'sunlight', [{ color: 'ink', offset: 1 }]);

    addLogoLine(scene, 'MAIN STREET', LOGO_Y[0]);
    addLogoLine(scene, 'QUEST', LOGO_Y[1]);
    addTagline(scene, TAGLINE_Y);
}

function addLogoLine(scene: Scene, text: string, y: number): void {
    const shadows = [{ color: 'brick', offset: 3 }, { color: 'ink', offset: 5 }] as const;
    addShadowedText(scene, centeredX(text, CENTER_X, LOGO_SIZE), y, text, 'cream', [...shadows], LOGO_SIZE);
}

function addTagline(scene: Scene, top: number): void {
    const left = centeredX(TAGLINE, CENTER_X);
    const width = pixelTextWidth(TAGLINE) + TAGLINE_PADDING.x * 2;
    const height = 8 + TAGLINE_PADDING.y * 2;

    scene.add.rectangle(left - TAGLINE_PADDING.x, top - TAGLINE_PADDING.y, width, height, colorNumber('ink')).setOrigin(0);
    addPixelText(scene, left, top, TAGLINE, 'cream');
}
