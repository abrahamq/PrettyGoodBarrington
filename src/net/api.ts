// The shared way to call the server in worker/. Every call resolves to { ok: true, value } or
// { ok: false, error } and never throws, so a scene only has to pick a message. The game needs the server to sign up
// and to log in; after that it plays with no network.
import { isRecord } from '../state/storage.ts';

export const REQUEST_TIMEOUT_MS = 5000;
const SERVER_PORT = 3030;
const API_PATH = '/api';

// The server sends the codes in SERVER_ERRORS (see worker/src/index.ts); the client decides the last three.
export type ApiError =
    | 'name_taken' | 'name_not_allowed' | 'name_invalid' | 'password_invalid' | 'bad_login' | 'too_many_tries'
    | 'bad_score' | 'bad_save' | 'save_conflict' | 'unknown_player'
    | 'busy' | 'server' | 'offline';

export type Result<T> = { ok: true; value: T } | { ok: false; error: ApiError };

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const SERVER_ERRORS: readonly ApiError[] = [
    'name_taken', 'name_not_allowed', 'name_invalid', 'password_invalid', 'bad_login', 'too_many_tries',
    'bad_score', 'bad_save', 'save_conflict', 'unknown_player'
];

// The hosted game and its API share one origin: the Worker in worker/ serves both, with the API under /api.
// In development, the Worker runs on port 3030 of the computer that runs the dev server, so a phone that
// opened the game by LAN address finds it too.
export function apiBaseUrl(
    location: Pick<Location, 'protocol' | 'hostname' | 'origin'>, configured: string | undefined, dev: boolean
): string {
    const devBase = `${location.protocol}//${location.hostname}:${SERVER_PORT}${API_PATH}`;
    const base = configured?.trim() || (dev ? devBase : `${location.origin}${API_PATH}`);
    return base.replace(/\/+$/, '');
}

export function browserBaseUrl(): string {
    return apiBaseUrl(window.location, import.meta.env.VITE_LEADERBOARD_URL, import.meta.env.DEV);
}

export class ApiClient {
    private readonly baseUrl: string;
    private readonly fetchFn: FetchLike;
    private readonly timeoutMs: number;

    constructor(baseUrl: string, fetchFn: FetchLike = (url, init) => fetch(url, init), timeoutMs = REQUEST_TIMEOUT_MS) {
        this.baseUrl = baseUrl;
        this.fetchFn = fetchFn;
        this.timeoutMs = timeoutMs;
    }

    protected async request<T>(
        method: string, path: string, token: string | null, body: object | null, read: (body: unknown) => T | null
    ): Promise<Result<T>> {
        const headers: Record<string, string> = { Accept: 'application/json' };
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
        if (body) {
            headers['Content-Type'] = 'application/json';
        }

        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), this.timeoutMs);

        try {
            const response = await this.fetchFn(`${this.baseUrl}${path}`, {
                method,
                headers,
                body: body ? JSON.stringify(body) : undefined,
                signal: abort.signal
            });
            const parsed: unknown = await response.json().catch(() => null);

            if (!response.ok) {
                return { ok: false, error: errorFor(response.status, parsed) };
            }

            const value = read(parsed);
            return value === null ? { ok: false, error: 'server' } : { ok: true, value };
        } catch {
            return { ok: false, error: 'offline' };
        } finally {
            clearTimeout(timer);
        }
    }
}

function errorFor(status: number, body: unknown): ApiError {
    const code = isRecord(body) ? body.error : null;
    const known = SERVER_ERRORS.find((each) => each === code);
    if (known) {
        return known;
    }
    if (status === 401) {
        return 'unknown_player';
    }
    return status === 429 ? 'busy' : 'server';
}
