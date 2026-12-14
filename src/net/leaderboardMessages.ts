// Short on-screen messages for server errors, name problems, and password problems. Each fits on one line of the screen,
// and inside the Leaderboard's board panel (320 pixels wide, so 36 characters of 8 pixels with its border).
import type { PasswordProblem } from './accountClient.ts';
import type { LeaderboardError, NameProblem } from './leaderboardClient.ts';

export const MESSAGE_MAX_LENGTH = 36;

const ERROR_MESSAGES: Record<LeaderboardError, string> = {
    name_taken: 'THAT NAME IS TAKEN',
    name_not_allowed: 'PLEASE PICK A NICER NAME',
    name_invalid: 'LETTERS AND NUMBERS ONLY',
    password_invalid: 'PASSWORD: 5 TO 72 CHARACTERS',
    bad_login: 'WRONG NAME OR PASSWORD',
    too_many_tries: 'TOO MANY TRIES. WAIT 15 MINUTES.',
    bad_save: 'THE SERVER REFUSED THE SAVE',
    save_conflict: 'ANOTHER DEVICE HAS A NEWER SAVE',
    bad_score: 'THE BOARD SAID NO',
    unknown_player: 'PLEASE LOG IN AGAIN',
    busy: 'TOO MANY TRIES. WAIT A BIT.',
    server: 'SOMETHING WENT WRONG',
    offline: "CAN'T REACH THE SERVER"
};

const NAME_PROBLEM_MESSAGES: Record<NameProblem, string> = {
    too_short: 'AT LEAST 3 CHARACTERS',
    too_long: 'AT MOST 10 CHARACTERS',
    bad_characters: 'LETTERS AND NUMBERS ONLY'
};

const PASSWORD_PROBLEM_MESSAGES: Record<PasswordProblem, string> = {
    password_too_short: 'PASSWORD: AT LEAST 5 CHARACTERS',
    password_too_long: 'PASSWORD: AT MOST 72 CHARACTERS'
};

export function errorMessage(error: LeaderboardError): string {
    return ERROR_MESSAGES[error];
}

export function nameProblemMessage(problem: NameProblem): string {
    return NAME_PROBLEM_MESSAGES[problem];
}

export function passwordProblemMessage(problem: PasswordProblem): string {
    return PASSWORD_PROBLEM_MESSAGES[problem];
}
