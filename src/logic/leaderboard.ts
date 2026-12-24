// What a leaderboard shows: how a score is written, and this player's newest score put in its place. The server gets a
// score with the next save, so for a few seconds the board that it sends can be behind.
import { TOP_PLACES, type BoardUnit } from '../data/leaderboards.ts';
import { formatDollars } from './money.ts';

export interface BoardEntry {
    rank: number;
    name: string;
    value: number;
}

export interface Board {
    top: BoardEntry[];
    // This player's own place, also when it is below the top.
    you: BoardEntry | null;
}

export function scoreText(value: number, unit: BoardUnit): string {
    switch (unit) {
        case 'dollars':
            return formatDollars(value);
        case 'days':
            return `${value} ${value === 1 ? 'DAY' : 'DAYS'}`;
        case 'points':
            return String(value);
    }
}

export function withMyScore(board: Board, name: string, value: number): Board {
    if (value <= (board.you?.value ?? 0)) {
        return board;
    }

    const others = board.top.filter((entry) => entry.name !== name);
    // Whoever got to a score first is ahead, so this one goes under its ties.
    const ahead = others.filter((entry) => entry.value >= value);
    const mine = { rank: ahead.length + 1, name, value };
    if (mine.rank > TOP_PLACES) {
        // Below the top, only the server knows the exact place.
        return { ...board, you: board.you && { ...board.you, value } };
    }

    const top = [...ahead, mine, ...others.slice(ahead.length)].slice(0, TOP_PLACES).map((entry, i) => ({ ...entry, rank: i + 1 }));
    return { top, you: mine };
}

// The line under a board: this player's place on it.
export function placeText(board: Board, unit: BoardUnit, best: number): string {
    if (board.you) {
        const text = `YOU ARE #${board.you.rank}`;
        return board.you.rank > TOP_PLACES ? `${text}: ${scoreText(board.you.value, unit)}` : text;
    }

    return best > 0 ? `YOUR BEST: ${scoreText(best, unit)}` : 'NO SCORE HERE YET';
}
