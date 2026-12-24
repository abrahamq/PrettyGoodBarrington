// UI scene: runs on top of the Overworld and holds the HUD (street name at the top left; clock and money at
// the top right), the dialogue box, the letters, the handyman's bill, and, on touch screens, the joystick and A button.
// The Overworld asks it to show dialogue and checks isBusy() before it moves the player.
import { Scene } from 'phaser';
import { clockText } from '../logic/clock.ts';
import type { Direction } from '../logic/grid.ts';
import { GAME_WIDTH } from '../layout.ts';
import { formatDollars } from '../logic/money.ts';
import { currentSave } from '../state/session.ts';
import { DialogueBox, type DialogueRequest } from '../ui/DialogueBox.ts';
import { HandymanFee, type HandymanFeeOptions } from '../ui/HandymanFee.ts';
import { Letter, type LetterOptions } from '../ui/Letter.ts';
import { Panel } from '../ui/Panel.ts';
import { TouchControls } from '../ui/TouchControls.ts';
import { addPixelText, pixelTextWidth } from '../ui/text.ts';

const MARGIN = 8;
const PADDING = 8;
const LINE_HEIGHT = 10;
const LONGEST_STREET = 'RAILROAD ST';
const LONGEST_TIME = '12:00PM';
const LONGEST_MONEY = '$99999.99';
const BOX_HEIGHT = PADDING * 2 + LINE_HEIGHT + 8;

const LOCATION = { x: MARGIN, y: MARGIN, width: pixelTextWidth(LONGEST_STREET) + PADDING * 2, height: 8 + PADDING * 2 };
const CLOCK_WIDTH = PADDING + pixelTextWidth(LONGEST_TIME) + 10 + pixelTextWidth(LONGEST_MONEY) + PADDING;
const CLOCK = { x: GAME_WIDTH - MARGIN - CLOCK_WIDTH, y: MARGIN, width: CLOCK_WIDTH, height: BOX_HEIGHT };
const MONEY_RIGHT = CLOCK.x + CLOCK.width - PADDING;
const MONEY_Y = CLOCK.y + (CLOCK.height - 8) / 2;

export class UI extends Scene {
    private dialogue?: DialogueBox;
    private controls?: TouchControls;
    private letter?: Letter;
    private fee?: HandymanFee;
    private locationText!: Phaser.GameObjects.Text;
    private dayLabel!: Phaser.GameObjects.Text;
    private timeLabel!: Phaser.GameObjects.Text;
    private moneyLabel!: Phaser.GameObjects.Text;

    constructor() {
        super('UI');
    }

    create(): void {
        this.dialogue = undefined;
        this.controls = undefined;
        this.letter = undefined;
        this.fee = undefined;

        new Panel(this, LOCATION.x, LOCATION.y, LOCATION.width, LOCATION.height, { shadow: true });
        this.locationText = addPixelText(this, LOCATION.x + PADDING, LOCATION.y + PADDING, '', 'ink');

        new Panel(this, CLOCK.x, CLOCK.y, CLOCK.width, CLOCK.height, { shadow: true });
        this.dayLabel = addPixelText(this, CLOCK.x + PADDING, CLOCK.y + PADDING, '', 'ink');
        this.timeLabel = addPixelText(this, CLOCK.x + PADDING, CLOCK.y + PADDING + LINE_HEIGHT, '', 'ink');
        this.moneyLabel = addPixelText(this, MONEY_RIGHT, MONEY_Y, '', 'ink');

        if (this.sys.game.device.input.touch) {
            this.input.addPointer(Math.max(0, 2 - this.input.manager.pointersTotal));
            this.controls = new TouchControls(this);
        }
        this.dialogue = new DialogueBox(this);
        this.refreshClock();
    }

    update(_time: number, deltaMs: number): void {
        this.dialogue?.update(deltaMs);
        this.letter?.update(deltaMs);
        this.fee?.update(deltaMs);
        this.controls?.setVisible(!this.isBusy());
        this.refreshClock();
    }

    isBusy(): boolean {
        return this.isLetterOpen() || (this.dialogue?.isOpen ?? false);
    }

    // A letter, or the bill that comes after the handyman's.
    isLetterOpen(): boolean {
        return this.letter !== undefined || this.fee !== undefined;
    }

    showLetter(options: LetterOptions, onClose: () => void): void {
        this.letter = new Letter(this, options, () => {
            this.letter = undefined;
            onClose();
        });
    }

    // The money on the HUD goes down together with the total on the bill.
    showHandymanFee(options: HandymanFeeOptions, onClose: () => void): void {
        this.fee = new HandymanFee(this, options, () => {
            this.fee = undefined;
            onClose();
        });
    }

    showDialogue(request: DialogueRequest): void {
        this.dialogue?.open(request);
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

    private refreshClock(): void {
        const save = currentSave(this);
        const [day, time] = clockText(save.dayMinutes).split(/\s+/);
        const money = formatDollars(this.fee?.shownCents ?? save.tips);

        if (this.dayLabel.text !== day) {
            this.dayLabel.setText(day);
        }
        if (this.timeLabel.text !== time) {
            this.timeLabel.setText(time);
        }
        if (this.moneyLabel.text !== money) {
            this.moneyLabel.setText(money).setX(MONEY_RIGHT - pixelTextWidth(money));
        }
    }
}
