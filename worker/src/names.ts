export type NameProblem = 'name_not_allowed' | 'name_invalid';

const NAME_MIN_LENGTH = 3;
const NAME_MAX_LENGTH = 10;
const NAME_FORMAT = /^[A-Z0-9]+( [A-Z0-9]+)*$/;
// Short on purpose: these match anywhere in a name, so a long list would block harmless names.
const BLOCKED_WORDS = ['fuck', 'shit', 'cunt', 'bitch', 'dick', 'cock', 'pussy', 'slut', 'whore', 'nazi', 'nigg', 'fagg'];

export function tidyName(raw: unknown): string {
    return String(raw ?? '').trim().replace(/ +/g, ' ').toUpperCase();
}

export function nameProblem(name: string): NameProblem | null {
    const lowered = name.toLowerCase();
    if (BLOCKED_WORDS.some((word) => lowered.includes(word))) {
        return 'name_not_allowed';
    }
    if (name.length < NAME_MIN_LENGTH || name.length > NAME_MAX_LENGTH || !NAME_FORMAT.test(name)) {
        return 'name_invalid';
    }
    return null;
}
