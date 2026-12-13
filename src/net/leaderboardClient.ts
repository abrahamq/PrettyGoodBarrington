// Talks to the leaderboard routes of the server in worker/, and holds the name rules that the server also checks.
// Only a logged-in player (src/state/account.ts) can send scores.
import { isRecord } from '../state/storage.ts';
import { ApiClient, apiBaseUrl, browserBaseUrl, type ApiError, type Result } from './api.ts';

export { REQUEST_TIMEOUT_MS, type FetchLike, type Result } from './api.ts';

export const NAME_MIN_LENGTH = 3;
export const NAME_MAX_LENGTH = 10;
const NAME_FORMAT = /^[A-Z0-9]+( [A-Z0-9]+)*$/;

export interface BoardEntry {
    rank: number;
    name: string;
    stamps: number;
    tipsCents: number;
}

export interface Board {
    players: BoardEntry[];
    you: BoardEntry | null;
}

export interface Progress {
    stamps: number;
    tipsCents: number;
}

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
    board(token: string | null): Promise<Result<Board>> {
        return this.request('GET', '/leaderboard', token, null, readBoard);
    }

    submit(token: string, progress: Progress): Promise<Result<BoardEntry>> {
        return this.request('PATCH', '/players/me', token, progress, (body) => (isRecord(body) ? readEntry(body.you) : null));
    }
}

export function leaderboardClient(): LeaderboardClient {
    return new LeaderboardClient(browserBaseUrl());
}

function readBoard(body: unknown): Board | null {
    if (!isRecord(body) || !Array.isArray(body.players)) {
        return null;
    }

    const players = body.players.map(readEntry);
    if (players.some((entry) => entry === null)) {
        return null;
    }

    return { players: players as BoardEntry[], you: readEntry(body.you) };
}

export function readEntry(value: unknown): BoardEntry | null {
    if (!isRecord(value)) {
        return null;
    }

    const { rank, name, stamps, tipsCents } = value;
    if (typeof rank !== 'number' || typeof name !== 'string' || typeof stamps !== 'number' || typeof tipsCents !== 'number') {
        return null;
    }

    return { rank, name, stamps, tipsCents };
}
