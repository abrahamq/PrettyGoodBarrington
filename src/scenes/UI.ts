// UI scene: runs on top of the Overworld and holds the HUD (street name at the top left, with the pause tab
// hanging below it; clock and money at the top right), the dialogue box, the letters, the handyman's bill, and, on touch screens, the joystick and A button.
// The pause button or the P key opens the Pause scene.
// The Overworld asks it to show dialogue and checks isBusy() before it moves the player.
import { Scene, type Types } from 'phaser';
import { clockText } from '../logic/clock.ts';
import type { Direction } from '../logic/grid.ts';
import { GAME_WIDTH } from '../layout.ts';
import { formatDollars } from '../logic/money.ts';
import { currentSave } from '../state/session.ts';
import { colorNumber } from '../palette.ts';
import { DialogueBox, type DialogueRequest } from '../ui/DialogueBox.ts';
import { HandymanFee, type HandymanFeeOptions } from '../ui/HandymanFee.ts';
import { Letter, type LetterOptions } from '../ui/Letter.ts';
import { Panel, PANEL_BORDER } from '../ui/Panel.ts';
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
// The pause tab tucks under the bottom border of the street name box.
const PAUSE = { x: LOCATION.x + 6, y: LOCATION.y + LOCATION.height - PANEL_BORDER, width: 30, height: 23 };
const PAUSE_BAR = { width: 3, height: 9, gap: 4 };
// The tab is small for a thumb, so the tap area reaches past it on the left, right and bottom.
const PAUSE_TAP = { x: 0, y: LOCATION.y + LOCATION.height, width: PAUSE.x + PAUSE.width + 8, height: PAUSE.height + 8 };

export class UI extends Scene {
    private dialogue?: DialogueBox;
    private controls?: TouchControls;
    private letter?: Letter;
    private fee?: HandymanFee;
    private pauseParts: PausePart[] = [];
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

        // Made before the street name box, so the box draws over the tab's top edge.
        this.pauseParts = addPauseTab(this, () => this.openPause());
        new Panel(this, LOCATION.x, LOCATION.y, LOCATION.width, LOCATION.height, { shadow: true });
        this.locationText = addPixelText(this, LOCATION.x + PADDING, LOCATION.y + PADDING, '', 'ink');

        new Panel(this, CLOCK.x, CLOCK.y, CLOCK.width, CLOCK.height, { shadow: true });
        this.dayLabel = addPixelText(this, CLOCK.x + PADDING, CLOCK.y + PADDING, '', 'ink');
        this.timeLabel = addPixelText(this, CLOCK.x + PADDING, CLOCK.y + PADDING + LINE_HEIGHT, '', 'ink');
        this.moneyLabel = addPixelText(this, MONEY_RIGHT, MONEY_Y, '', 'ink');

        this.input.keyboard?.on('keydown-P', this.openPause, this);
        this.events.on('pause', this.letGoOfStick, this);
        this.events.once('shutdown', () => this.events.off('pause', this.letGoOfStick, this));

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
        this.setPauseVisible(!this.isLetterOpen());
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

    private openPause(): void {
        this.scene.launch('Pause');
    }

    // A finger that lifts while the scene is paused sends no pointerup here.
    private letGoOfStick(): void {
        this.controls?.letGo();
    }

    private setPauseVisible(visible: boolean): void {
        for (const part of this.pauseParts) {
            part.setVisible(visible);
        }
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

interface PausePart {
    setVisible(visible: boolean): void;
}

function addPauseTab(scene: Scene, onPress: () => void): PausePart[] {
    const tab = new Panel(scene, PAUSE.x, PAUSE.y, PAUSE.width, PAUSE.height, { shadow: true });
    const barsWidth = PAUSE_BAR.width * 2 + PAUSE_BAR.gap;
    const left = PAUSE.x + (PAUSE.width - barsWidth) / 2;
    // Centered in the part of the tab that shows below the street name box.
    const top = PAUSE.y + PANEL_BORDER + Math.floor((PAUSE.height - PANEL_BORDER * 2 - PAUSE_BAR.height) / 2);
    const bars = [left, left + PAUSE_BAR.width + PAUSE_BAR.gap].map((x) =>
        scene.add.rectangle(x, top, PAUSE_BAR.width, PAUSE_BAR.height, colorNumber('ink')).setOrigin(0)
    );
    const tap = scene.add.zone(PAUSE_TAP.x, PAUSE_TAP.y, PAUSE_TAP.width, PAUSE_TAP.height)
        .setOrigin(0)
        .setInteractive({ useHandCursor: true });

    tap.on('pointerdown', (_pointer: unknown, _x: number, _y: number, event: Types.Input.EventData) => {
        event.stopPropagation();
        onPress();
    });

    return [tab, ...bars, tap];
}
