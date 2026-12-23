// The dialogue box across the bottom of the screen: a panel with the speaker's name on a tab, text that types
// itself out, and optional choices in a column at the box's right end (the text then wraps to the left of them).
// Tap, or press Space, Enter, or Z, to finish the page; do it again for the next page.
// After the last page the box closes, unless it has choices: then picking a choice closes it.
// Up/Down (or W/S) move between choices; Space, Enter, or Z picks; Escape or Backspace picks the last one. A tap picks at once.
import type { GameObjects, Scene, Types } from 'phaser';
import { TEXTURES } from '../art/textures.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';
import { pageLength, pagesFor, revealLines, visibleCharacters } from '../logic/pages.ts';
import { colorHex, colorNumber } from '../palette.ts';
import { Panel } from './Panel.ts';
import { addPixelText, pixelTextWidth } from './text.ts';

export interface DialogueChoice {
    label: string;
    onSelect: () => void;
}

export interface DialogueRequest {
    // Empty for a message that nobody says: the box then has no name tab.
    speaker: string;
    paragraphs: string[];
    choices?: DialogueChoice[];
    onClose?: () => void;
}

const MARGIN = 8;
const BOX = { x: MARGIN, y: GAME_HEIGHT - MARGIN - 64, width: GAME_WIDTH - MARGIN * 2, height: 64 };
const TEXT_INSET = { x: 12, y: 14 };
const LINE_HEIGHT = 14;
const LINES_PER_PAGE = 3;
const TAB = { x: BOX.x + 10, y: BOX.y - 10, height: 14, padding: 5 };
const MORE = { width: 9, inset: 12 };
// Each choice is 24 game pixels tall, the smallest comfortable tap target.
const CHOICE = { height: 24, gap: 4, textLeft: 18, textRight: 6, cursorLeft: 6, textTop: 8, gapToText: 12 };
const CHOICE_KEYS = { previous: ['ArrowUp', 'KeyW'], next: ['ArrowDown', 'KeyS'], cancel: ['Escape', 'Backspace'] };
const ACTION_KEYS = ['Space', 'Enter', 'NumpadEnter', 'KeyZ'];
const BLINK_MS = 400;

export class DialogueBox {
    private readonly scene: Scene;
    private readonly panel: Panel;
    private readonly tab: GameObjects.Rectangle;
    private readonly speaker: GameObjects.Text;
    private readonly lines: GameObjects.Text[] = [];
    private readonly more: GameObjects.Image;
    private readonly blocker: GameObjects.Zone;
    private request?: DialogueRequest;
    private pages: string[][] = [];
    private pageIndex = 0;
    private elapsedMs = 0;
    private openedAt = 0;
    private choiceList?: ChoiceList;

    constructor(scene: Scene) {
        this.scene = scene;

        // Covers the whole screen while the box is open, so a tap anywhere advances the text
        // and never reaches the Overworld underneath.
        this.blocker = scene.add.zone(0, 0, GAME_WIDTH, GAME_HEIGHT).setOrigin(0).setInteractive();
        this.blocker.on('pointerdown', (pointer: { event: Event }, _x: number, _y: number, event: Types.Input.EventData) => {
            event.stopPropagation();
            this.advance(pointer.event.timeStamp);
        });

        this.panel = new Panel(scene, BOX.x, BOX.y, BOX.width, BOX.height, { shadow: true });
        this.tab = scene.add.rectangle(TAB.x, TAB.y, 0, TAB.height, colorNumber('ink')).setOrigin(0);
        this.speaker = addPixelText(scene, TAB.x + TAB.padding, TAB.y + (TAB.height - 8) / 2, '', 'gold');
        for (let i = 0; i < LINES_PER_PAGE; i++) {
            this.lines.push(addPixelText(scene, BOX.x + TEXT_INSET.x, BOX.y + TEXT_INSET.y + i * LINE_HEIGHT, '', 'ink'));
        }
        this.more = scene.add.image(BOX.x + BOX.width - MORE.inset - MORE.width, BOX.y + BOX.height - MORE.inset, TEXTURES.more)
            .setOrigin(0);

        scene.input.keyboard?.on('keydown', this.handleKey);
        this.hide();
    }

    get isOpen(): boolean {
        return this.request !== undefined;
    }

    open(request: DialogueRequest): void {
        this.request = request;
        this.pages = pagesFor(request.paragraphs, charsPerLine(choiceLabels(request)), LINES_PER_PAGE);
        if (this.pages.length === 0) {
            this.pages = [['']];
        }
        this.pageIndex = 0;
        this.elapsedMs = 0;
        // The key press or tap that opened the box must not also advance it.
        this.openedAt = performance.now();

        this.tab.width = pixelTextWidth(request.speaker) + TAB.padding * 2;
        this.speaker.setText(request.speaker);
        this.show();
        this.renderPage();
    }

    update(deltaMs: number): void {
        if (!this.isOpen) {
            return;
        }

        if (!this.pageComplete()) {
            this.elapsedMs += deltaMs;
            this.renderPage();
        } else if (this.onLastPage() && this.hasChoices() && !this.choiceList) {
            this.showChoices();
        }

        const waiting = this.pageComplete() && !(this.onLastPage() && this.hasChoices());
        this.more.setVisible(waiting && Math.floor(this.scene.time.now / BLINK_MS) % 2 === 0);
    }

    close(): void {
        this.request = undefined;
        this.choiceList?.destroy();
        this.choiceList = undefined;
        this.hide();
    }

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (ACTION_KEYS.includes(event.code) && !event.repeat) {
            this.advance(event.timeStamp);
        }
    };

    private advance(eventTime: number): void {
        if (!this.request || eventTime <= this.openedAt || this.choiceList) {
            return;
        }

        if (!this.pageComplete()) {
            this.elapsedMs = Number.MAX_SAFE_INTEGER;
            this.renderPage();
            return;
        }

        if (!this.onLastPage()) {
            this.pageIndex += 1;
            this.elapsedMs = 0;
            this.renderPage();
            return;
        }

        if (!this.hasChoices()) {
            const onClose = this.request.onClose;
            this.close();
            onClose?.();
        }
    }

    private showChoices(): void {
        const choices = this.request?.choices ?? [];
        const right = BOX.x + BOX.width - TEXT_INSET.x;

        this.choiceList = new ChoiceList(this.scene, right, BOX.y + BOX.height / 2, choices, (choice) => this.choose(choice));
    }

    private choose(choice: DialogueChoice): void {
        this.close();
        choice.onSelect();
    }

    private renderPage(): void {
        const shown = revealLines(this.pages[this.pageIndex], visibleCharacters(this.elapsedMs));

        this.lines.forEach((line, i) => line.setText(shown[i] ?? ''));
    }

    private pageComplete(): boolean {
        return visibleCharacters(this.elapsedMs) >= pageLength(this.pages[this.pageIndex]);
    }

    private onLastPage(): boolean {
        return this.pageIndex === this.pages.length - 1;
    }

    private hasChoices(): boolean {
        return (this.request?.choices?.length ?? 0) > 0;
    }

    private show(): void {
        this.setVisible(true);
        this.blocker.setInteractive();
    }

    private hide(): void {
        this.setVisible(false);
        this.blocker.disableInteractive();
    }

    private setVisible(visible: boolean): void {
        this.panel.setVisible(visible);
        this.tab.setVisible(visible && this.speaker.text !== '');
        this.speaker.setVisible(visible);
        this.lines.forEach((line) => line.setVisible(visible));
        this.more.setVisible(false);
    }
}

// The choices, stacked in a column: the highlighted one is a dark bar with the gold arrow, the others are outlined.
class ChoiceList {
    private readonly scene: Scene;
    private readonly choices: DialogueChoice[];
    private readonly onPick: (choice: DialogueChoice) => void;
    private readonly rows: { y: number; face: GameObjects.Rectangle; label: GameObjects.Text }[] = [];
    private readonly parts: GameObjects.GameObject[] = [];
    private readonly cursor: GameObjects.Image;
    private selected = 0;

    constructor(scene: Scene, right: number, centerY: number, choices: DialogueChoice[], onPick: (choice: DialogueChoice) => void) {
        this.scene = scene;
        this.choices = choices;
        this.onPick = onPick;

        const width = choiceColumnWidth(choices.map((choice) => choice.label));
        const height = choices.length * CHOICE.height + (choices.length - 1) * CHOICE.gap;
        const x = right - width;
        const top = Math.round(centerY - height / 2);

        choices.forEach((choice, index) => {
            const y = top + index * (CHOICE.height + CHOICE.gap);
            const border = scene.add.rectangle(x, y, width, CHOICE.height, colorNumber('ink')).setOrigin(0);
            const face = scene.add.rectangle(x + 1, y + 1, width - 2, CHOICE.height - 2, colorNumber('cream')).setOrigin(0);
            const label = addPixelText(scene, x + CHOICE.textLeft, y + CHOICE.textTop, choice.label, 'ink');

            border.setInteractive({ useHandCursor: true });
            // Stop the tap here, so it does not also reach the Overworld underneath.
            border.on('pointerdown', (_pointer: unknown, _x: number, _y: number, event: Types.Input.EventData) => {
                event.stopPropagation();
                this.onPick(choice);
            });
            this.rows.push({ y, face, label });
            this.parts.push(border, face, label);
        });

        this.cursor = scene.add.image(x + CHOICE.cursorLeft, 0, TEXTURES.cursor).setOrigin(0);
        this.parts.push(this.cursor);
        this.select(0);

        scene.input.keyboard?.on('keydown', this.handleKey);
    }

    destroy(): void {
        this.scene.input.keyboard?.off('keydown', this.handleKey);
        this.parts.forEach((part) => part.destroy());
    }

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (CHOICE_KEYS.previous.includes(event.code)) {
            this.select(this.selected - 1);
        } else if (CHOICE_KEYS.next.includes(event.code)) {
            this.select(this.selected + 1);
        } else if (CHOICE_KEYS.cancel.includes(event.code)) {
            this.onPick(this.choices[this.choices.length - 1]);
        } else if (ACTION_KEYS.includes(event.code) && !event.repeat) {
            this.onPick(this.choices[this.selected]);
        }
    };

    private select(index: number): void {
        this.selected = (index + this.choices.length) % this.choices.length;

        this.rows.forEach((row, i) => {
            const isSelected = i === this.selected;
            row.face.setVisible(!isSelected);
            row.label.setColor(colorHex(isSelected ? 'cream' : 'ink'));
        });
        this.cursor.setY(this.rows[this.selected].y + CHOICE.textTop);
    }
}

function choiceLabels(request: DialogueRequest): string[] {
    return (request.choices ?? []).map((choice) => choice.label);
}

function choiceColumnWidth(labels: string[]): number {
    return CHOICE.textLeft + Math.max(...labels.map((label) => pixelTextWidth(label))) + CHOICE.textRight;
}

// The text uses the whole box, or the part to the left of the choices when there are any.
function charsPerLine(labels: string[]): number {
    const choicesWidth = labels.length > 0 ? choiceColumnWidth(labels) + CHOICE.gapToText : 0;

    return Math.floor((BOX.width - TEXT_INSET.x * 2 - choicesWidth) / 8);
}
