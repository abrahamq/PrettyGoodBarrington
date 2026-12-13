// UI scene: runs on top of the Overworld and holds the HUD (street name at the top left; clock, stamp count,
// and the Passport button at the top right), the dialogue box, and, on touch screens, the joystick and A button.
// The Overworld asks it to show dialogue and checks isBusy() before it moves the player.
import { Scene, type Types } from 'phaser';
import { TEXTURES } from '../art/textures.ts';
import { clockText } from '../logic/clock.ts';
import type { Direction } from '../logic/grid.ts';
import { GAME_WIDTH } from '../layout.ts';
import { colorNumber } from '../palette.ts';
import { stampCount } from '../state/progress.ts';
import { currentSave } from '../state/session.ts';
import { DialogueBox, type DialogueRequest } from '../ui/DialogueBox.ts';
import { Panel } from '../ui/Panel.ts';
import { TouchControls } from '../ui/TouchControls.ts';
import { addPixelText, centeredX, pixelTextWidth } from '../ui/text.ts';

const MARGIN = 8;
const PADDING = 8;
const GAP = 4;
const LINE_HEIGHT = 10;
const LONGEST_STREET = 'RAILROAD ST';
const LONGEST_TIME = '12:00PM';
const LONGEST_STAMPS = '8/8';
const STAMP_SIZE = 10;
const BOX_HEIGHT = PADDING * 2 + LINE_HEIGHT + 8;

const LOCATION = { x: MARGIN, y: MARGIN, width: pixelTextWidth(LONGEST_STREET) + PADDING * 2, height: 8 + PADDING * 2 };
const PASSPORT_LINES = ['[P]', 'PASS'];
const PASSPORT_WIDTH = pixelTextWidth('PASS') + 12;
const STAMP_LEFT = PADDING + pixelTextWidth(LONGEST_TIME) + 10;
const COUNT_LEFT = STAMP_LEFT + STAMP_SIZE + GAP;
const CLOCK_WIDTH = COUNT_LEFT + pixelTextWidth(LONGEST_STAMPS) + PADDING;
const PASSPORT = { x: GAME_WIDTH - MARGIN - PASSPORT_WIDTH, y: MARGIN, width: PASSPORT_WIDTH, height: BOX_HEIGHT };
const CLOCK = { x: PASSPORT.x - GAP - CLOCK_WIDTH, y: MARGIN, width: CLOCK_WIDTH, height: BOX_HEIGHT };

export class UI extends Scene {
    private dialogue?: DialogueBox;
    private controls?: TouchControls;
    private locationText!: Phaser.GameObjects.Text;
    private dayLabel!: Phaser.GameObjects.Text;
    private timeLabel!: Phaser.GameObjects.Text;
    private stampLabel!: Phaser.GameObjects.Text;

    constructor() {
        super('UI');
    }

    create(): void {
        this.dialogue = undefined;
        this.controls = undefined;

        new Panel(this, LOCATION.x, LOCATION.y, LOCATION.width, LOCATION.height, { shadow: true });
        this.locationText = addPixelText(this, LOCATION.x + PADDING, LOCATION.y + PADDING, '', 'ink');

        const stampY = CLOCK.y + (CLOCK.height - STAMP_SIZE) / 2;
        new Panel(this, CLOCK.x, CLOCK.y, CLOCK.width, CLOCK.height, { shadow: true });
        this.dayLabel = addPixelText(this, CLOCK.x + PADDING, CLOCK.y + PADDING, '', 'ink');
        this.timeLabel = addPixelText(this, CLOCK.x + PADDING, CLOCK.y + PADDING + LINE_HEIGHT, '', 'ink');
        this.add.image(CLOCK.x + STAMP_LEFT, stampY, TEXTURES.stamp).setOrigin(0);
        this.stampLabel = addPixelText(this, CLOCK.x + COUNT_LEFT, stampY + 1, '', 'ink');

        this.addPassportButton();

        if (this.sys.game.device.input.touch) {
            this.input.addPointer(Math.max(0, 2 - this.input.manager.pointersTotal));
            this.controls = new TouchControls(this);
        }
        this.dialogue = new DialogueBox(this);
        this.refreshClock();
    }

    update(_time: number, deltaMs: number): void {
        this.dialogue?.update(deltaMs);
        this.controls?.setVisible(!this.isBusy());
        this.refreshClock();
    }

    isBusy(): boolean {
        return this.dialogue?.isOpen ?? false;
    }

    showDialogue(request: DialogueRequest): void {
        this.dialogue?.open(request);
    }

    showPassport(): void {
        const count = stampCount(currentSave(this));

        this.showDialogue({
            speaker: 'PASSPORT',
            paragraphs: [`You have ${count} of 8 stamps. The full passport opens in a later update.`]
        });
    }

    setLocation(label: string): void {
        this.locationText?.setText(label);
    }

    touchDirection(): Direction | null {
        return this.controls?.direction ?? null;
    }

    takeTouchAction(): boolean {
        return this.controls?.takeAction() ?? false;
    }

    private addPassportButton(): void {
        const { x, y, width, height } = PASSPORT;

        this.add.rectangle(x + 2, y + 2, width, height, colorNumber('ink'), 0.5).setOrigin(0);
        this.add.rectangle(x, y, width, height, colorNumber('ink')).setOrigin(0)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', (_pointer: unknown, _x: number, _y: number, event: Types.Input.EventData) => {
                event.stopPropagation();
                if (!this.isBusy()) {
                    this.showPassport();
                }
            });
        PASSPORT_LINES.forEach((line, index) => {
            addPixelText(this, centeredX(line, x + width / 2), y + PADDING + index * LINE_HEIGHT, line, 'cream');
        });
    }

    private refreshClock(): void {
        const save = currentSave(this);
        const [day, time] = clockText(save.dayMinutes).split(/\s+/);
        const stamps = `${stampCount(save)}/8`;

        if (this.dayLabel.text !== day) {
            this.dayLabel.setText(day);
        }
        if (this.timeLabel.text !== time) {
            this.timeLabel.setText(time);
        }
        if (this.stampLabel.text !== stamps) {
            this.stampLabel.setText(stamps);
        }
    }
}
