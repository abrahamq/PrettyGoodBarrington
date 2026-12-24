// Leaderboard screen: the top 5 players of one board at a time, with an arrow on each side to go through them
// (src/data/leaderboards.ts), and this player's own place below. The Title menu opens it, and so do the sign outside
// SoCo and an eviction. Scores get here by themselves with each save, so there is nothing to submit.
// The game does not need the server: when it is down, the board says CAN'T REACH THE SERVER.
// Left and Right (or A and D) change the board; Enter, Space, Z, Escape or Backspace goes back.
import { Scene, type GameObjects } from 'phaser';
import { DAY_ICON_TEXTURES, TEXTURES } from '../art/textures.ts';
import { BOARDS, TOP_PLACES, type BoardId } from '../data/leaderboards.ts';
import { CENTER_X } from '../layout.ts';
import { placeText, scoreText, withMyScore, type BoardEntry } from '../logic/leaderboard.ts';
import { leaderboardClient, type Boards } from '../net/leaderboardClient.ts';
import { errorMessage } from '../net/leaderboardMessages.ts';
import { colorNumber, type ColorName } from '../palette.ts';
import { loadAccount } from '../state/account.ts';
import { scoresOf, type Scores } from '../state/records.ts';
import { loadSave } from '../state/save.ts';
import { Button } from '../ui/Button.ts';
import { PANEL_BORDER, Panel } from '../ui/Panel.ts';
import { StatusLine } from '../ui/StatusLine.ts';
import { addPixelText, addShadowedText, centeredX, pixelTextWidth } from '../ui/text.ts';

export interface LeaderboardData {
    // The board that opens first; the money board when left out.
    board?: BoardId;
    // Shown under that board, in place of the player's own place.
    message?: string;
    returnTo?: 'Title' | 'Overworld';
}

const HEADING_Y = 12;
const PANEL = { x: CENTER_X - 160, y: 42, width: 320, height: 157 };
const STRIP_HEIGHT = 24;
const ROW_TOP = PANEL.y + PANEL_BORDER + STRIP_HEIGHT + 2;
const ROW_HEIGHT = 25;
const ROW_PADDING = 12;
const ROW_LEFT = PANEL.x + PANEL_BORDER + ROW_PADDING;
const ROW_RIGHT = PANEL.x + PANEL.width - PANEL_BORDER - ROW_PADDING;
const NAME_X = ROW_LEFT + 28;
const TEXT_TOP = Math.floor((ROW_HEIGHT - 8) / 2);
const STATUS_Y = PANEL.y + PANEL.height + 13;
const BACK = { y: STATUS_Y + 18, width: 96, height: 26 };
const ARROW = { gap: 12, width: 36, height: 48 };
const ICON_GAP = 12;
// The title strip of each board: a color from the place itself, and its icon from the end-of-day screen.
const LOOKS: Record<BoardId, { fill: ColorName; text: ColorName; icon: string }> = {
    money: { fill: 'signGreen', text: 'cream', icon: 'day-coin' },
    soco: { fill: 'facadeTan', text: 'ink', icon: DAY_ICON_TEXTURES.cone[0] },
    cocos: { fill: 'mintWainscot', text: 'ink', icon: DAY_ICON_TEXTURES.lollipop[0] },
    steam: { fill: 'steamOrange', text: 'ink', icon: DAY_ICON_TEXTURES.bowl[0] },
    baba: { fill: 'diningWall', text: 'cream', icon: DAY_ICON_TEXTURES.pizza[0] },
    gbeats: { fill: 'shingleBlack', text: 'cream', icon: DAY_ICON_TEXTURES.friedEgg[0] },
    bizen: { fill: 'bizenRedMid', text: 'whiteCream', icon: DAY_ICON_TEXTURES.sushi[0] },
    mahaiwe: { fill: 'stageFrame', text: 'ink', icon: DAY_ICON_TEXTURES.note[0] },
    bush: { fill: 'leafLight', text: 'ink', icon: DAY_ICON_TEXTURES.clippers[0] },
    pipe: { fill: 'carBlue', text: 'whiteCream', icon: DAY_ICON_TEXTURES.wrench[0] },
    truck: { fill: 'road', text: 'whiteCream', icon: DAY_ICON_TEXTURES.roadCone[0] },
    days: { fill: 'duskZenith', text: 'cream', icon: 'day-calendar' }
};
const CLOSE_KEYS = ['Enter', 'NumpadEnter', 'Space', 'KeyZ', 'Escape', 'Backspace'];

export class Leaderboard extends Scene {
    private returnTo: 'Title' | 'Overworld' = 'Title';
    private index = 0;
    private message?: string;
    private boards: Boards | null = null;
    // In place of the rows: loading, or an error.
    private note = '';
    private scores: Scores = {};
    private page: GameObjects.GameObject[] = [];
    private status!: StatusLine;
    // The key press or tap that ended the screen before this one must not count here too.
    private openedAt = 0;
    // Counts visits to this screen, so a reply that arrives after the player left (or came back) is ignored.
    private visit = 0;

    constructor() {
        super('Leaderboard');
    }

    create(data: LeaderboardData): void {
        const save = loadSave();
        this.visit += 1;
        this.returnTo = data.returnTo ?? 'Title';
        this.index = Math.max(0, BOARDS.findIndex((board) => board.id === data.board));
        this.message = data.message;
        this.boards = null;
        this.note = 'LOADING...';
        this.scores = save ? scoresOf(save) : {};
        this.page = [];
        this.openedAt = performance.now();

        this.add.image(0, 0, TEXTURES.titleBackground).setOrigin(0);
        addShadowedText(this, centeredX('LEADERBOARD', CENTER_X, 16), HEADING_Y, 'LEADERBOARD', 'cream', [
            { color: 'brick', offset: 2 },
            { color: 'ink', offset: 3 }
        ], 16);
        new Panel(this, PANEL.x, PANEL.y, PANEL.width, PANEL.height, { shadow: true });
        this.status = new StatusLine(this, STATUS_Y);
        this.addArrow(PANEL.x - ARROW.gap - ARROW.width, -1);
        this.addArrow(PANEL.x + PANEL.width + ARROW.gap, 1);
        new Button(this, CENTER_X - BACK.width / 2, BACK.y, BACK.width, BACK.height, 'BACK', 'secondary', () => this.close());

        this.input.keyboard?.on('keydown', this.handleKey);
        this.events.once('shutdown', () => this.input.keyboard?.off('keydown', this.handleKey));

        this.drawPage();
        void this.loadBoards();
    }

    private addArrow(x: number, direction: 1 | -1): void {
        const y = PANEL.y + (PANEL.height - ARROW.height) / 2;
        new Button(this, x, y, ARROW.width, ARROW.height, '', 'primary', () => this.turn(direction));

        // A triangle of 2-pixel columns, 16 pixels tall at its base.
        const middle = { x: x + ARROW.width / 2, y: y + ARROW.height / 2 - 1 };
        const art = this.add.graphics().fillStyle(colorNumber('whiteCream'));
        for (let i = 0; i < 5; i++) {
            const height = 20 - i * 4;
            const left = middle.x + direction * (i * 2 - 4) - 1;
            art.fillRect(left, middle.y - height / 2, 2, height);
        }
    }

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (event.repeat || event.timeStamp <= this.openedAt) {
            return;
        }

        if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
            this.turn(-1);
        } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
            this.turn(1);
        } else if (CLOSE_KEYS.includes(event.code)) {
            this.close();
        }
    };

    private turn(step: 1 | -1): void {
        this.index = (this.index + step + BOARDS.length) % BOARDS.length;
        this.message = undefined;
        this.drawPage();
    }

    private close(): void {
        this.scene.start(this.returnTo, {});
    }

    private async loadBoards(): Promise<void> {
        const visit = this.visit;
        const result = await leaderboardClient().boards(loadAccount()?.token ?? null);
        if (visit !== this.visit || !this.scene.isActive()) {
            return;
        }

        if (result.ok) {
            this.boards = result.value;
        } else {
            this.note = errorMessage(result.error);
        }
        this.drawPage();
    }

    private drawPage(): void {
        this.page.forEach((object) => object.destroy());
        this.page = [];

        const { id, title, unit } = BOARDS[this.index];
        this.addTitle(id, title);

        if (!this.boards) {
            this.addNote(this.note);
            this.status.show(this.message ?? '');
            return;
        }

        const username = loadAccount()?.username ?? '';
        const best = this.scores[id] ?? 0;
        const board = username ? withMyScore(this.boards[id], username, best) : this.boards[id];
        if (board.top.length === 0) {
            this.addNote('NO ONE YET. BE THE FIRST!');
        }
        board.top.slice(0, TOP_PLACES).forEach((entry, i) => {
            this.addRow(entry, scoreText(entry.value, unit), ROW_TOP + i * ROW_HEIGHT, entry.name === username);
        });
        this.status.show(this.message ?? placeText(board, unit, best));
    }

    // The board's name on its own color, with its icon on each side.
    private addTitle(id: BoardId, title: string): void {
        const { fill, text, icon } = LOOKS[id];
        const top = PANEL.y + PANEL_BORDER;
        const left = centeredX(title, CENTER_X);
        const right = left + pixelTextWidth(title);
        const strip = this.add.rectangle(PANEL.x + PANEL_BORDER, top, PANEL.width - PANEL_BORDER * 2, STRIP_HEIGHT, colorNumber(fill)).setOrigin(0);
        const icons = [this.add.image(0, 0, icon), this.add.image(0, 0, icon)];
        const { width, height } = icons[0];
        const y = top + Math.round((STRIP_HEIGHT - height) / 2);
        icons[0].setOrigin(0).setPosition(left - ICON_GAP - width, y);
        icons[1].setOrigin(0).setPosition(right + ICON_GAP, y);

        this.page.push(strip, ...icons, addPixelText(this, left, top + (STRIP_HEIGHT - 8) / 2, title, text));
    }

    private addRow(entry: BoardEntry, score: string, y: number, isYou: boolean): void {
        const color = isYou ? 'cream' : 'ink';

        if (isYou) {
            const width = PANEL.width - PANEL_BORDER * 2;
            this.page.push(this.add.rectangle(PANEL.x + PANEL_BORDER, y, width, ROW_HEIGHT, colorNumber('ink')).setOrigin(0));
        }

        this.page.push(
            addPixelText(this, ROW_LEFT, y + TEXT_TOP, String(entry.rank), isYou ? 'gold' : 'brick'),
            addPixelText(this, NAME_X, y + TEXT_TOP, entry.name, color),
            addPixelText(this, ROW_RIGHT - pixelTextWidth(score), y + TEXT_TOP, score, color)
        );
    }

    private addNote(text: string): void {
        const y = ROW_TOP + Math.round((TOP_PLACES * ROW_HEIGHT - 8) / 2);
        this.page.push(addPixelText(this, centeredX(text, CENTER_X), y, text, 'ink'));
    }
}
