// Player name: the logged-in name at the top left of every screen. Boot starts this scene one time, and it stays
// on top of all the others. It reads the account again a few times each second, so a log-in or log-out shows at once.
import { Scene, type GameObjects } from 'phaser';
import { colorNumber } from '../palette.ts';
import { loadAccount } from '../state/account.ts';
import { addPixelText, pixelTextWidth } from '../ui/text.ts';

const REFRESH_MS = 250;
const PADDING = { x: 3, y: 2 };
const CORNER = { x: 4, y: 4 };
// These screens have a panel in the corner, so the name goes just below that panel.
const BELOW_PANEL: Record<string, { x: number; y: number }> = {
    UI: { x: 8, y: 36 },
    ScoopStack: { x: 8, y: 62 },
    CurtainCall: { x: 8, y: 46 },
    HedgeTrim: { x: 6, y: 38 }
};

export class PlayerName extends Scene {
    private plate!: GameObjects.Rectangle;
    private label!: GameObjects.Text;

    constructor() {
        super('PlayerName');
    }

    create(): void {
        this.plate = this.add.rectangle(0, 0, 0, 8 + PADDING.y * 2, colorNumber('ink')).setOrigin(0);
        this.label = addPixelText(this, 0, 0, '', 'cream');
        this.scene.bringToTop();
        this.refresh();
        this.time.addEvent({ delay: REFRESH_MS, loop: true, callback: () => this.refresh() });
    }

    private refresh(): void {
        const name = loadAccount()?.username ?? '';
        const screen = Object.keys(BELOW_PANEL).find((key) => this.scene.isActive(key));
        const { x, y } = screen ? BELOW_PANEL[screen] : CORNER;

        this.plate.setPosition(x, y).setSize(pixelTextWidth(name) + PADDING.x * 2, this.plate.height).setVisible(name !== '');
        this.label.setText(name).setPosition(x + PADDING.x, y + PADDING.y);
    }
}
