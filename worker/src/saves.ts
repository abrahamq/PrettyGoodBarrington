export const SAVE_MAX_LENGTH = 16 * 1024;

export interface StoredSave {
    save: Record<string, unknown> | null;
    updatedAt: string | null;
}

// The server does not read the save's fields, so a new save version needs no change here.
export function isValidSave(value: unknown): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false;
    }
    return Number.isInteger((value as Record<string, unknown>).version) && JSON.stringify(value).length <= SAVE_MAX_LENGTH;
}

export async function readSave(db: D1Database, playerId: number): Promise<StoredSave> {
    const row = await db
        .prepare('SELECT save_json, save_updated_at FROM players WHERE id = ?')
        .bind(playerId)
        .first<{ save_json: string | null; save_updated_at: string | null }>();

    return { save: row?.save_json ? JSON.parse(row.save_json) : null, updatedAt: row?.save_updated_at ?? null };
}

// `base` is the updatedAt that the device last saw (null for "no save yet"). With a base, the write happens only if
// the stored save is still that one, so a device with an old save cannot replace a newer save from another device.
// Without a base (undefined), the write always happens: the player picked this save.
export async function writeSave(
    db: D1Database, playerId: number, save: Record<string, unknown>, base?: string | null, now = new Date()
): Promise<string | null> {
    const stored = await db.prepare('SELECT save_updated_at FROM players WHERE id = ?').bind(playerId).first<string | null>('save_updated_at');
    // Two writes in the same millisecond must still get different times, or the second device would not see the first.
    const at = new Date(Math.max(now.getTime(), stored ? Date.parse(stored) + 1 : 0)).toISOString();
    const written = await db
        .prepare(
            'UPDATE players SET save_json = ?1, save_updated_at = ?2, updated_at = ?2 ' +
            'WHERE id = ?3 AND (?4 = 0 OR save_updated_at IS ?5) RETURNING id'
        )
        .bind(JSON.stringify(save), at, playerId, base === undefined ? 0 : 1, base ?? null)
        .first();

    return written ? at : null;
}
