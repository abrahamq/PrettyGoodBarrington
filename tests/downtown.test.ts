// Checks the generated downtown map: its size and layers, that every stop can be reached on foot
// from the start point, and that every place the player can stand has a street name.
import { describe, expect, it } from 'vitest';
import { CAT_KEYS, HANDYMAN_KEY, JUNK_GUY_KEY, JACK, NPC_KEYS, TOWNSFOLK_KEYS } from '../src/art/people.ts';
import { LINES } from '../src/data/dialogue.ts';
import { isInTown } from '../src/data/schedules.ts';
import { STOPS } from '../src/data/stops.ts';
import { DIRECTIONS, findPath, isWalkable, neighbor, type Tile } from '../src/logic/grid.ts';
import { buildDowntownMap } from '../src/map/downtown.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/layout.ts';
import { readMap, withOnly, zoneLabelAt } from '../src/map/tiled.ts';
import { TILE_NAMES, tileGid } from '../src/map/tileset.ts';

const map = buildDowntownMap();
const info = readMap(map);

function standingSpots(target: { col: number; row: number; width: number; height: number }): Tile[] {
    const spots: Tile[] = [];

    for (let row = target.row; row < target.row + target.height; row++) {
        for (let col = target.col; col < target.col + target.width; col++) {
            for (const direction of DIRECTIONS) {
                spots.push(neighbor({ col, row }, direction));
            }
        }
    }

    return spots;
}

describe('buildDowntownMap', () => {
    it('is 60x24 tiles of 16 pixels', () => {
        expect([map.width, map.height, map.tilewidth, map.tileheight]).toEqual([60, 24, 16, 16]);
    });

    it('is bigger than the 480x270 view in both directions, so the camera always has map to show', () => {
        expect(map.width * map.tilewidth).toBeGreaterThan(GAME_WIDTH);
        expect(map.height * map.tileheight).toBeGreaterThan(GAME_HEIGHT);
    });

    it('has the planned layers', () => {
        expect(map.layers.map((layer) => layer.name)).toEqual(['ground', 'buildings', 'decor', 'interactables', 'zones', 'labels']);
    });

    it('starts the player on a walkable tile', () => {
        expect(isWalkable(info.grid, info.spawn)).toBe(true);
    });

    it('has exactly one interactable for each stop', () => {
        for (const stop of STOPS) {
            const matches = info.interactables.filter((item) => item.stopId === stop.id);
            expect(matches, stop.id).toHaveLength(1);
        }
    });

    it('keeps every door, NPC, and sign on its tile', () => {
        const placed = info.interactables.map((item) => [
            item.kind, item.stopId ?? item.dialogueId ?? item.sideGameId ?? (item.home ? 'home' : item.leaderboard ? 'leaderboard' : ''), item.col, item.row, item.width, item.height
        ]);

        expect(placed).toEqual([
            ['door', 'mahaiwe', 5, 12, 3, 1],
            ['sign', 'leaderboard', 20, 12, 1, 1],
            ['door', 'soco', 17, 12, 1, 1],
            ['door', 'bizen', 18, 4, 1, 1],
            ['door', 'cocos', 30, 12, 1, 1],
            ['door', 'baba', 31, 4, 1, 1],
            ['door', 'home', 35, 12, 2, 1],
            ['door', 'steam', 38, 12, 2, 1],
            ['door', 'gbeats', 44, 12, 1, 1],
            ['door', 'coop', 55, 19, 1, 1],
            ['npc', 'packTruck', 11, 16, 1, 1],
            ['sign', 'sign-railroad', 21, 12, 1, 1],
            ['sign', 'sign-river', 23, 19, 1, 1],
            ['sign', 'sign-bridge', 46, 17, 1, 1],
            ['npc', 'riverwalk', 20, 21, 1, 1],
            ['npc', 'local', 37, 16, 1, 1],
            ['npc', 'dog', 27, 16, 1, 1],
            ['npc', 'cat', 2, 3, 2, 1],
            ['npc', 'shepherd', 28, 17, 1, 1],
            ['npc', 'jacob', 44, 16, 1, 1],
            ['npc', 'candice', 33, 13, 1, 1],
            ['npc', 'meghan', 13, 5, 1, 1],
            ['npc', 'abraham', 14, 5, 1, 1],
            ['npc', 'chris', 15, 5, 1, 1],
            ['npc', 'pipeBurst', 42, 13, 1, 1],
            ['sign', 'gb-hedge', 51, 10, 6, 3],
            ['npc', 'hedgeTrim', 58, 11, 1, 1]
        ]);
        expect(info.spawn).toEqual({ col: 35, row: 13 });
    });

    it('draws a door tile under every door, and never a wall-only doorway', () => {
        const decor = map.layers.find((layer) => layer.name === 'decor');
        const doorGids = TILE_NAMES.filter((name) => name.startsWith('door')).map((name) => tileGid(name));

        for (const door of info.interactables.filter((item) => item.kind === 'door')) {
            for (let col = door.col; col < door.col + door.width; col++) {
                const gid = decor?.type === 'tilelayer' ? decor.data[door.row * map.width + col] : 0;
                expect(doorGids, `${door.stopId} at ${col},${door.row}`).toContain(gid);
            }
        }
    });

    it('lets the player walk up to every door, NPC, and sign from the start', () => {
        for (const item of info.interactables) {
            const path = findPath(info.grid, info.spawn, standingSpots(item));
            expect(path, `${item.kind} at ${item.col},${item.row}`).not.toBeNull();
        }
    });

    it('lets the player walk straight from Railroad Street to the SoCo door', () => {
        const path = findPath(info.grid, { col: 22, row: 6 }, [{ col: 18, row: 6 }]);

        expect(path).not.toBeNull();
        expect(path?.length).toBeLessThanOrEqual(5);
    });

    it('centers the two doors under the noodle bar, the same distance from the building\'s edges', () => {
        const home = info.interactables.find((item) => item.home);
        const steam = info.interactables.find((item) => item.stopId === 'steam');
        const [left, right] = [35 * 16, 40 * 16];

        expect(home?.centerX).toBe(left + 14);
        expect(steam?.centerX).toBe(right - 14);
    });

    it('opens every door onto the tile below it', () => {
        for (const door of info.interactables.filter((item) => item.kind === 'door')) {
            expect(isWalkable(info.grid, { col: door.col, row: door.row + 1 })).toBe(true);
        }
    });

    it('gives every walkable tile a street name', () => {
        for (let row = 0; row < info.height; row++) {
            for (let col = 0; col < info.width; col++) {
                if (isWalkable(info.grid, { col, row })) {
                    expect(zoneLabelAt(info, { col, row }), `${col},${row}`).not.toBe('');
                }
            }
        }
    });

    it('only uses NPC textures and dialogue lines that exist', () => {
        for (const item of info.interactables) {
            if (item.npc) {
                expect([...NPC_KEYS, ...TOWNSFOLK_KEYS, ...CAT_KEYS, JACK.key, HANDYMAN_KEY, JUNK_GUY_KEY]).toContain(item.npc);
            }
            if (item.dialogueId) {
                expect(Object.keys(LINES)).toContain(item.dialogueId);
            }
        }
    });

    it('puts Jack and his side game at the east edge of the map', () => {
        const jack = info.interactables.find((item) => item.npc === JACK.key);

        expect(jack?.sideGameId).toBe('hedgeTrim');
        expect(jack?.col).toBeGreaterThanOrEqual(info.width - 2);
    });

    it('puts a name board on every building stop', () => {
        const boards = info.nameplates.map((plate) => plate.stopId);

        expect(boards.sort()).toEqual(['baba', 'bizen', 'cocos', 'coop', 'gbeats', 'mahaiwe', 'soco', 'steam']);
    });
});

describe('townsfolk on Main Street', () => {
    const npcsOn = (weekday: string) =>
        withOnly(readMap(map), (npc) => isInTown(npc, weekday)).interactables.filter((item) => item.kind === 'npc').map((item) => item.npc);

    it.each([
        ['MON', 'npc-jacob'], ['TUE', 'npc-jacob'],
        ['WED', 'npc-candice'], ['SUN', 'npc-candice'],
        ['FRI', 'npc-meghan'], ['SAT', 'npc-meghan'],
        ['FRI', 'npc-abraham'], ['SAT', 'npc-abraham']
    ])('on %s, %s is out', (weekday, npc) => {
        expect(npcsOn(weekday)).toContain(npc);
    });

    it('leaves each one off the map on the other days', () => {
        for (const weekday of ['SAT', 'SUN', 'WED', 'THU', 'FRI']) {
            expect(npcsOn(weekday)).not.toContain('npc-jacob');
        }
        for (const weekday of ['SAT', 'MON', 'TUE', 'THU', 'FRI']) {
            expect(npcsOn(weekday)).not.toContain('npc-candice');
        }
        for (const weekday of ['SUN', 'MON', 'TUE', 'WED', 'THU']) {
            expect(npcsOn(weekday)).not.toContain('npc-meghan');
            expect(npcsOn(weekday)).not.toContain('npc-abraham');
        }
    });

    it('keeps the everyday NPCs out every day', () => {
        for (const weekday of ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI']) {
            expect(npcsOn(weekday)).toEqual(expect.arrayContaining(['npc-local', 'npc-dog', 'npc-ranger']));
        }
    });
});
