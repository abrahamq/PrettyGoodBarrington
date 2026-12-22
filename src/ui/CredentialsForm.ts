// The username and password boxes of the Account screen. They are real HTML inputs laid over the canvas, not
// canvas art, so a phone shows its own keyboard, a password manager can fill them, and the password shows as dots.
// Positions are in game pixels; the form follows the canvas when the window changes size.
//
// iOS Safari zooms the page when a focused input has text smaller than 16px, and the zoom pushes the input off
// the screen. So the form is always laid out with 16px text (2 CSS pixels for each game pixel), and a CSS scale
// fits it to the canvas. It sits in the canvas's parent, so it moves with the canvas when the keyboard opens.
import type { Scene } from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../layout.ts';
import { NAME_MAX_LENGTH } from '../net/leaderboardClient.ts';
import { PASSWORD_MAX_LENGTH } from '../net/accountClient.ts';
import { PALETTE } from '../palette.ts';
import { FONTS } from './text.ts';

const CSS_PIXELS_PER_GAME_PIXEL = 2;
const FORM_WIDTH = GAME_WIDTH * CSS_PIXELS_PER_GAME_PIXEL;
const FORM_HEIGHT = GAME_HEIGHT * CSS_PIXELS_PER_GAME_PIXEL;

export interface FieldBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface CredentialsFormOptions {
    username: FieldBox;
    password: FieldBox;
    onSubmit: () => void;
    onCancel: () => void;
}

export class CredentialsForm {
    private readonly canvas: HTMLCanvasElement;
    private readonly form: HTMLFormElement;
    private readonly usernameInput: HTMLInputElement;
    private readonly passwordInput: HTMLInputElement;

    constructor(scene: Scene, options: CredentialsFormOptions) {
        this.canvas = scene.game.canvas;
        this.form = document.createElement('form');
        this.form.autocomplete = 'on';
        Object.assign(this.form.style, {
            position: 'absolute',
            margin: '0',
            width: `${FORM_WIDTH}px`,
            height: `${FORM_HEIGHT}px`,
            fontFamily: FONTS.pixel,
            fontSize: `${8 * CSS_PIXELS_PER_GAME_PIXEL}px`,
            transformOrigin: '0 0',
            pointerEvents: 'none'
        });
        this.form.addEventListener('submit', (event) => event.preventDefault());

        this.usernameInput = this.addInput(options.username, options);
        Object.assign(this.usernameInput, { type: 'text', name: 'username', autocomplete: 'username', maxLength: NAME_MAX_LENGTH });
        this.usernameInput.autocapitalize = 'characters';
        this.usernameInput.style.textTransform = 'uppercase';

        this.passwordInput = this.addInput(options.password, options);
        Object.assign(this.passwordInput, { type: 'password', name: 'password', autocomplete: 'current-password', maxLength: PASSWORD_MAX_LENGTH });
        this.passwordInput.autocapitalize = 'off';

        (this.canvas.parentElement ?? document.body).appendChild(this.form);
        this.layout();
        window.addEventListener('resize', this.layout);
        scene.scale.on('resize', this.layout);
        scene.events.once('shutdown', () => {
            scene.scale.off('resize', this.layout);
            this.destroy();
        });
    }

    get username(): string {
        return this.usernameInput.value;
    }

    get password(): string {
        return this.passwordInput.value;
    }

    setUsername(username: string): void {
        this.usernameInput.value = username;
    }

    clearPassword(): void {
        this.passwordInput.value = '';
    }

    // Returns true when the password is now readable.
    togglePassword(): boolean {
        this.passwordInput.type = this.passwordInput.type === 'password' ? 'text' : 'password';
        return this.passwordInput.type === 'text';
    }

    destroy(): void {
        window.removeEventListener('resize', this.layout);
        this.form.remove();
    }

    private addInput(box: FieldBox, options: CredentialsFormOptions): HTMLInputElement {
        const input = document.createElement('input');
        input.spellcheck = false;
        Object.assign(input.style, {
            position: 'absolute',
            left: `${(box.x / GAME_WIDTH) * 100}%`,
            top: `${(box.y / GAME_HEIGHT) * 100}%`,
            width: `${(box.width / GAME_WIDTH) * 100}%`,
            height: `${(box.height / GAME_HEIGHT) * 100}%`,
            boxSizing: 'border-box',
            margin: '0',
            padding: '0 0.5em',
            // The form's font size is one text line of the game (8 game pixels), so 0.125em is one game pixel.
            border: `0.125em solid ${PALETTE.ink}`,
            borderRadius: '0',
            outline: 'none',
            background: PALETTE.cream,
            color: PALETTE.ink,
            font: 'inherit',
            pointerEvents: 'auto'
        });

        // Keys typed here must not reach the game: the scenes listen for keys on the whole page.
        input.addEventListener('keydown', (event) => {
            event.stopPropagation();
            if (event.key === 'Enter') {
                event.preventDefault();
                options.onSubmit();
            } else if (event.key === 'Escape') {
                options.onCancel();
            }
        });
        input.addEventListener('keyup', (event) => event.stopPropagation());

        this.form.appendChild(input);
        return input;
    }

    private readonly layout = (): void => {
        Object.assign(this.form.style, {
            left: `${this.canvas.offsetLeft}px`,
            top: `${this.canvas.offsetTop}px`,
            transform: `scale(${this.canvas.offsetWidth / FORM_WIDTH})`
        });
    };
}
