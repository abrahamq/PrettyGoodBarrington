// Title screen, matching docs/mocks/Main.dc.html: the sunset backdrop, the logo, and the main menu
// (New Game, Continue, Leaderboard, Options). It first shows a blinking PRESS START; the first key or tap opens the menu.
// New Game opens Character Select; the old save stays until the player picks a boy there.
import { Scene } from 'phaser';
import { TEXTURES } from '../art/textures.ts';
import { CENTER_X, GAME_HEIGHT } from '../layout.ts';
import { colorNumber } from '../palette.ts';
import { hasSave, loadSave } from '../state/save.ts';
import { startGame } from '../state/session.ts';
import { onFirstInput } from '../ui/input.ts';
import { Menu } from '../ui/Menu.ts';
import { addPixelText, addShadowedText, centeredX, pixelTextWidth } from '../ui/text.ts';

interface TitleData {
    showMenu?: boolean;
}

const PLACE = 'GREAT BARRINGTON, MA';
const TAGLINE = 'A downtown adventure in the Berkshires';
const TAGLINE_PADDING = { x: 7, y: 3 };
const PLACE_Y = 12;
const LOGO_Y = [26, 56];
const LOGO_SIZE = 24;
const TAGLINE_Y = 94;
const MENU_TOP = 122;
const CONFIRM_TOP = 140;
const PROMPT_Y = GAME_HEIGHT - 11;

export class Title extends Scene {
    private menu?: Menu;

    constructor() {
        super('Title');
    }

    create(data: TitleData): void {
        this.menu = undefined;
        this.add.image(0, 0, TEXTURES.titleBackground).setOrigin(0);
        addHeading(this);

        if (data.showMenu) {
            this.openMenu();
        } else {
            this.waitForStart();
        }
    }

    // This first tap or key press also unlocks audio: Phaser listens for it on the page (mobile browsers
    // block sound until the player touches the page).
    private waitForStart(): void {
        const prompt = addPixelText(this, centeredX('PRESS START', CENTER_X), PROMPT_Y, 'PRESS START', 'cream');
        const blink = this.time.addEvent({
            delay: 500,
            loop: true,
            callback: () => prompt.setVisible(!prompt.visible)
        });

        onFirstInput(this, () => {
            blink.remove();
            prompt.destroy();
            this.openMenu();
        });
    }

    private openMenu(): void {
        this.menu?.destroy();
        this.menu = new Menu(this, CENTER_X, MENU_TOP, [
            { label: 'NEW GAME', onSelect: () => this.newGame() },
            { label: 'CONTINUE', enabled: hasSave(), onSelect: () => this.continueGame() },
            { label: 'LEADERBOARD', onSelect: () => this.scene.start('Leaderboard') },
            { label: 'OPTIONS', onSelect: () => this.scene.start('Options') }
        ]);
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
