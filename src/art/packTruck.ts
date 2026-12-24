// The pictures for Pack the Truck, all painted PNGs in public/assets/sprites: each piece of junk the way up it is listed
// in src/data/packTruck.ts, the house and street, and the truck with a bed for each level.
import { JUNK_KINDS, PACK_LEVELS, type JunkKind } from '../data/packTruck.ts';

export const PACK_STREET_KEY = 'pack-street';

export function junkKey(kind: JunkKind): string {
    return `junk-${kind}`;
}

export function packTruckKey(level: number): string {
    return `pack-truck-${level}`;
}

export const PACK_TRUCK_KEYS: readonly string[] = [
    PACK_STREET_KEY, ...JUNK_KINDS.map(junkKey), ...PACK_LEVELS.map((_, i) => packTruckKey(i + 1))
];
