// Checks who is in town on which day, and that someone who is away leaves a free tile on the map.
import { describe, expect, it } from 'vitest';
import { HANDYMAN_KEY, JUNK_GUY_KEY } from '../src/art/people.ts';
import { NEXT_VISIT } from '../src/data/dialogue.ts';
import { isInTown } from '../src/data/schedules.ts';
import { isWalkable } from '../src/logic/grid.ts';
import { buildDowntownMap } from '../src/map/downtown.ts';
import { interactableAt, readMap, withOnly } from '../src/map/tiled.ts';

const WEEK = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const SPOT = { col: 42, row: 13 };

describe('isInTown', () => {
    it('brings the handyman on Tuesdays and Thursdays only, and has a line about the next visit for each', () => {
        const days = WEEK.filter((day) => isInTown(HANDYMAN_KEY, day));

        expect(days).toEqual(['TUE', 'THU']);
        expect(Object.keys(NEXT_VISIT.pipeBurst ?? {})).toEqual(days);
    });

    it('brings the junk guy with his truck at weekends, and has a line about the next visit for each day', () => {
        const days = WEEK.filter((day) => isInTown(JUNK_GUY_KEY, day));

        expect(days).toEqual(['SAT', 'SUN']);
        expect(WEEK.filter((day) => isInTown('junk-truck', day))).toEqual(days);
        expect(Object.keys(NEXT_VISIT.packTruck ?? {})).toEqual(days);
    });

    it('brings Jack to mow on Mondays, Wednesdays and Fridays', () => {
        expect(WEEK.filter((day) => isInTown('npc-jack', day))).toEqual(['MON', 'WED', 'FRI']);
    });

    it('brings the townsfolk on their two days each', () => {
        expect(WEEK.filter((day) => isInTown('npc-jacob', day))).toEqual(['MON', 'TUE']);
        expect(WEEK.filter((day) => isInTown('npc-candice', day))).toEqual(['WED', 'SUN']);
        expect(WEEK.filter((day) => isInTown('npc-meghan', day))).toEqual(['FRI', 'SAT']);
        expect(WEEK.filter((day) => isInTown('npc-abraham', day))).toEqual(['FRI', 'SAT']);
        expect(WEEK.filter((day) => isInTown('npc-chris', day))).toEqual(['SAT']);
    });

    it('keeps everyone else in town all week', () => {
        expect(WEEK.every((day) => isInTown('npc-local', day))).toBe(true);
    });
});

describe('withOnly', () => {
    const info = readMap(buildDowntownMap());

    it('leaves a free tile where someone is away, and changes nothing else', () => {
        const without = withOnly(info, (npc) => isInTown(npc, 'MON'));

        expect(isWalkable(without.grid, SPOT)).toBe(true);
        expect(interactableAt(without, SPOT)).toBeUndefined();
        const away = info.interactables.filter((item) => item.kind === 'npc' && item.npc !== undefined && !isInTown(item.npc, 'MON'));
        expect(away.map((item) => item.npc).sort()).toEqual(['npc-abraham', 'npc-candice', 'npc-chris', 'npc-handyman', 'npc-junkman', 'npc-meghan']);
        expect(without.interactables).toHaveLength(info.interactables.length - away.length);
        expect(isWalkable(info.grid, SPOT)).toBe(false);
    });

    it('has the handyman block his tile when he is in town', () => {
        const here = withOnly(info, (npc) => isInTown(npc, 'THU'));

        expect(isWalkable(here.grid, SPOT)).toBe(false);
        expect(interactableAt(here, SPOT)?.sideGameId).toBe('pipeBurst');
    });
});

describe('parked vehicles', () => {
    const info = readMap(buildDowntownMap());
    const parkedOn = (day: string) => withOnly(info, (key) => isInTown(key, day));

    it.each(WEEK)('blocks every tile of every vehicle parked on %s', (day) => {
        const today = parkedOn(day);

        for (const { key, col, row, width, height } of today.vehicles) {
            for (let c = col; c < col + width; c++) {
                for (let r = row; r < row + height; r++) {
                    expect(isWalkable(today.grid, { col: c, row: r }), `${key} at ${c}, ${r}`).toBe(false);
                }
            }
        }
    });

    it.each(WEEK)('parks the right ones on %s, and frees the tiles of the others', (day) => {
        const isWeekend = ['SAT', 'SUN'].includes(day);
        const today = parkedOn(day);

        expect(today.vehicles.map((vehicle) => vehicle.key)).toEqual(isWeekend ? ['junk-truck', 'car-red'] : ['car-blue']);
        expect(isWalkable(today.grid, { col: 6, row: 15 })).toBe(isWeekend);
        expect(isWalkable(today.grid, { col: 12, row: 15 })).toBe(!isWeekend);
        // The junk truck's driver stands below its cab.
        expect(isWalkable(today.grid, { col: 11, row: 16 })).toBe(!isWeekend);
        expect(isWalkable(today.grid, { col: 30, row: 14 })).toBe(!isWeekend);
        // The sidewalk in front of Coco's stays open.
        expect(isWalkable(today.grid, { col: 30, row: 13 })).toBe(true);
    });
});
