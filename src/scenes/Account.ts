// Account screen: sign up or log in with a username and a password, or log out.
// An account keeps the save on the server (worker/), so the player can continue on another device, and it owns
// the player's leaderboard row. The game needs an account: the Title screen opens this screen in place of its menu
// until someone logs in, so the log-in form has no BACK. A logged-in player can then play with no network. At log-in, if this device and the account
// both have a save and they differ, the player picks one. The same question comes when another device stored a newer
// save. Log out sends the save first, then removes it from this device.
import { Scene } from 'phaser';
import { TEXTURES } from '../art/textures.ts';
import { CENTER_X } from '../layout.ts';
import { formatDollars } from '../logic/orderUp.ts';
import { chooseSave } from '../logic/saveChoice.ts';
import { accountClient, passwordProblem, type AccountClient, type Session } from '../net/accountClient.ts';
import type { ApiError, Result } from '../net/api.ts';
import { nameProblem, tidyName } from '../net/leaderboardClient.ts';
import { errorMessage, nameProblemMessage, passwordProblemMessage } from '../net/leaderboardMessages.ts';
import { forgetAccount, loadAccount, saveAccount, type Account as PlayerAccount } from '../state/account.ts';
import { forgetIdentity, loadIdentity } from '../state/leaderboardIdentity.ts';
import { stampCount } from '../state/progress.ts';
import { loadSave, parseSave, resetSave, writeSave, type SaveData } from '../state/save.ts';
import { dropWaitingUpload } from '../state/saveSync.ts';
import { Button } from '../ui/Button.ts';
import { CredentialsForm } from '../ui/CredentialsForm.ts';
import { Menu } from '../ui/Menu.ts';
import { Panel } from '../ui/Panel.ts';
import { StatusLine } from '../ui/StatusLine.ts';
import { addPixelText, addShadowedText, centeredX } from '../ui/text.ts';

export interface AccountData {
    returnTo?: 'Title' | 'Leaderboard';
    message?: string;
}

interface SaveQuestion {
    session: Session;
    deviceSave: SaveData;
    accountSave: SaveData;
    accountUpdatedAt: string | null;
}

const HEADING_Y = 10;
const PANEL_WIDTH = 320;
const PANEL_HEIGHT = 108;
const PANEL_X = CENTER_X - PANEL_WIDTH / 2;
const PANEL_Y = 36;
const LABEL_X = PANEL_X + 16;
const FIELD_X = PANEL_X + 96;
const FIELD_WIDTH = 136;
const FIELD_HEIGHT = 20;
const USERNAME_Y = PANEL_Y + 14;
const PASSWORD_Y = USERNAME_Y + FIELD_HEIGHT + 10;
const SHOW_X = FIELD_X + FIELD_WIDTH + 6;
const SHOW_WIDTH = 64;
const NOTES = ['NO EMAIL, SO NO PASSWORD RESET.', 'USE A PASSWORD FROM NO OTHER SITE.'];
const NOTES_Y = PASSWORD_Y + FIELD_HEIGHT + 12;
const NOTE_LINE_HEIGHT = 12;
const STATUS_Y = PANEL_Y + PANEL_HEIGHT + 12;
const BUTTON_Y = STATUS_Y + 18;
const BUTTON_WIDTH = 96;
const BUTTON_HEIGHT = 26;
const BUTTON_GAP = 8;
const CHOICE_TOP = 56;

type ButtonSpec = [label: string, style: 'primary' | 'secondary', onPress: () => void];

export class Account extends Scene {
    private client: AccountClient;
    private status: StatusLine;
    private form?: CredentialsForm;
    private returnTo: 'Title' | 'Leaderboard' = 'Title';
    private busy = false;
    private picked = false;
    // Set just before the scene restarts to ask which of two saves to keep. It is not passed as scene data:
    // Phaser keeps the last scene data, so an old question would come back on a later visit.
    private question: SaveQuestion | null = null;
    // Counts visits to this screen, so a reply that arrives after the player left is ignored.
    private visit = 0;

    constructor() {
        super('Account');
    }

    create(data: AccountData): void {
        const question = this.question;

        this.visit += 1;
        this.busy = false;
        this.picked = false;
        this.question = null;
        this.form = undefined;
        this.returnTo = data.returnTo ?? 'Title';
        this.client = accountClient();

        this.add.image(0, 0, TEXTURES.titleBackground).setOrigin(0);
        addShadowedText(this, centeredX('ACCOUNT', CENTER_X, 16), HEADING_Y, 'ACCOUNT', 'cream', [
            { color: 'brick', offset: 2 },
            { color: 'ink', offset: 3 }
        ], 16);
        this.status = new StatusLine(this, STATUS_Y);
        if (question) {
            this.askWhichSave(question);
            return;
        }

        new Panel(this, PANEL_X, PANEL_Y, PANEL_WIDTH, PANEL_HEIGHT, { shadow: true });
        const account = loadAccount();
        if (account) {
            this.showLoggedIn(account);
        } else {
            this.showForm();
        }
        if (data.message) {
            this.status.show(data.message);
        }

        this.input.keyboard?.on('keydown', this.handleKey);
        this.events.once('shutdown', () => this.input.keyboard?.off('keydown', this.handleKey));

        if (account?.saveConflict) {
            this.checkSave(account);
        }
    }

    private showForm(): void {
        const old = loadIdentity();

        addPixelText(this, LABEL_X, USERNAME_Y + 6, 'NAME', 'ink');
        addPixelText(this, LABEL_X, PASSWORD_Y + 6, 'PASSWORD', 'ink');
        NOTES.forEach((line, index) => addPixelText(this, centeredX(line, CENTER_X), NOTES_Y + index * NOTE_LINE_HEIGHT, line, 'ink'));

        this.form = new CredentialsForm(this, {
            username: { x: FIELD_X, y: USERNAME_Y, width: FIELD_WIDTH, height: FIELD_HEIGHT },
            password: { x: FIELD_X, y: PASSWORD_Y, width: FIELD_WIDTH, height: FIELD_HEIGHT },
            onSubmit: () => this.logIn(),
            onCancel: () => this.leave()
        });

        const show: Button = new Button(this, SHOW_X, PASSWORD_Y, SHOW_WIDTH, FIELD_HEIGHT, 'SHOW', 'secondary', () => {
            show.setLabel(this.form?.togglePassword() ? 'HIDE' : 'SHOW');
        });
        this.addButtons([
            ['LOG IN', 'primary', () => this.logIn()],
            ['SIGN UP', 'primary', () => this.signUp()]
        ]);

        if (old) {
            this.form.setUsername(old.name);
            this.status.show(`SIGN UP AS ${old.name} TO KEEP YOUR RANK`);
        }
    }

    private showLoggedIn(account: PlayerAccount): void {
        const title = 'LOGGED IN AS';

        addPixelText(this, centeredX(title, CENTER_X), PANEL_Y + 30, title, 'ink');
        addPixelText(this, centeredX(account.username, CENTER_X, 16), PANEL_Y + 52, account.username, 'ink', 16);
        this.addButtons([
            ['LOG OUT', 'primary', () => this.logOut()],
            ['BACK', 'secondary', () => this.leave()]
        ]);
    }

    private addButtons(specs: ButtonSpec[]): void {
        const width = specs.length * BUTTON_WIDTH + (specs.length - 1) * BUTTON_GAP;
        const left = CENTER_X - width / 2;

        specs.forEach(([label, style, onPress], index) => {
            new Button(this, left + index * (BUTTON_WIDTH + BUTTON_GAP), BUTTON_Y, BUTTON_WIDTH, BUTTON_HEIGHT, label, style, onPress);
        });
    }

    private readonly handleKey = (event: KeyboardEvent): void => {
        if (event.code === 'Escape' && !event.repeat) {
            this.leave();
        }
    };

    private leave(message?: string): void {
        // With nobody logged in there is no screen to go back to: the Title screen would open this one again.
        if (this.busy || !loadAccount()) {
            return;
        }
        if (this.returnTo === 'Leaderboard') {
            this.scene.start('Leaderboard', { message });
        } else {
            this.scene.start('Title', { saveChecked: true });
        }
    }

    private logIn(): void {
        const entered = this.credentials();
        if (!entered) {
            return;
        }

        void this.run('LOGGING IN...', async () => {
            const opened = await this.client.logIn(entered.username, entered.password);
            if (!opened.ok) {
                return opened.error;
            }

            const loaded = await this.loadAccountSave(opened.value.token);
            if (!loaded.ok) {
                await this.client.logOut(opened.value.token);
                return loaded.error;
            }
            return () => this.settle(opened.value, loaded.value.save, loaded.value.updatedAt);
        });
    }

    private signUp(): void {
        const entered = this.credentials();
        if (!entered) {
            return;
        }

        const problem = passwordProblem(entered.password);
        if (problem) {
            this.status.show(passwordProblemMessage(problem));
            return;
        }

        void this.run('SIGNING UP...', async () => {
            const opened = await this.client.signUp(entered.username, entered.password, loadIdentity()?.token ?? null);
            // A new account has no save yet, so there is nothing to load.
            return opened.ok ? () => this.settle(opened.value, null, null) : opened.error;
        });
    }

    private credentials(): { username: string; password: string } | null {
        if (this.busy || !this.form) {
            return null;
        }

        const problem = nameProblem(this.form.username);
        if (problem) {
            this.status.show(nameProblemMessage(problem));
            return null;
        }
        if (this.form.password === '') {
            this.status.show('TYPE YOUR PASSWORD');
            return null;
        }
        return { username: tidyName(this.form.username), password: this.form.password };
    }

    // A save that this game cannot read (a newer game wrote it) is an error: a save from here must not replace it.
    private async loadAccountSave(token: string): Promise<Result<{ save: SaveData | null; updatedAt: string | null }>> {
        const loaded = await this.client.loadSave(token);
        if (!loaded.ok) {
            return loaded;
        }

        const save = parseSave(loaded.value.save);
        if (loaded.value.save !== null && !save) {
            return { ok: false, error: 'bad_save' };
        }
        return { ok: true, value: { save, updatedAt: loaded.value.updatedAt } };
    }

    // Another device stored a newer save. Load it, then keep one of the two.
    private checkSave(account: PlayerAccount): void {
        void this.run('CHECKING YOUR SAVE...', async () => {
            const loaded = await this.loadAccountSave(account.token);
            if (loaded.ok) {
                return () => this.settle(account, loaded.value.save, loaded.value.updatedAt);
            }
            if (loaded.error !== 'unknown_player') {
                return loaded.error;
            }

            forgetAccount();
            return () => this.scene.restart({ returnTo: this.returnTo, message: errorMessage('unknown_player') });
        });
    }

    private settle(session: Session, accountSave: SaveData | null, accountUpdatedAt: string | null): void {
        const deviceSave = loadSave();

        switch (chooseSave(deviceSave, accountSave)) {
            case 'useAccount':
                this.keepAccountSave(session, accountSave!, accountUpdatedAt);
                break;
            case 'useDevice':
                this.keepDeviceSave(session, deviceSave!, accountUpdatedAt);
                break;
            case 'ask':
                this.question = { session, deviceSave: deviceSave!, accountSave: accountSave!, accountUpdatedAt };
                this.scene.restart({ returnTo: this.returnTo });
                break;
            case 'none':
                this.finish(session, accountUpdatedAt);
                break;
        }
    }

    // Until the player picks, the device does not upload: a save from here must not replace the account's save.
    private askWhichSave({ session, deviceSave, accountSave, accountUpdatedAt }: SaveQuestion): void {
        this.busy = true;
        new Menu(this, CENTER_X, CHOICE_TOP, [
            { label: `THIS DEVICE: ${summary(deviceSave)}`, onSelect: () => this.keepDeviceSave(session, deviceSave, accountUpdatedAt) },
            { label: `ACCOUNT: ${summary(accountSave)}`, onSelect: () => this.keepAccountSave(session, accountSave, accountUpdatedAt) }
        ], { heading: ['TWO SAVES. KEEP WHICH ONE?', 'THE OTHER ONE IS ERASED.'] });
    }

    private keepAccountSave(session: Session, save: SaveData, accountUpdatedAt: string | null): void {
        if (this.picked) {
            return;
        }
        this.picked = true;
        writeSave(save);
        this.finish(session, accountUpdatedAt);
    }

    // The player picked this save, so it goes up with no check for a newer one. If this upload fails, the save
    // stays on the device and goes up with the next save in the game.
    private keepDeviceSave(session: Session, save: SaveData, accountUpdatedAt: string | null): void {
        if (this.picked) {
            return;
        }
        this.picked = true;
        this.busy = true;
        this.status.show('SENDING YOUR SAVE...');
        const visit = this.visit;

        void this.client.storeSave(session.token, save).then((stored) => {
            if (visit === this.visit && this.scene.isActive()) {
                this.finish(session, stored.ok ? stored.value.updatedAt : accountUpdatedAt);
            }
        });
    }

    private finish(session: Session, saveUpdatedAt: string | null): void {
        dropWaitingUpload();
        saveAccount({ username: session.username, token: session.token, saveUpdatedAt, saveConflict: false });
        if (loadIdentity()?.name === session.username) {
            forgetIdentity();
        }
        this.busy = false;
        this.leave('LOGGED IN. NOW SUBMIT YOUR SCORE.');
    }

    private logOut(): void {
        void this.run('SAVING...', async () => {
            const account = loadAccount();
            if (!account) {
                return () => this.scene.restart({ returnTo: this.returnTo });
            }
            if (account.saveConflict) {
                return () => this.checkSave(account);
            }

            const save = loadSave();
            const stored = save ? await this.client.storeSave(account.token, save, account.saveUpdatedAt) : null;

            if (stored && !stored.ok && stored.error === 'save_conflict') {
                saveAccount({ ...account, saveConflict: true });
                return () => this.checkSave(account);
            }
            if (stored && !stored.ok && stored.error !== 'unknown_player') {
                return stored.error;
            }
            // The save is on the server now. If the session was already gone, the save stays here as a guest save.
            if (stored?.ok) {
                resetSave();
            }
            await this.client.logOut(account.token);
            dropWaitingUpload();
            forgetAccount();

            return () => this.scene.restart({ returnTo: this.returnTo, message: 'LOGGED OUT' });
        });
    }

    // Runs one server task at a time. The task returns an error code to show, or what to do next.
    private async run(waitMessage: string, task: () => Promise<ApiError | (() => void)>): Promise<void> {
        if (this.busy) {
            return;
        }

        const visit = this.visit;
        this.busy = true;
        this.status.show(waitMessage);

        const outcome = await task();
        if (visit !== this.visit || !this.scene.isActive()) {
            return;
        }

        this.busy = false;
        if (typeof outcome === 'function') {
            outcome();
        } else {
            this.status.show(outcome === 'bad_save' ? 'UPDATE THE GAME TO LOAD THIS SAVE' : errorMessage(outcome));
        }
    }
}

function summary(save: SaveData): string {
    const stamps = stampCount(save);
    return `${stamps} ${stamps === 1 ? 'STAMP' : 'STAMPS'}, ${formatDollars(save.tips)}`;
}
