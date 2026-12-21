// Press Start 2P letters for the Scoop Stack flavor board, copied pixel for pixel from the game's font at 8px.
// The board draws its names from these instead of the browser's text, which can come out soft or smudged on
// some screens once the game is scaled up. Only the letters the flavor names use are here.
import type { GameObjects, Scene } from 'phaser';
import { colorNumber, type ColorName } from '../palette.ts';

export const GLYPHS: Record<string, string[]> = {
    A: ['..###...', '.##.##..', '##...##.', '##...##.', '#######.', '##...##.', '##...##.'],
    B: ['######..', '##...##.', '##...##.', '######..', '##...##.', '##...##.', '######..'],
    C: ['..####..', '.##..##.', '##......', '##......', '##......', '.##..##.', '..####..'],
    D: ['#####...', '##..##..', '##...##.', '##...##.', '##...##.', '##..##..', '#####...'],
    E: ['#######.', '##......', '##......', '######..', '##......', '##......', '#######.'],
    H: ['##...##.', '##...##.', '##...##.', '#######.', '##...##.', '##...##.', '##...##.'],
    I: ['.######.', '...##...', '...##...', '...##...', '...##...', '...##...', '.######.'],
    K: ['##...##.', '##..##..', '##.##...', '####....', '#####...', '##.###..', '##..###.'],
    L: ['.##.....', '.##.....', '.##.....', '.##.....', '.##.....', '.##.....', '.######.'],
    M: ['##...##.', '###.###.', '#######.', '##.#.##.', '##.#.##.', '##...##.', '##...##.'],
    N: ['##...##.', '###..##.', '####.##.', '##.####.', '##..###.', '##...##.', '##...##.'],
    O: ['.#####..', '##...##.', '##...##.', '##...##.', '##...##.', '##...##.', '.#####..'],
    P: ['######..', '##...##.', '##...##.', '##...##.', '######..', '##......', '##......'],
    R: ['######..', '##...##.', '##...##.', '##..###.', '#####...', '##.###..', '##..###.'],
    S: ['.#####..', '##...##.', '##......', '.#####..', '.....##.', '##...##.', '.#####..'],
    T: ['.######.', '...##...', '...##...', '...##...', '...##...', '...##...', '...##...'],
    V: ['##...##.', '##...##.', '##...##.', '###.###.', '.#####..', '..###...', '...#....'],
    W: ['##.#.##.', '##.#.##.', '##.#.##.', '##.#.##.', '#######.', '###.###.', '.#...#..'],
    Y: ['.##..##.', '.##..##.', '.##..##.', '..####..', '...##...', '...##...', '...##...'],
};

// One letter is 8 pixels wide, as in the font.
const ADVANCE = 8;

// Draws `text` (capitals from the flavor names, and spaces) with its top-left at x, y, every pixel solid.
export function addBoardText(scene: Scene, x: number, y: number, text: string, color: ColorName): GameObjects.Graphics {
    const graphics = scene.add.graphics({ x, y });
    graphics.fillStyle(colorNumber(color));

    [...text].forEach((letter, i) => {
        (GLYPHS[letter] ?? []).forEach((row, dy) => {
            [...row].forEach((pixel, dx) => {
                if (pixel === '#') {
                    graphics.fillRect(i * ADVANCE + dx, dy, 1, 1);
                }
            });
        });
    });

    return graphics;
}
