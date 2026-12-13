// Breakfast Rush hit testing: which kitchen thing is under the pointer. No Phaser here.
// The prototype's hit boxes are its drawn sizes, and several are smaller than a fingertip (PLAN.md asks for at
// least 24 game pixels). Every box grows to at least 24x24 around its center, and when grown boxes overlap
// (the four meat rows are only 13-16 pixels apart), the box whose center is closest to the pointer wins.
import { KITCHEN } from '../data/breakfast.ts';
import { dropTargets, type BreadKind, type BreakfastState, type Target } from './breakfast.ts';

export const MIN_TARGET = 24;

export interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface Candidate {
    target: Target;
    box: Box;
}

const SOURCES: Candidate[] = [
    { target: { kind: 'carton' }, box: { x: 160, y: 82, width: 46, height: 22 } },
    { target: { kind: 'sausageTray' }, box: { x: 220, y: 84, width: 42, height: 20 } },
    { target: { kind: 'baconPack' }, box: { x: 276, y: 88, width: 40, height: 16 } },
    { target: { kind: 'potatoes' }, box: { x: 22, y: 70, width: 74, height: 34 } },
    ...(Object.entries(KITCHEN.loafX) as [BreadKind, number][]).map(([bread, x]) => ({
        target: { kind: 'loaf', bread } as Target,
        box: { x, y: 76, width: 44, height: 24 }
    }))
];

export const TRASH_BOX: Box = { x: 312, y: 240, width: 84, height: 24 };
export const PASS_BOX: Box = { x: 4, y: 246, width: 298, height: 24 };

export function basketBox(index: number): Box {
    return { x: KITCHEN.basketX[index], y: 126, width: 44, height: 64 };
}

export function slotBox(index: number): Box {
    return { x: KITCHEN.slotX[index] - 1, y: 106, width: 28, height: 22 };
}

export function leverBox(index: number): Box {
    return { x: KITCHEN.slotX[index] + 6, y: 146, width: 14, height: 32 };
}

export function plateBox(index: number): Box {
    return { x: KITCHEN.plateX[index] - 2, y: 200, width: 100, height: 30 };
}

function eggBox(index: number): Box {
    const [x, y] = KITCHEN.eggSpots[index];
    return { x: x + 1, y: y + 1, width: 27, height: 18 };
}

function meatBox(index: number, kind: 'bacon' | 'sausage'): Box {
    const [x, y] = KITCHEN.meatRows[index];
    return kind === 'bacon' ? { x, y: y + 1, width: 54, height: 11 } : { x, y: y + 1, width: 38, height: 8 };
}

// What can be pressed or tapped right now, with nothing in hand.
export function pressCandidates(state: BreakfastState): Candidate[] {
    const candidates = [...SOURCES];

    state.eggs.forEach((egg, index) => egg && candidates.push({ target: { kind: 'egg', index }, box: eggBox(index) }));
    state.meats.forEach((meat, index) => meat && candidates.push({ target: { kind: 'meat', index }, box: meatBox(index, meat.kind) }));
    state.baskets.forEach((basket, index) => basket && candidates.push({ target: { kind: 'basket', index }, box: basketBox(index) }));
    state.slots.forEach((slot, index) => {
        if (slot) {
            candidates.push({ target: { kind: 'lever', index }, box: leverBox(index) });
            if (!slot.down) {
                candidates.push({ target: { kind: 'slot', index }, box: slotBox(index) });
            }
        }
    });
    state.plates.forEach((_plate, index) => candidates.push({ target: { kind: 'plate', index }, box: plateBox(index) }));
    candidates.push({ target: { kind: 'trash' }, box: TRASH_BOX });

    return candidates;
}

// Where the held item can be dropped right now.
export function dropCandidates(state: BreakfastState): Candidate[] {
    return dropTargets(state).map((target) => ({ target, box: dropBox(target) }));
}

export function dropBox(target: Target): Box {
    switch (target.kind) {
        case 'slot':
            return slotBox(target.index);
        case 'basket':
            return basketBox(target.index);
        case 'plate':
            return plateBox(target.index);
        case 'pass':
            return PASS_BOX;
        default:
            return TRASH_BOX;
    }
}

// Grows a box to at least MIN_TARGET in each direction, keeping its center.
export function grow(box: Box): Box {
    const width = Math.max(box.width, MIN_TARGET);
    const height = Math.max(box.height, MIN_TARGET);
    return { x: box.x - (width - box.width) / 2, y: box.y - (height - box.height) / 2, width, height };
}

// The candidate under (x, y), using grown boxes; the closest center wins when boxes overlap.
export function pickTarget(candidates: Candidate[], x: number, y: number): Target | null {
    let best: Candidate | null = null;
    let bestDistance = Infinity;

    for (const candidate of candidates) {
        const box = grow(candidate.box);
        if (x < box.x || x >= box.x + box.width || y < box.y || y >= box.y + box.height) {
            continue;
        }
        const dx = x - (box.x + box.width / 2);
        const dy = y - (box.y + box.height / 2);
        const distance = dx * dx + dy * dy;
        if (distance < bestDistance) {
            best = candidate;
            bestDistance = distance;
        }
    }

    return best?.target ?? null;
}
