// A player: an account and its name. Their scores are in boards.ts. The columns tips_cents and submitted_at are from
// the one leaderboard before that, and nothing reads them now.
export const PLAYER_COLUMNS = 'id, name';

export interface Player {
    id: number;
    name: string;
}

export type PlayerRow = Player;

export function toPlayer(row: PlayerRow): Player {
    return { id: row.id, name: row.name };
}
