// Reads the leaderboards from the server in worker/, and holds the name rules that the server also checks.
// Nothing is sent from here: a player's scores go to the server with each save (src/state/saveSync.ts).
import { BOARDS, type BoardId } from '../data/leaderboards.ts';
import type { Board, BoardEntry } from '../logic/leaderboard.ts';
import { isRecord } from '../state/storage.ts';
import { ApiClient, apiBaseUrl, browserBaseUrl, type ApiError, type Result } from './api.ts';

export { REQUEST_TIMEOUT_MS, type FetchLike, type Result } from './api.ts';

export const NAME_MIN_LENGTH = 3;
export const NAME_MAX_LENGTH = 10;
const NAME_FORMAT = /^[A-Z0-9]+( [A-Z0-9]+)*$/;

export type Boards = Record<BoardId, Board>;

export type LeaderboardError = ApiError;

export type NameProblem = 'too_short' | 'too_long' | 'bad_characters';

// Same clean-up as tidyName in worker/src/names.ts.
export function tidyName(name: string): string {
    return name.trim().replace(/ +/g, ' ').toUpperCase();
}

export function nameProblem(name: string): NameProblem | null {
    const tidy = tidyName(name);

    if (tidy.length < NAME_MIN_LENGTH) {
        return 'too_short';
    }
    if (tidy.length > NAME_MAX_LENGTH) {
        return 'too_long';
    }
    if (!NAME_FORMAT.test(tidy)) {
        return 'bad_characters';
    }
    return null;
}

export const leaderboardBaseUrl = apiBaseUrl;

export class LeaderboardClient extends ApiClient {
    // With a session token, each board also has that player's own place.
    boards(token: string | null): Promise<Result<Boards>> {
        return this.request('GET', '/leaderboard', token, null, readBoards);
    }
}

export function leaderboardClient(): LeaderboardClient {
    return new LeaderboardClient(browserBaseUrl());
}

function readBoards(body: unknown): Boards | null {
    const sent = isRecord(body) ? body.boards : null;
    if (!isRecord(sent)) {
        return null;
    }

    const boards = BOARDS.map(({ id }) => [id, readBoard(sent[id])] as const);
    return boards.every(([, board]) => board !== null) ? (Object.fromEntries(boards) as Boards) : null;
}

function readBoard(value: unknown): Board | null {
    if (!isRecord(value) || !Array.isArray(value.top)) {
        return null;
    }

    const top = value.top.map(readEntry);
    return top.every((entry) => entry !== null) ? { top, you: readEntry(value.you) } : null;
}

function readEntry(entry: unknown): BoardEntry | null {
    if (!isRecord(entry)) {
        return null;
    }

    const { rank, name, value } = entry;
    return typeof rank === 'number' && typeof name === 'string' && typeof value === 'number' ? { rank, name, value } : null;
}
