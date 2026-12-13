// Checks how a thumb's offset from the joystick's center becomes a walking direction and a knob position.
import { describe, expect, it } from 'vitest';
import { knobOffset, stickDirection } from '../src/logic/joystick.ts';

describe('stickDirection', () => {
    it('is null inside the 8-pixel dead zone', () => {
        expect(stickDirection(0, 0, null)).toBeNull();
        expect(stickDirection(7, 0, null)).toBeNull();
        expect(stickDirection(5, 6, null)).toBeNull();
        expect(stickDirection(8, 0, null)).toBe('right');
    });

    it('points the way the thumb pushes', () => {
        expect(stickDirection(20, 0, null)).toBe('right');
        expect(stickDirection(-20, 0, null)).toBe('left');
        expect(stickDirection(0, 20, null)).toBe('down');
        expect(stickDirection(0, -20, null)).toBe('up');
    });

    it('picks the bigger axis when nothing is held', () => {
        expect(stickDirection(20, 19, null)).toBe('right');
        expect(stickDirection(19, 20, null)).toBe('down');
    });

    it('keeps the current axis until the other one is 25% bigger', () => {
        expect(stickDirection(20, 25, 'right')).toBe('right');
        expect(stickDirection(20, 26, 'right')).toBe('down');
        expect(stickDirection(25, 20, 'down')).toBe('down');
        expect(stickDirection(26, 20, 'down')).toBe('right');
    });

    it('turns around on the same axis at once', () => {
        expect(stickDirection(-20, 0, 'right')).toBe('left');
    });

    it('lets go when the thumb comes back to the middle', () => {
        expect(stickDirection(5, 5, 'up')).toBeNull();
    });
});

describe('knobOffset', () => {
    it('follows the thumb inside the ring', () => {
        expect(knobOffset(6, -8, 22)).toEqual({ x: 6, y: -8 });
    });

    it('stops at the edge of the ring, on whole pixels', () => {
        expect(knobOffset(60, 0, 22)).toEqual({ x: 22, y: 0 });
        expect(knobOffset(60, 80, 22)).toEqual({ x: 13, y: 17 });
    });
});
