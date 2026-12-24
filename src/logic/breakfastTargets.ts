// Breakfast Rush hit testing: which kitchen thing is under the pointer. No Phaser here.
// The prototype's hit boxes are its drawn sizes, and several are smaller than a fingertip (PLAN.md asks for at
// least 24 game pixels). Every box grows to at least 24x24 around its center, and when grown boxes overlap
// (the four meat rows are only 13-16 pixels apart), the box whose center is closest to the pointer wins.
import { KITCHEN } from '../data/breakfast.ts';
import { GAME_HEIGHT } from '../layout.ts';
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

// The shelf over the griddle holds, left to right, the sausage tray, the bacon pack and the egg carton.
const SOURCES: Candidate[] = [
    { target: { kind: 'sausageTray' }, box: { x: 160, y: 84, width: 42, height: 20 } },
    { target: { kind: 'baconPack' }, box: { x: 216, y: 88, width: 40, height: 16 } },
    { target: { kind: 'carton' }, box: { x: 270, y: 82, width: 46, height: 22 } },
    { target: { kind: 'potatoes' }, box: { x: 22, y: 70, width: 74, height: 34 } },
    ...(Object.entries(KITCHEN.loafX) as [BreadKind, number][]).map(([bread, x]) => ({
        target: { kind: 'loaf', bread } as Target,
        box: loafBox(x)
    }))
];

// The trash can, and the open counter around it between the plates and the QUIT button.
export const TRASH_BOX: Box = { x: 318, y: 200, width: 78, height: 70 };
// The serve pass as it is drawn, along the bottom edge of the game.
export const PASS_BOX: Box = { x: 4, y: 246, width: 298, height: 24 };
// Where letting go of a plate serves it: from a little above the pass, across to the trash can, and on past the left
// and bottom edges of the game. An iPad has a black bar below the game, and a finger dragging down often ends in it.
const OFF_SCREEN = 500;
const PASS_TOP = 240;
export const PASS_DROP_BOX: Box = {
    x: -OFF_SCREEN, y: PASS_TOP, width: OFF_SCREEN + TRASH_BOX.x, height: GAME_HEIGHT - PASS_TOP + OFF_SCREEN
};

export function basketBox(index: number): Box {
    return { x: KITCHEN.basketX[index], y: 126, width: 44, height: 64 };
}

// The loaves sit edge to edge, so each one's box is its whole share of the bread shelf, from just above the loaf
// down to the top of the toaster.
export function loafBox(x: number): Box {
    return { x: x - 2, y: 74, width: 46, height: 44 };
}

// Each toaster slot owns a 30-pixel column: the top half (the slot and the slice above it) and the bottom half
// (its lever). A slice that is down owns the whole column, so a tap anywhere on it pops the slice up.
const COLUMN = { top: 118, middle: 156, bottom: 190, width: 30 };

export function columnBox(index: number): Box {
    return { x: KITCHEN.slotX[index] - 2, y: COLUMN.top, width: COLUMN.width, height: COLUMN.bottom - COLUMN.top };
}

export function slotBox(index: number): Box {
    return { x: KITCHEN.slotX[index] - 2, y: COLUMN.top, width: COLUMN.width, height: COLUMN.middle - COLUMN.top };
}

export function leverBox(index: number): Box {
    return { x: KITCHEN.slotX[index] - 2, y: COLUMN.middle, width: COLUMN.width, height: COLUMN.bottom - COLUMN.middle };
}

// Where a press takes a plate and a drop lands on it: from the griddle's edge down to where serving starts. The three
// plates sit edge to edge, from the left edge of the game to the trash can.
const PLATE_EDGES = [0, 109, 211, TRASH_BOX.x];
const PLATE_TOP = 192;

export function plateHitBox(index: number): Box {
    const x = PLATE_EDGES[index];
    return { x, y: PLATE_TOP, width: PLATE_EDGES[index + 1] - x, height: PASS_TOP - PLATE_TOP };
}

// A plate as it is drawn.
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
        if (slot?.down) {
            candidates.push({ target: { kind: 'lever', index }, box: columnBox(index) });
        } else if (slot) {
            candidates.push({ target: { kind: 'lever', index }, box: leverBox(index) });
            candidates.push({ target: { kind: 'slot', index }, box: slotBox(index) });
        }
    });
    state.plates.forEach((_plate, index) => candidates.push({ target: { kind: 'plate', index }, box: plateHitBox(index) }));
    candidates.push({ target: { kind: 'trash' }, box: TRASH_BOX });

    return candidates;
}

// Where the held item can be dropped right now.
export function dropCandidates(state: BreakfastState): Candidate[] {
    return dropTargets(state).map((target) => ({ target, box: hitBox(target) }));
}

function hitBox(target: Target): Box {
    return target.kind === 'pass' ? PASS_DROP_BOX : target.kind === 'plate' ? plateHitBox(target.index) : dropBox(target);
}

// A drop place as it is drawn. The pass and the plates take drops from a bigger area (hitBox).
export function dropBox(target: Target): Box {
    switch (target.kind) {
        case 'slot':
            return columnBox(target.index);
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
