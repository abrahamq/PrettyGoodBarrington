// The leaderboards: each player's best score on each board, and the top 5 of every board.
// The game sends its scores along with each save (index.ts), and a score here only goes up.
export const TOP = 5;

// The largest value each board takes. Money is in cents. The ids match src/data/leaderboards.ts in the game.
const MAX_CENTS = 10_000_000;
const MAX_POINTS = 1_000_000;
export const BOARD_LIMITS: Record<string, number> = {
    money: MAX_CENTS,
    soco: MAX_CENTS,
    cocos: MAX_CENTS,
    steam: MAX_CENTS,
    baba: MAX_CENTS,
    gbeats: MAX_CENTS,
    bizen: MAX_CENTS,
    mahaiwe: MAX_POINTS,
    bush: MAX_POINTS,
    pipe: MAX_POINTS,
    truck: MAX_POINTS,
    days: 10_000
};

export interface Entry {
    rank: number;
    name: string;
    value: number;
}

export interface Board {
    top: Entry[];
    you: Entry | null;
}

interface RankedRow extends Entry {
    board: string;
    player_id: number;
}

// A board that is not known, or a value that makes no sense, is left out; the rest still count.
export async function recordScores(db: D1Database, playerId: number, scores: unknown, now = new Date()): Promise<void> {
    const good = Object.entries(typeof scores === 'object' && scores !== null ? scores : {})
        .filter(([board, value]) => Object.hasOwn(BOARD_LIMITS, board) && Number.isInteger(value) && value > 0 && value <= BOARD_LIMITS[board]);
    if (good.length === 0) {
        return;
    }

    await db
        .prepare(
            `INSERT INTO bests (player_id, board, value, reached_at) VALUES ${good.map(() => '(?, ?, ?, ?)').join(', ')} ` +
            'ON CONFLICT (player_id, board) DO UPDATE SET value = excluded.value, reached_at = excluded.reached_at ' +
            'WHERE excluded.value > bests.value'
        )
        .bind(...good.flatMap(([board, value]) => [playerId, board, value, now.toISOString()]))
        .run();
}

// Every board: the best scores first, then whoever got there first.
export async function allBoards(db: D1Database, playerId: number | null): Promise<Record<string, Board>> {
    const { results } = await db
        .prepare(
            'SELECT board, player_id, name, value, rank FROM (' +
            'SELECT board, player_id, name, value, ' +
            'ROW_NUMBER() OVER (PARTITION BY board ORDER BY value DESC, reached_at ASC, player_id ASC) AS rank ' +
            'FROM bests JOIN players ON players.id = bests.player_id' +
            ') WHERE rank <= ?1 OR player_id = ?2 ORDER BY board, rank'
        )
        .bind(TOP, playerId ?? -1)
        .all<RankedRow>();

    const boards: Record<string, Board> = Object.fromEntries(Object.keys(BOARD_LIMITS).map((id) => [id, { top: [], you: null }]));
    for (const { board, player_id, rank, name, value } of results) {
        const entry = { rank, name, value };
        if (rank <= TOP) {
            boards[board]?.top.push(entry);
        }
        if (player_id === playerId && boards[board]) {
            boards[board].you = entry;
        }
    }

    return boards;
}
