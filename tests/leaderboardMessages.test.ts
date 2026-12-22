// Checks that every server, name, and password message exists and fits on one line of the 480-pixel screen
// (and inside the Leaderboard's 320-pixel board panel).
import { describe, expect, it } from 'vitest';
import { MESSAGE_MAX_LENGTH, errorMessage, nameProblemMessage, passwordProblemMessage } from '../src/net/leaderboardMessages.ts';
import type { PasswordProblem } from '../src/net/accountClient.ts';
import type { LeaderboardError, NameProblem } from '../src/net/leaderboardClient.ts';

const ERRORS: LeaderboardError[] = [
    'name_taken', 'name_not_allowed', 'name_invalid', 'password_invalid', 'bad_login', 'too_many_tries',
    'bad_score', 'bad_save', 'save_conflict', 'unknown_player', 'busy', 'server', 'offline'
];
const PASSWORD_PROBLEMS: PasswordProblem[] = ['password_too_short', 'password_too_long'];
const NAME_PROBLEMS: NameProblem[] = ['too_short', 'too_long', 'bad_characters'];

describe('leaderboard messages', () => {
    it('fit on one line, in characters the pixel font has', () => {
        const messages = [
            ...ERRORS.map(errorMessage), ...NAME_PROBLEMS.map(nameProblemMessage), ...PASSWORD_PROBLEMS.map(passwordProblemMessage)
        ];

        for (const message of messages) {
            expect(message.length).toBeGreaterThan(0);
            expect(message.length).toBeLessThanOrEqual(MESSAGE_MAX_LENGTH);
            expect(message).toMatch(/^[A-Z0-9 .,:!?'#-]+$/);
        }
    });

    it('leaves room for the board panel border on the 480-pixel screen', () => {
        expect(MESSAGE_MAX_LENGTH * 8).toBeLessThanOrEqual(320 - 2 * 11);
    });

    it('does not say which of the name and the password was wrong', () => {
        expect(errorMessage('bad_login')).toBe('WRONG NAME OR PASSWORD');
    });

    it('says CAN\'T REACH THE SERVER when the server is down', () => {
        expect(errorMessage('offline')).toBe("CAN'T REACH THE SERVER");
    });
});
