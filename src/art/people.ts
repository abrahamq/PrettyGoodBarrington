// Placeholder art for the player and NPCs. Every character frame is 16x24 pixels, feet on the bottom row,
// with a 1-pixel ink outline. The scooper, the local with the red cap and backpack, and the dog are copied from
// docs/mocks/Overworld.dc.html; the other shopkeepers reuse the front-facing body of that mockup's passers-by
// with different colors.
// The player is one of three boys (src/data/characters.ts). Each stands at his own height inside the frame:
// the 5-year-old is 16 pixels tall, the 11-year-old 20, and the 15-year-old 24, as tall as the adults.
import type { CharacterId } from '../data/characters.ts';
import { drawLayers, type Layer, type PixelTarget } from './paint.ts';
import type { ColorName } from '../palette.ts';

export const CHARACTER_WIDTH = 16;
export const CHARACTER_HEIGHT = 24;

// Rows of each player spritesheet, top to bottom. Each row has 3 frames: standing, left foot, right foot.
export const PLAYER_ROWS = ['down', 'left', 'right', 'up'] as const;
export const PLAYER_FRAMES_PER_ROW = 3;
export const PLAYER_SHEET_WIDTH = CHARACTER_WIDTH * PLAYER_FRAMES_PER_ROW;
export const PLAYER_SHEET_HEIGHT = CHARACTER_HEIGHT * PLAYER_ROWS.length;

export type PlayerRow = (typeof PLAYER_ROWS)[number];

const SHADOW: Layer = { color: 'ink', path: 'M1 23h14v1h-14z', alpha: 0.25 };

interface BoyArt {
    // Everything above the legs. The right-facing row mirrors `left`.
    views: Record<'down' | 'left' | 'up', Layer[]>;
    // Standing, left foot forward, right foot forward: seen from the front or back, and seen from the side.
    frontLegs: Layer[][];
    sideLegs: Layer[][];
}

const BOYS: Record<CharacterId, BoyArt> = {
    five: {
        views: {
            down: [
                { color: 'ink', path: 'M6 8h4v1h-4z M4 9h2v1h-2z M10 9h2v1h-2z M3 10h1v4h-1z M12 10h1v4h-1z M4 14h1v2h-1z M11 14h1v2h-1z M3 16h1v3h-1z M6 16h1v1h-1z M9 16h1v1h-1z M12 16h1v3h-1z M7 17h2v2h-2z M4 18h1v2h-1z M11 18h1v2h-1z' },
                { color: 'hairMousey', path: 'M6 9h4v2h-4z M4 10h2v2h-2z M10 10h2v2h-2z' },
                { color: 'skinFair', path: 'M6 11h4v3h-4z M4 12h1v2h-1z M11 12h1v2h-1z M5 13h1v2h-1z M10 13h1v2h-1z M6 14h1v1h-1z M9 14h1v1h-1z M4 17h1v1h-1z M11 17h1v1h-1z' },
                { color: 'eyeLightBrown', path: 'M5 12h1v1h-1z M10 12h1v1h-1z' },
                { color: 'brickMortar', path: 'M7 14h2v1h-2z' },
                { color: 'awning', path: 'M5 15h6v1h-6z M4 16h2v1h-2z M7 16h2v1h-2z M10 16h2v1h-2z M5 17h2v2h-2z M9 17h2v2h-2z' },
                { color: 'carBlue', path: 'M5 19h6v1h-6z' }
            ],
            left: [
                { color: 'ink', path: 'M6 8h4v1h-4z M4 9h2v1h-2z M10 9h2v1h-2z M3 10h1v4h-1z M12 10h1v4h-1z M4 14h1v1h-1z M9 14h3v1h-3z M5 15h1v1h-1z M10 15h1v1h-1z M4 16h1v4h-1z M11 16h1v4h-1z' },
                { color: 'hairMousey', path: 'M6 9h4v3h-4z M4 10h2v1h-2z M10 10h2v4h-2z M7 12h3v1h-3z M9 13h1v1h-1z' },
                { color: 'skinFair', path: 'M4 11h2v1h-2z M5 12h2v3h-2z M4 13h1v1h-1z M7 13h2v2h-2z M7 17h2v2h-2z' },
                { color: 'eyeLightBrown', path: 'M4 12h1v1h-1z' },
                { color: 'awning', path: 'M6 15h4v2h-4z M5 16h1v3h-1z M10 16h1v3h-1z M6 17h1v2h-1z M9 17h1v2h-1z' },
                { color: 'carBlue', path: 'M5 19h6v1h-6z' }
            ],
            up: [
                { color: 'ink', path: 'M6 8h4v1h-4z M4 9h2v1h-2z M10 9h2v1h-2z M3 10h1v4h-1z M12 10h1v4h-1z M4 14h1v2h-1z M11 14h1v2h-1z M3 16h1v3h-1z M12 16h1v3h-1z M4 18h1v2h-1z M11 18h1v2h-1z' },
                { color: 'hairMousey', path: 'M6 9h4v5h-4z M4 10h2v4h-2z M10 10h2v4h-2z' },
                { color: 'skinFair', path: 'M5 14h6v1h-6z M4 17h1v1h-1z M11 17h1v1h-1z' },
                { color: 'awning', path: 'M5 15h6v4h-6z M4 16h1v1h-1z M11 16h1v1h-1z' },
                { color: 'carBlue', path: 'M5 19h6v1h-6z' }
            ]
        },
        frontLegs: [
            [
                { color: 'ink', path: 'M4 20h1v2h-1z M7 20h2v3h-2z M11 20h1v2h-1z M3 22h1v2h-1z M12 22h1v2h-1z M4 23h3v1h-3z M9 23h3v1h-3z' },
                { color: 'skinFair', path: 'M5 21h2v1h-2z M9 21h2v1h-2z' },
                { color: 'carBlue', path: 'M5 20h2v1h-2z M9 20h2v1h-2z' },
                { color: 'whiteCream', path: 'M4 22h3v1h-3z M9 22h3v1h-3z' }
            ],
            [
                { color: 'ink', path: 'M4 20h1v1h-1z M7 20h2v3h-2z M11 20h1v2h-1z M3 21h1v2h-1z M4 22h3v1h-3z M12 22h1v2h-1z M9 23h3v1h-3z' },
                { color: 'skinFair', path: 'M9 21h2v1h-2z' },
                { color: 'carBlue', path: 'M5 20h2v1h-2z M9 20h2v1h-2z' },
                { color: 'whiteCream', path: 'M4 21h3v1h-3z M9 22h3v1h-3z' }
            ],
            [
                { color: 'ink', path: 'M4 20h1v2h-1z M7 20h2v3h-2z M11 20h1v1h-1z M12 21h1v2h-1z M3 22h1v2h-1z M9 22h3v1h-3z M4 23h3v1h-3z' },
                { color: 'skinFair', path: 'M5 21h2v1h-2z' },
                { color: 'carBlue', path: 'M5 20h2v1h-2z M9 20h2v1h-2z' },
                { color: 'whiteCream', path: 'M9 21h3v1h-3z M4 22h3v1h-3z' }
            ]
        ],
        sideLegs: [
            [
                { color: 'ink', path: 'M5 20h1v2h-1z M10 20h1v4h-1z M4 22h1v2h-1z M5 23h5v1h-5z' },
                { color: 'skinFair', path: 'M6 21h4v1h-4z' },
                { color: 'carBlue', path: 'M6 20h4v1h-4z' },
                { color: 'whiteCream', path: 'M5 22h5v1h-5z' }
            ],
            [
                { color: 'ink', path: 'M4 20h1v2h-1z M7 20h2v3h-2z M11 20h1v2h-1z M3 22h1v2h-1z M12 22h1v2h-1z M4 23h3v1h-3z M9 23h3v1h-3z' },
                { color: 'skinFair', path: 'M5 21h2v1h-2z M9 21h2v1h-2z' },
                { color: 'carBlue', path: 'M5 20h2v1h-2z M9 20h2v1h-2z' },
                { color: 'whiteCream', path: 'M4 22h3v1h-3z M9 22h3v1h-3z' }
            ],
            [
                { color: 'ink', path: 'M5 20h1v2h-1z M10 20h1v1h-1z M8 21h1v3h-1z M11 21h1v2h-1z M4 22h1v2h-1z M9 22h2v1h-2z M5 23h3v1h-3z' },
                { color: 'skinFair', path: 'M6 21h2v1h-2z' },
                { color: 'carBlue', path: 'M6 20h4v1h-4z' },
                { color: 'whiteCream', path: 'M9 21h2v1h-2z M5 22h3v1h-3z' }
            ]
        ]
    },
    eleven: {
        views: {
            down: [
                { color: 'ink', path: 'M5 4h6v1h-6z M3 5h2v1h-2z M11 5h2v1h-2z M2 6h1v5h-1z M13 6h1v5h-1z M3 11h1v1h-1z M12 11h1v1h-1z M4 12h1v1h-1z M11 12h1v1h-1z M2 13h2v1h-2z M12 13h2v1h-2z M1 14h1v4h-1z M14 14h1v4h-1z M2 18h2v1h-2z M12 18h2v1h-2z M3 19h1v1h-1z M12 19h1v1h-1z' },
                { color: 'hairBrown', path: 'M5 5h6v3h-6z M3 6h2v3h-2z M11 6h2v3h-2z M5 8h1v1h-1z M3 9h1v2h-1z M12 9h1v2h-1z' },
                { color: 'skinMid', path: 'M6 8h5v1h-5z M4 9h1v3h-1z M6 9h4v2h-4z M11 9h1v3h-1z M5 10h1v2h-1z M10 10h1v2h-1z M6 11h1v1h-1z M9 11h1v1h-1z M2 16h2v2h-2z M12 16h2v2h-2z' },
                { color: 'bark', path: 'M5 9h1v1h-1z M10 9h1v1h-1z' },
                { color: 'brickMortar', path: 'M7 11h2v1h-2z' },
                { color: 'skinTan', path: 'M5 12h6v1h-6z' },
                { color: 'teal', path: 'M4 13h8v6h-8z M2 14h2v2h-2z M12 14h2v2h-2z' },
                { color: 'carBlueDark', path: 'M4 19h8v1h-8z' }
            ],
            left: [
                { color: 'ink', path: 'M5 4h6v1h-6z M3 5h2v1h-2z M11 5h2v1h-2z M2 6h1v5h-1z M13 6h1v5h-1z M3 11h1v1h-1z M12 11h1v1h-1z M4 12h1v2h-1z M9 12h3v1h-3z M11 13h1v1h-1z M3 14h1v5h-1z M12 14h1v5h-1z M4 19h1v1h-1z M11 19h1v1h-1z' },
                { color: 'hairBrown', path: 'M5 5h6v3h-6z M3 6h2v2h-2z M11 6h2v5h-2z M6 8h5v1h-5z M7 9h4v1h-4z M8 10h3v2h-3z M11 11h1v1h-1z' },
                { color: 'skinMid', path: 'M3 8h3v1h-3z M4 9h3v3h-3z M3 10h1v1h-1z M7 10h1v2h-1z M7 16h2v3h-2z' },
                { color: 'bark', path: 'M3 9h1v1h-1z' },
                { color: 'skinTan', path: 'M5 12h4v1h-4z' },
                { color: 'teal', path: 'M5 13h6v3h-6z M4 14h1v5h-1z M11 14h1v5h-1z M5 16h2v3h-2z M9 16h2v3h-2z' },
                { color: 'carBlueDark', path: 'M5 19h6v1h-6z' }
            ],
            up: [
                { color: 'ink', path: 'M5 4h6v1h-6z M3 5h2v1h-2z M11 5h2v1h-2z M2 6h1v5h-1z M13 6h1v5h-1z M3 11h1v1h-1z M12 11h1v1h-1z M4 12h1v1h-1z M11 12h1v1h-1z M2 13h2v1h-2z M12 13h2v1h-2z M1 14h1v4h-1z M14 14h1v4h-1z M2 18h2v1h-2z M12 18h2v1h-2z M3 19h1v1h-1z M12 19h1v1h-1z' },
                { color: 'hairBrown', path: 'M5 5h6v7h-6z M3 6h2v5h-2z M11 6h2v5h-2z M4 11h1v1h-1z M11 11h1v1h-1z' },
                { color: 'skinMid', path: 'M5 12h6v1h-6z M2 16h2v2h-2z M12 16h2v2h-2z' },
                { color: 'teal', path: 'M4 13h8v6h-8z M2 14h2v2h-2z M12 14h2v2h-2z' },
                { color: 'carBlueDark', path: 'M4 19h8v1h-8z' }
            ]
        },
        frontLegs: [
            [
                { color: 'ink', path: 'M3 20h1v2h-1z M7 20h2v3h-2z M12 20h1v2h-1z M2 22h1v2h-1z M13 22h1v2h-1z M3 23h4v1h-4z M9 23h4v1h-4z' },
                { color: 'carBlueDark', path: 'M4 20h3v2h-3z M9 20h3v2h-3z' },
                { color: 'whiteCream', path: 'M3 22h4v1h-4z M9 22h4v1h-4z' }
            ],
            [
                { color: 'ink', path: 'M3 20h1v1h-1z M7 20h2v3h-2z M12 20h1v2h-1z M2 21h1v2h-1z M3 22h4v1h-4z M13 22h1v2h-1z M9 23h4v1h-4z' },
                { color: 'carBlueDark', path: 'M4 20h3v1h-3z M9 20h3v2h-3z' },
                { color: 'whiteCream', path: 'M3 21h4v1h-4z M9 22h4v1h-4z' }
            ],
            [
                { color: 'ink', path: 'M3 20h1v2h-1z M7 20h2v3h-2z M12 20h1v1h-1z M13 21h1v2h-1z M2 22h1v2h-1z M9 22h4v1h-4z M3 23h4v1h-4z' },
                { color: 'carBlueDark', path: 'M4 20h3v2h-3z M9 20h3v1h-3z' },
                { color: 'whiteCream', path: 'M9 21h4v1h-4z M3 22h4v1h-4z' }
            ]
        ],
        sideLegs: [
            [
                { color: 'ink', path: 'M4 20h1v2h-1z M11 20h1v4h-1z M3 22h1v2h-1z M4 23h7v1h-7z' },
                { color: 'carBlueDark', path: 'M5 20h6v2h-6z' },
                { color: 'whiteCream', path: 'M4 22h7v1h-7z' }
            ],
            [
                { color: 'ink', path: 'M3 20h1v2h-1z M7 20h2v1h-2z M12 20h1v4h-1z M6 21h1v3h-1z M9 21h1v1h-1z M2 22h1v2h-1z M8 22h1v2h-1z M3 23h3v1h-3z M9 23h3v1h-3z' },
                { color: 'carBlueDark', path: 'M4 20h3v1h-3z M9 20h3v1h-3z M4 21h2v1h-2z M10 21h2v1h-2z' },
                { color: 'whiteCream', path: 'M3 22h3v1h-3z M9 22h3v1h-3z' }
            ],
            [
                { color: 'ink', path: 'M4 20h1v2h-1z M11 20h1v3h-1z M8 21h1v3h-1z M3 22h1v2h-1z M9 22h2v1h-2z M4 23h4v1h-4z' },
                { color: 'carBlueDark', path: 'M5 20h6v1h-6z M5 21h3v1h-3z' },
                { color: 'whiteCream', path: 'M9 21h2v1h-2z M4 22h4v1h-4z' }
            ]
        ]
    },
    fifteen: {
        views: {
            down: [
                { color: 'ink', path: 'M6 0h4v1h-4z M4 1h2v1h-2z M10 1h2v1h-2z M3 2h1v6h-1z M12 2h1v6h-1z M4 8h1v1h-1z M11 8h1v1h-1z M3 9h1v1h-1z M12 9h1v1h-1z M2 10h1v7h-1z M13 10h1v7h-1z M3 17h2v1h-2z M11 17h2v1h-2z' },
                { color: 'hairBlonde', path: 'M6 1h4v3h-4z M4 2h2v3h-2z M10 2h2v2h-2z M6 4h1v1h-1z M11 4h1v1h-1z' },
                { color: 'skinFair', path: 'M7 4h4v1h-4z M4 5h1v3h-1z M6 5h4v2h-4z M11 5h1v3h-1z M5 6h1v2h-1z M10 6h1v2h-1z M6 7h1v1h-1z M9 7h1v1h-1z M3 12h2v5h-2z M11 12h2v5h-2z' },
                { color: 'eyeBlue', path: 'M5 5h1v1h-1z M10 5h1v1h-1z' },
                { color: 'brickMortar', path: 'M7 7h2v1h-2z' },
                { color: 'skinLight', path: 'M5 8h6v1h-6z' },
                { color: 'facadeNavy', path: 'M4 9h8v3h-8z M3 10h1v2h-1z M12 10h1v2h-1z M5 12h6v4h-6z' },
                { color: 'paverJoint', path: 'M5 16h6v2h-6z' }
            ],
            left: [
                { color: 'ink', path: 'M6 0h4v1h-4z M4 1h2v1h-2z M10 1h2v1h-2z M3 2h1v5h-1z M12 2h1v5h-1z M4 7h1v1h-1z M11 7h1v1h-1z M5 8h1v2h-1z M9 8h2v1h-2z M10 9h1v1h-1z M4 10h1v8h-1z M11 10h1v8h-1z' },
                { color: 'hairBlonde', path: 'M6 1h4v3h-4z M4 2h2v2h-2z M10 2h2v5h-2z M7 4h3v1h-3z M8 5h2v1h-2z M9 6h1v2h-1z M10 7h1v1h-1z' },
                { color: 'skinFair', path: 'M4 4h3v1h-3z M5 5h3v3h-3z M4 6h1v1h-1z M8 6h1v2h-1z M7 12h2v5h-2z' },
                { color: 'eyeBlue', path: 'M4 5h1v1h-1z' },
                { color: 'skinLight', path: 'M6 8h3v1h-3z' },
                { color: 'facadeNavy', path: 'M6 9h4v3h-4z M5 10h1v6h-1z M10 10h1v6h-1z M6 12h1v4h-1z M9 12h1v4h-1z' },
                { color: 'paverJoint', path: 'M5 16h2v2h-2z M9 16h2v2h-2z M7 17h2v1h-2z' }
            ],
            up: [
                { color: 'ink', path: 'M6 0h4v1h-4z M4 1h2v1h-2z M10 1h2v1h-2z M3 2h1v5h-1z M12 2h1v5h-1z M4 7h1v2h-1z M11 7h1v2h-1z M3 9h1v1h-1z M12 9h1v1h-1z M2 10h1v7h-1z M13 10h1v7h-1z M3 17h2v1h-2z M11 17h2v1h-2z' },
                { color: 'hairBlonde', path: 'M6 1h4v7h-4z M4 2h2v5h-2z M10 2h2v5h-2z M5 7h1v1h-1z M10 7h1v1h-1z' },
                { color: 'skinFair', path: 'M5 8h6v1h-6z M3 12h2v5h-2z M11 12h2v5h-2z' },
                { color: 'facadeNavy', path: 'M4 9h8v3h-8z M3 10h1v2h-1z M12 10h1v2h-1z M5 12h6v4h-6z' },
                { color: 'paverJoint', path: 'M5 16h6v2h-6z' }
            ]
        },
        frontLegs: [
            [
                { color: 'ink', path: 'M4 18h1v4h-1z M11 18h1v4h-1z M7 19h2v4h-2z M3 22h1v2h-1z M12 22h1v2h-1z M4 23h3v1h-3z M9 23h3v1h-3z' },
                { color: 'paverJoint', path: 'M5 18h6v1h-6z M5 19h2v3h-2z M9 19h2v3h-2z' },
                { color: 'whiteCream', path: 'M4 22h3v1h-3z M9 22h3v1h-3z' }
            ],
            [
                { color: 'ink', path: 'M4 18h1v3h-1z M11 18h1v4h-1z M7 19h2v4h-2z M3 21h1v2h-1z M4 22h3v1h-3z M12 22h1v2h-1z M9 23h3v1h-3z' },
                { color: 'paverJoint', path: 'M5 18h6v1h-6z M5 19h2v2h-2z M9 19h2v3h-2z' },
                { color: 'whiteCream', path: 'M4 21h3v1h-3z M9 22h3v1h-3z' }
            ],
            [
                { color: 'ink', path: 'M4 18h1v4h-1z M11 18h1v3h-1z M7 19h2v4h-2z M12 21h1v2h-1z M3 22h1v2h-1z M9 22h3v1h-3z M4 23h3v1h-3z' },
                { color: 'paverJoint', path: 'M5 18h6v1h-6z M5 19h2v3h-2z M9 19h2v2h-2z' },
                { color: 'whiteCream', path: 'M9 21h3v1h-3z M4 22h3v1h-3z' }
            ]
        ],
        sideLegs: [
            [
                { color: 'ink', path: 'M5 18h1v4h-1z M10 18h1v6h-1z M4 22h1v2h-1z M5 23h5v1h-5z' },
                { color: 'paverJoint', path: 'M6 18h4v4h-4z' },
                { color: 'whiteCream', path: 'M5 22h5v1h-5z' }
            ],
            [
                { color: 'ink', path: 'M4 18h1v1h-1z M11 18h1v1h-1z M3 19h1v3h-1z M7 19h2v1h-2z M12 19h1v5h-1z M6 20h1v4h-1z M9 20h1v2h-1z M2 22h1v2h-1z M8 22h1v2h-1z M3 23h3v1h-3z M9 23h3v1h-3z' },
                { color: 'paverJoint', path: 'M5 18h6v1h-6z M4 19h3v1h-3z M9 19h3v1h-3z M4 20h2v2h-2z M10 20h2v2h-2z' },
                { color: 'whiteCream', path: 'M3 22h3v1h-3z M9 22h3v1h-3z' }
            ],
            [
                { color: 'ink', path: 'M5 18h1v4h-1z M10 18h1v2h-1z M11 19h1v4h-1z M8 20h1v4h-1z M4 22h1v2h-1z M9 22h2v1h-2z M5 23h3v1h-3z' },
                { color: 'paverJoint', path: 'M6 18h4v2h-4z M6 20h2v2h-2z M9 20h2v1h-2z' },
                { color: 'whiteCream', path: 'M9 21h2v1h-2z M5 22h3v1h-3z' }
            ]
        ]
    }
};

export function playerTextureKey(character: CharacterId): string {
    return `player-${character}`;
}

// The frame of a character standing still.
// Each boy's eyes on his front-facing standing frame, in pixels, to draw him asleep (src/scenes/fallingAsleep.ts).
export const PLAYER_EYES: Record<CharacterId, readonly (readonly [number, number])[]> = {
    five: [[6, 11], [9, 11]],
    eleven: [[5, 9], [10, 9]],
    fifteen: [[6, 5], [10, 5]]
};

export function idleFrame(row: PlayerRow): number {
    return PLAYER_ROWS.indexOf(row) * PLAYER_FRAMES_PER_ROW;
}

export function walkAnimationKey(character: CharacterId, row: PlayerRow): string {
    return `${playerTextureKey(character)}-walk-${row}`;
}

export function playerFrame(character: CharacterId, row: PlayerRow, step: number): { layers: Layer[]; mirror: boolean } {
    const boy = BOYS[character];
    const sideways = row === 'left' || row === 'right';
    const view = boy.views[row === 'right' ? 'left' : row];
    const legs = sideways ? boy.sideLegs : boy.frontLegs;

    return { layers: [SHADOW, ...view, ...legs[step]], mirror: row === 'right' };
}

// Jack mows the town lawn and runs Trim the GB. His art exists only as a painted PNG: two 26x29 frames stacked
// top to bottom, with him on his mower in the top one and nothing in the bottom one. He has the same ink outline and
// pixel size as the other characters. The game shows only the top frame, standing still.
// He stands on one tile, and his art hangs over its edges.
export const JACK = {
    key: 'npc-jack',
    url: 'assets/sprites/jack_sprite.png',
    frameWidth: 26,
    frameHeight: 29
} as const;

// Townsfolk who walk Main Street on some days of the week (src/map/downtown.ts says which). Like Jack, each exists
// only as a painted PNG in public/assets/sprites/<key>.png: 16 px wide and up to 26 px tall, feet on the bottom row,
// with a ground shadow.
export const TOWNSFOLK_KEYS = ['npc-meghan', 'npc-candice', 'npc-jacob', 'npc-abraham', 'npc-chris'] as const;

// The two cats in the top left corner of town, a black one sitting and an orange one lying down with its paw over the
// black cat's tail. One painted PNG of both, exactly as Meghan drew them (36x14), feet on the bottom row over a shadow.
export const CAT_KEYS = ['npc-cats'] as const;

// The handyman, drawn by Meghan. Like Jack, he exists only as a painted PNG, but in the usual 16x24 frame.
// He is in town on some days only (src/data/schedules.ts).
export const HANDYMAN_KEY = 'npc-handyman';

// The junk guy, next to his truck at weekends. Meghan's PNG too, 16x31: he is the tallest person in town.
export const JUNK_GUY_KEY = 'npc-junkman';

export function spriteUrl(key: string): string {
    return `assets/sprites/${key}.png`;
}

export function drawPlayerSheet(target: PixelTarget, character: CharacterId): void {
    PLAYER_ROWS.forEach((row, rowIndex) => {
        for (let step = 0; step < PLAYER_FRAMES_PER_ROW; step++) {
            const frame = playerFrame(character, row, step);
            drawLayers(target, frame.layers, {
                x: step * CHARACTER_WIDTH,
                y: rowIndex * CHARACTER_HEIGHT,
                width: CHARACTER_WIDTH,
                height: CHARACTER_HEIGHT,
                mirror: frame.mirror
            });
        }
    });
}

export function drawNpc(target: PixelTarget, key: NpcKey): void {
    drawLayers(target, NPC_ART[key], { width: CHARACTER_WIDTH, height: CHARACTER_HEIGHT });
}

export interface PersonColors {
    hair: ColorName;
    skin: ColorName;
    // The shadow under the chin.
    neck: ColorName;
    shirt: ColorName;
    pants: ColorName;
}

const PERSON_OUTLINE = 'M6 0h4v1h-4z M4 1h2v1h-2z M10 1h2v1h-2z M3 2h1v6h-1z M12 2h1v6h-1z M5 5h1v1h-1z M10 5h1v1h-1z M4 8h1v1h-1z M11 8h1v1h-1z M3 9h1v1h-1z M13 9h1v1h-1z M2 10h1v1h-1z M14 10h1v1h-1z M1 11h1v4h-1z M15 11h1v4h-1z M2 15h2v1h-2z M13 15h2v1h-2z M3 16h1v2h-1z M13 16h1v1h-1z M12 17h1v5h-1z M4 18h1v4h-1z M7 19h3v1h-3z M7 20h1v3h-1z M9 20h1v3h-1z M3 22h1v2h-1z M13 22h1v2h-1z M4 23h3v1h-3z M10 23h3v1h-3z';
const PERSON_HAIR = 'M6 1h4v3h-4z M4 2h2v2h-2z M10 2h2v2h-2z M4 4h1v1h-1z M11 4h1v1h-1z';
const PERSON_SKIN = 'M5 4h6v1h-6z M4 5h1v3h-1z M6 5h4v2h-4z M11 5h1v3h-1z M5 6h1v2h-1z M10 6h1v2h-1z M6 7h1v1h-1z M9 7h1v1h-1z M2 13h2v2h-2z M13 13h2v2h-2z';
const PERSON_SHIRT = 'M4 9h9v8h-9z M3 10h1v3h-1z M13 10h1v3h-1z M2 11h1v2h-1z M14 11h1v2h-1z';
const PERSON_PANTS = 'M4 17h8v1h-8z M5 18h7v1h-7z M5 19h2v3h-2z M10 19h2v3h-2z';
const PERSON_SHOES = 'M4 22h3v1h-3z M10 22h3v1h-3z';
// A hat that covers the hair: a tall crown with a band on its bottom row.
const HAT_CROWN = 'M3 0h10v3h-10z';
const HAT_BAND = 'M3 3h10v1h-10z';

// A face: a small mouth, a wide smile, or a frown with raised brows.
export type Mood = 'neutral' | 'happy' | 'upset';

const MOUTHS: Record<Mood, Layer> = {
    neutral: { color: 'brickMortar', path: 'M7 7h2v1h-2z' },
    happy: { color: 'brickMortar', path: 'M6 7h4v1h-4z' },
    upset: { color: 'ink', path: 'M7 7h2v1h-2z M6 4h1v1h-1z M9 4h1v1h-1z' }
};

function person({ hair, skin, neck, shirt, pants }: PersonColors, extras: Layer[], mood: Mood = 'neutral'): Layer[] {
    return [
        SHADOW,
        { color: 'ink', path: PERSON_OUTLINE },
        { color: hair, path: PERSON_HAIR },
        { color: skin, path: PERSON_SKIN },
        MOUTHS[mood],
        { color: neck, path: 'M5 8h6v1h-6z' },
        { color: shirt, path: PERSON_SHIRT },
        { color: pants, path: PERSON_PANTS },
        { color: 'whiteCream', path: PERSON_SHOES },
        ...extras
    ];
}

const APRON = 'M5 10h7v8h-7z';

// A shop customer (Coco's Candy Shop): a regular, sometimes in a cap, or an NY visitor in sunglasses with a tote strap.
export interface CustomerLook extends PersonColors {
    // A cap's crown and band colors, or no cap.
    hat: [ColorName, ColorName] | null;
    nyVisitor: boolean;
}

const SUNGLASSES = 'M4 5h8v1h-8z M5 6h2v1h-2z M9 6h2v1h-2z';
const TOTE_STRAP = 'M10 9h1v8h-1z M5 9h1v1h-1z';

export function customerLayers(look: CustomerLook, mood: Mood): Layer[] {
    if (look.nyVisitor) {
        return person(look, [{ color: 'sunglasses', path: SUNGLASSES }, { color: 'parchment', path: TOTE_STRAP }], mood);
    }

    const hat: Layer[] = look.hat ? [{ color: look.hat[0], path: HAT_CROWN }, { color: look.hat[1], path: HAT_BAND }] : [];
    return person(look, hat, mood);
}

export const NPC_ART = {
    'npc-scooper': person({ hair: 'bark', skin: 'skinTan', neck: 'singerScarf', shirt: 'whiteCream', pants: 'carBlueDark' }, [
        { color: 'mint', path: 'M5 10h8v7h-8z M4 11h1v6h-1z' },
        { color: 'whiteCream', path: HAT_CROWN },
        { color: 'pink', path: HAT_BAND }
    ]),
    'npc-grillcook': person({ hair: 'hairBrown', skin: 'skinLight', neck: 'skinLightShade', shirt: 'cream', pants: 'ink' }, [
        { color: 'red', path: APRON },
        { color: 'curtainShade', path: 'M5 13h7v1h-7z' },
        { color: 'whiteCream', path: 'M4 0h8v1h-8z M3 1h10v2h-10z M4 3h8v1h-8z' },
        { color: 'steelLight', path: 'M4 3h8v1h-8z' }
    ]),
    'npc-usher': person({ hair: 'ink', skin: 'skinDeep', neck: 'mulchDark', shirt: 'red', pants: 'ink' }, [
        { color: 'curtainShade', path: 'M8 10h1v7h-1z' },
        { color: 'gold', path: 'M4 9h2v1h-2z M11 9h2v1h-2z M7 11h1v1h-1z M7 13h1v1h-1z M7 15h1v1h-1z M9 11h1v1h-1z M9 13h1v1h-1z M9 15h1v1h-1z' },
        { color: 'red', path: 'M4 1h8v2h-8z M6 0h4v1h-4z' },
        { color: 'gold', path: 'M4 3h8v1h-8z' }
    ]),
    'npc-pizzaiolo': person({ hair: 'ink', skin: 'skinLight', neck: 'skinLightShade', shirt: 'whiteCream', pants: 'curb' }, [
        { color: 'ink', path: 'M6 7h4v1h-4z' },
        { color: 'awning', path: 'M5 8h6v1h-6z M7 9h2v1h-2z' },
        { color: 'steelLight', path: 'M5 13h7v1h-7z M8 14h1v3h-1z' },
        { color: 'whiteCream', path: HAT_CROWN },
        { color: 'steelLight', path: HAT_BAND }
    ]),
    'npc-projectionist': person({ hair: 'hairBrown', skin: 'skinTan', neck: 'singerScarf', shirt: 'facadeNavy', pants: 'curb' }, [
        { color: 'ink', path: 'M4 5h8v1h-8z M5 6h1v1h-1z M10 6h1v1h-1z' },
        { color: 'glassLight', path: 'M5 5h1v1h-1z M10 5h1v1h-1z' },
        { color: 'facadeNavyLine', path: 'M8 10h1v7h-1z' },
        { color: 'gold', path: 'M10 11h2v1h-2z' }
    ]),
    'npc-grocer': person({ hair: 'hairGray', skin: 'skinLight', neck: 'skinLightShade', shirt: 'cream', pants: 'bark' }, [
        { color: 'signGreen', path: 'M6 9h1v1h-1z M10 9h1v1h-1z M5 10h7v8h-7z' },
        { color: 'leafLight', path: 'M7 13h3v2h-3z' }
    ]),
    // Coco's owner: an old lady with her silver hair in a bun. The PNG has the bun and rosy cheeks drawn in by hand.
    'npc-confectioner': person({ hair: 'hairGray', skin: 'skinFair', neck: 'skinLightShade', shirt: 'pink', pants: 'ink' }, [
        { color: 'whiteCream', path: APRON },
        { color: 'pink', path: 'M5 13h7v1h-7z' }
    ]),
    // Steam's noodle cook: the orange shirt of the puller's sleeves, a black apron, a white headband.
    'npc-noodlecook': person({ hair: 'ink', skin: 'skinTan', neck: 'singerScarf', shirt: 'steamOrange', pants: 'ink' }, [
        { color: 'ink', path: APRON },
        { color: 'whiteCream', path: 'M3 2h10v1h-10z M7 12h3v1h-3z' }
    ]),
    // Bizen's sushi chef: an old man with grey hair and a grey mustache, in a white coat, a red apron and a red headband.
    'npc-sushichef': person({ hair: 'hairGray', skin: 'skinFair', neck: 'skinLight', shirt: 'whiteCream', pants: 'ink' }, [
        { color: 'bizenRed', path: APRON },
        { color: 'bizenRed', path: 'M3 2h10v1h-10z' },
        { color: 'hairGray', path: 'M6 7h4v1h-4z' }
    ]),
    'npc-ranger': person({ hair: 'hairBrown', skin: 'skinTan', neck: 'singerScarf', shirt: 'paverJoint', pants: 'leafDark' }, [
        { color: 'bark', path: 'M5 0h6v3h-6z M1 3h14v1h-14z' },
        { color: 'mulchDark', path: 'M5 2h6v1h-6z' },
        { color: 'gold', path: 'M10 11h2v2h-2z' },
        { color: 'bark', path: 'M4 16h9v1h-9z' }
    ]),
    'npc-local': [
        SHADOW,
        { color: 'ink', path: 'M6 0h4v1h-4z M4 1h2v1h-2z M10 1h2v1h-2z M3 2h1v1h-1z M12 2h1v1h-1z M2 3h1v2h-1z M13 3h1v2h-1z M3 5h1v3h-1z M12 5h1v3h-1z M4 8h1v1h-1z M11 8h1v1h-1z M3 9h1v1h-1z M12 9h1v1h-1z M2 10h1v1h-1z M5 10h6v1h-6z M13 10h1v1h-1z M1 11h1v5h-1z M4 11h1v6h-1z M11 11h1v6h-1z M14 11h1v5h-1z M2 16h2v1h-2z M5 16h6v1h-6z M12 16h2v1h-2z M3 17h1v1h-1z M12 17h1v1h-1z M4 18h1v4h-1z M11 18h1v4h-1z M7 19h2v3h-2z M3 22h1v2h-1z M7 22h1v1h-1z M9 22h1v1h-1z M13 22h1v2h-1z M4 23h3v1h-3z M10 23h3v1h-3z' },
        { color: 'red', path: 'M6 1h4v3h-4z M4 2h2v2h-2z M10 2h2v2h-2z M3 3h1v1h-1z M12 3h1v1h-1z' },
        { color: 'curtainShade', path: 'M3 4h10v1h-10z' },
        { color: 'bark', path: 'M4 5h8v2h-8z M5 7h6v1h-6z M6 12h4v1h-4z M6 14h1v1h-1z M9 14h1v1h-1z' },
        { color: 'chocShade', path: 'M4 7h1v1h-1z M11 7h1v1h-1z M5 8h6v1h-6z' },
        { color: 'carBlue', path: 'M4 9h1v2h-1z M11 9h1v2h-1z M3 10h1v5h-1z M12 10h1v5h-1z M2 11h1v4h-1z M13 11h1v4h-1z' },
        { color: 'skinLightShade', path: 'M5 9h6v1h-6z' },
        { color: 'amber', path: 'M5 11h6v1h-6z M5 12h1v4h-1z M10 12h1v4h-1z M6 13h4v1h-4z M7 14h2v2h-2z M6 15h1v1h-1z M9 15h1v1h-1z' },
        { color: 'skinLight', path: 'M2 15h2v1h-2z M12 15h2v1h-2z' },
        { color: 'carBlueDark', path: 'M4 17h8v1h-8z M5 18h6v1h-6z M5 19h2v2h-2z M9 19h2v2h-2z' },
        { color: 'denimDark', path: 'M5 21h2v1h-2z M9 21h2v1h-2z' },
        { color: 'whiteCream', path: PERSON_SHOES }
    ],
    // A lean grey dog with a teal collar, side on and facing left.
    'npc-dog': [
        SHADOW,
        { color: 'ink', path: 'M3 12h2v1h-2z M2 13h1v1h-1z M5 13h1v1h-1z M1 14h1v1h-1z M3 14h1v1h-1z M6 14h1v1h-1z M15 14h1v1h-1z M0 15h1v1h-1z M6 15h1v1h-1z M14 15h1v1h-1z M1 16h3v1h-3z M6 16h9v1h-9z M3 17h1v1h-1z M14 17h1v1h-1z M3 18h1v1h-1z M14 18h1v1h-1z M3 19h1v1h-1z M6 19h6v1h-6z M14 19h1v1h-1z M4 20h1v1h-1z M6 20h1v1h-1z M11 20h1v1h-1z M13 20h1v1h-1z M4 21h1v1h-1z M6 21h1v1h-1z M11 21h1v1h-1z M13 21h1v1h-1z M4 22h1v1h-1z M6 22h1v1h-1z M11 22h1v1h-1z M13 22h1v1h-1z M4 23h2v1h-2z M11 23h2v1h-2z' },
        { color: 'dogGrey', path: 'M4 13h1v1h-1z M2 14h1v1h-1z M4 14h2v1h-2z M1 15h5v1h-5z M4 16h1v1h-1z M4 17h10v1h-10z M4 18h10v1h-10z M4 19h2v1h-2z M12 19h2v1h-2z M5 20h1v1h-1z M12 20h1v1h-1z M5 21h1v1h-1z M12 21h1v1h-1z M5 22h1v1h-1z M12 22h1v1h-1z' },
        { color: 'dogGreyDark', path: 'M3 13h1v1h-1z' },
        { color: 'teal', path: 'M5 16h1v1h-1z' }
    ],
    // A German shepherd: tan with a black saddle and muzzle and two pointed ears, side on and facing left.
    'npc-shepherd': [
        SHADOW,
        { color: 'ink', path: 'M3 9h1v1h-1z M5 9h1v1h-1z M2 10h1v1h-1z M4 10h1v1h-1z M6 10h1v1h-1z M2 11h1v1h-1z M6 11h1v1h-1z M1 12h1v1h-1z M4 12h1v1h-1z M6 12h1v1h-1z M0 13h1v1h-1z M6 13h1v1h-1z M1 14h3v1h-3z M7 14h7v1h-7z M3 15h1v1h-1z M14 15h1v1h-1z M3 16h1v1h-1z M14 16h2v1h-2z M3 17h1v1h-1z M14 17h1v1h-1z M3 18h1v1h-1z M14 18h1v1h-1z M3 19h1v1h-1z M6 19h6v1h-6z M14 19h2v1h-2z M4 20h1v1h-1z M6 20h1v1h-1z M11 20h1v1h-1z M13 20h1v1h-1z M4 21h1v1h-1z M6 21h1v1h-1z M11 21h1v1h-1z M13 21h1v1h-1z M4 22h1v1h-1z M6 22h1v1h-1z M11 22h1v1h-1z M13 22h1v1h-1z M4 23h2v1h-2z M11 23h2v1h-2z' },
        { color: 'shepTan', path: 'M4 11h1v1h-1z M2 12h2v1h-2z M5 12h1v1h-1z M2 13h4v1h-4z M4 14h2v1h-2z M4 15h1v1h-1z M4 16h2v1h-2z M4 17h3v1h-3z M12 17h2v1h-2z M4 18h10v1h-10z M15 18h1v1h-1z M4 19h2v1h-2z M12 19h2v1h-2z M5 20h1v1h-1z M12 20h1v1h-1z M5 21h1v1h-1z M12 21h1v1h-1z M5 22h1v1h-1z M12 22h1v1h-1z' },
        { color: 'shepBlack', path: 'M3 10h1v1h-1z M5 10h1v1h-1z M3 11h1v1h-1z M5 11h1v1h-1z M1 13h1v1h-1z M6 14h1v1h-1z M5 15h9v1h-9z M6 16h8v1h-8z M7 17h5v1h-5z M15 17h1v1h-1z' }
    ]
} satisfies Record<string, Layer[]>;

export type NpcKey = keyof typeof NPC_ART;
export const NPC_KEYS = Object.keys(NPC_ART) as NpcKey[];
