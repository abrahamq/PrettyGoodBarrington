// Leaderboard screen: the top 10 players from the leaderboard server (rank, name, stamps, tips), this device's
// rank, and SUBMIT (send this save's stamps and tips) and BACK. SUBMIT needs an account: without one it opens Account.
// The game does not need the server: when it is down, the board says CAN'T REACH THE SERVER.
// Enter submits; Escape or Backspace goes back to the Title menu.
import { Scene, type GameObjects } from 'phaser';
import { TEXTURES } from '../art/textures.ts';
import { CENTER_X } from '../layout.ts';
import { formatDollars } from '../logic/orderUp.ts';
import { leaderboardClient, type Board, type BoardEntry, type LeaderboardClient } from '../net/leaderboardClient.ts';
import { errorMessage } from '../net/leaderboardMessages.ts';
import { colorNumber } from '../palette.ts';
import { forgetAccount, loadAccount } from '../state/account.ts';
import { leaderboardProgress } from '../state/progress.ts';
import { hasSave, loadSave } from '../state/save.ts';
import { Button } from '../ui/Button.ts';
import { PANEL_BORDER, Panel } from '../ui/Panel.ts';
import { StatusLine } from '../ui/StatusLine.ts';
import { addPixelText, addShadowedText, centeredX, pixelTextWidth } from '../ui/text.ts';

export interface LeaderboardData {
    message?: string;
}

const HEADING_Y = 10;
const ROWS = 10;
const ROW_HEIGHT = 16;
const ROW_PADDING = 8;
const PANEL_WIDTH = 320;
const PANEL_HEIGHT = ROWS * ROW_HEIGHT + (PANEL_BORDER + 4) * 2;
const PANEL_X = CENTER_X - PANEL_WIDTH / 2;
const PANEL_Y = 34;
const ROW_TOP = PANEL_Y + PANEL_BORDER + 4;
const ROW_LEFT = PANEL_X + PANEL_BORDER + ROW_PADDING;
const ROW_RIGHT = PANEL_X + PANEL_WIDTH - PANEL_BORDER - ROW_PADDING;
const NAME_X = ROW_LEFT + 32;
const STAMP_X = ROW_LEFT + 152;
const TEXT_TOP = (ROW_HEIGHT - 8) / 2;
const STATUS_Y = PANEL_Y + PANEL_HEIGHT + 9;
const BUTTON_Y = STATUS_Y + 18;
const BUTTON_WIDTH = 96;
const BUTTON_HEIGHT = 26;
const BUTTON_GAP = 8;

export class Leaderboard extends Scene {
    private client: LeaderboardClient;
    private boardObjects: GameObjects.GameObject[] = [];
    private status: StatusLine;
    private sending = false;
    // Counts visits to this screen, so a reply that arrives after the player left (or came back) is ignored.
    private visit = 0;

    constructor() {
        super('Leaderboard');
    }

    create(data: LeaderboardData): void {
        this.visit += 1;
        this.sending = false;
        this.boardObjects = [];
        this.client = leaderboardClient();

        this.add.image(0, 0, TEXTURES.titleBackground).setOrigin(0);
        addShadowedText(this, centeredX('LEADERBOARD', CENTER_X, 16), HEADING_Y, 'LEADERBOARD', 'cream', [
            { color: 'brick', offset: 2 },
            { color: 'ink', offset: 3 }
        ], 16);
        new Panel(this, PANEL_X, PANEL_Y, PANEL_WIDTH, PANEL_HEIGHT, { shadow: true });
        this.status = new StatusLine(this, STATUS_Y);
        this.addButtons();

        this.input.keyboard?.on('keydown', this.handleKey);
        this.events.once('shutdown', () => this.input.keyboard?.off('keydown', this.handleKey));

        void this.loadBoard(data.message);
    }

    private addButtons(): void {
        const back = () => this.scene.start('Title');

        if (!hasSave()) {
            new Button(this, CENTER_X - BUTTON_WIDTH / 2, BUTTON_Y, BUTTON_WIDTH, BUTTON_HEIGHT, 'BACK', 'secondary', back);
            return;
        }

        new Button(this, CENTER_X - BUTTON_WIDTH - BUTTON_GAP / 2, BUTTON_Y, BUTTON_WIDTH, BUTTON_HEIGHT, 'SUBMIT', 'primary', () => this.submit());
        new Button(this, CENTER_X + BUTTON_GAP / 2, BUTTON_Y, BUTTON_WIDTH, BUTTON_HEIGHT, 'BACK', 'secondary', back);
    }

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (event.repeat) {
            return;
        }

        switch (event.code) {
            case 'Enter':
            case 'NumpadEnter':
                this.submit();
                break;
            case 'Escape':
            case 'Backspace':
                this.scene.start('Title');
                break;
        }
    };

    private async loadBoard(message?: string): Promise<void> {
        const visit = this.visit;
        const account = loadAccount();

        this.showNote('LOADING...');
        const result = await this.client.board(account?.token ?? null);
        if (!this.stillHere(visit)) {
            return;
        }

        if (!result.ok) {
            this.showNote(errorMessage(result.error));
            this.setStatus(message ?? '');
            return;
        }

        this.drawBoard(result.value);
        this.setStatus(message ?? defaultStatus(result.value.you));
    }

    private submit(): void {
        const save = loadSave();
        const account = loadAccount();

        if (this.sending || !save) {
            return;
        }
        if (!account) {
            this.scene.start('Account', { returnTo: 'Leaderboard' });
            return;
        }

        const visit = this.visit;
        this.sending = true;
        this.setStatus('SENDING...');

        void this.client.submit(account.token, leaderboardProgress(save)).then((result) => {
            if (!this.stillHere(visit)) {
                return;
            }
            this.sending = false;

            if (result.ok) {
                void this.loadBoard(`SENT! YOU ARE #${result.value.rank}`);
            } else if (result.error === 'unknown_player') {
                // The server no longer knows this session (it ended after 30 days, or the account is gone).
                forgetAccount();
                this.scene.start('Account', { returnTo: 'Leaderboard', message: errorMessage(result.error) });
            } else {
                this.setStatus(errorMessage(result.error));
            }
        });
    }

    private drawBoard(board: Board): void {
        this.clearBoard();

        if (board.players.length === 0) {
            this.showNote('NO ONE YET. BE THE FIRST!');
            return;
        }

        board.players.forEach((entry, index) => {
            this.drawRow(entry, ROW_TOP + index * ROW_HEIGHT, entry.name === board.you?.name);
        });
    }

    private drawRow(entry: BoardEntry, y: number, isYou: boolean): void {
        const color = isYou ? 'cream' : 'ink';
        const tips = formatDollars(entry.tipsCents);

        if (isYou) {
            const width = PANEL_WIDTH - PANEL_BORDER * 2;
            this.boardObjects.push(this.add.rectangle(PANEL_X + PANEL_BORDER, y, width, ROW_HEIGHT, colorNumber('ink')).setOrigin(0));
        }

        const stamp = this.add.image(STAMP_X, y + ROW_HEIGHT / 2, TEXTURES.stamp).setOrigin(0, 0.5);

        this.boardObjects.push(
            addPixelText(this, ROW_LEFT, y + TEXT_TOP, String(entry.rank).padStart(2), color),
            addPixelText(this, NAME_X, y + TEXT_TOP, entry.name, color),
            stamp,
            addPixelText(this, STAMP_X + stamp.width + 4, y + TEXT_TOP, String(entry.stamps), color),
            addPixelText(this, ROW_RIGHT - pixelTextWidth(tips), y + TEXT_TOP, tips, color)
        );
    }

    // One centered line in the board panel, in place of the rows: loading, empty, or an error.
    private showNote(text: string): void {
        this.clearBoard();
        const y = PANEL_Y + Math.round(PANEL_HEIGHT / 2) - 4;
        this.boardObjects.push(addPixelText(this, centeredX(text, CENTER_X), y, text, 'ink'));
    }

    private clearBoard(): void {
        this.boardObjects.forEach((object) => object.destroy());
        this.boardObjects = [];
    }

    private setStatus(text: string): void {
        this.status.show(text);
    }

    private stillHere(visit: number): boolean {
        return visit === this.visit && this.scene.isActive();
    }
}

function defaultStatus(you: BoardEntry | null): string {
    if (you) {
        return `YOU ARE #${you.rank}`;
    }
    if (!hasSave()) {
        return 'PLAY FIRST, THEN SUBMIT';
    }
    return loadAccount() ? 'SUBMIT TO JOIN THE BOARD' : 'SUBMIT: LOG IN TO JOIN THE BOARD';
}
