// Art for Curtain Call, from the SVG in docs/mocks/Mahaiwe.dc.html (converted with scripts/mock-layers.ts): the stage
// backdrop (480x270) with a piano, a singer, four lanes, curtains, a gold proscenium, and the audience; the valance
// strip that notes slide out from under; the 16x16 arrow for notes and targets; and a hit sparkle.
import type { ColorName } from '../palette.ts';
import { patternFill, type Layer, type Offset, type Pattern } from './paint.ts';
import { rectPath } from './svgPath.ts';

// The four lanes (left, down, up, right) are 40 pixels wide, side by side from x = 160: wide enough for a thumb on a phone.
export const LANE_LEFT = 160;
export const LANE_WIDTH = 40;
export const LANE_TOP = 24;
export const LANE_BOTTOM = 176;
// The gold hit line is the pixel row above this y, so an arrow centered here sits on the line like the mockup's targets.
export const HIT_LINE_Y = 153;
export const LANE_COLORS: ColorName[] = ['pink', 'sky', 'amber', 'mint'];
export const LANE_SHADES: ColorName[] = ['strawberryShade', 'carBlueDark', 'amberShade', 'teal'];
export const STAGE_VALANCE_HEIGHT = 27;

function row(step: number, fromX: number, toX: number, y: number): Offset[] {
    const offsets: Offset[] = [];
    for (let x = fromX; x <= toX; x += step) {
        offsets.push([x, y]);
    }
    return offsets;
}

const CURTAIN_FOLDS: Pattern = {
    width: 8,
    height: 8,
    layers: [
        { color: 'red', path: rectPath(0, 0, 8, 8) },
        { color: 'curtainShade', path: rectPath(5, 0, 3, 8) },
        { color: 'curtainLight', path: rectPath(1, 0, 1, 8) }
    ]
};

const FLOORBOARDS: Pattern = {
    width: 24,
    height: 5,
    layers: [
        { color: 'counterWood', path: rectPath(0, 0, 24, 5) },
        { color: 'wood', path: 'M0 4h24v1h-24z M13 0h1v4h-1z' }
    ]
};

// The mockup's lanes are 24 pixels wide. The piano and the singer step aside for the wider lanes.
const PIANO_AT: Offset[] = [[-28, 0]];
const SINGER_AT: Offset[] = [[10, 0]];
const LANES_WIDTH = LANE_WIDTH * 4;
const LANE_HEIGHT = LANE_BOTTOM - LANE_TOP;
const LANE_LINES = [0, 1, 2, 3, 4].map((i) => rectPath(LANE_LEFT + i * LANE_WIDTH, LANE_TOP, 1, LANE_HEIGHT)).join(' ');

// The scalloped valance and the top beam of the gold frame with its crest. The scene draws this strip again
// above the notes, so they slide out from behind it.
export const STAGE_VALANCE: Layer[] = [
    // Hides the top of a note that waits above the frame.
    { color: 'stageDark', path: rectPath(0, 0, 480, 2) },
    { color: 'curtainShade', path: rectPath(24, 8, 432, 14) },
    { color: 'curtainShade', path: 'M0 0h14v3h-14z M2 3h10v2h-10z', at: row(24, 24, 432, 22) },
    { color: 'stageFrame', path: rectPath(24, 21, 432, 1) },
    { color: 'stageFrame', path: rectPath(18, 2, 444, 6) },
    { color: 'stageFrameLight', path: 'M18 2h444v1h-444z M18 3h1v5h-1z' },
    { color: 'stageFrame', path: 'M234 0h12v10h-12z' },
    { color: 'red', path: 'M237 2h6v6h-6z' }
];

export const STAGE_BACKGROUND: Layer[] = [
    { color: 'stageDark', path: rectPath(0, 0, 480, 270) },
    { color: 'stageBack', path: rectPath(24, 8, 432, 170) },
    // The mockup's spotlight is a smooth shape; here it is whole pixels at the same strength.
    { color: 'spotlight', path: 'M224 8h32l70 168h-172z', alpha: 0.1 },

    // Wood stage floor with a pool of spotlight
    ...patternFill(FLOORBOARDS, rectPath(24, 176, 432, 22)),
    { color: 'counterTop', path: rectPath(24, 176, 432, 1) },
    { color: 'spotlight', path: rectPath(150, 186, 180, 8), alpha: 0.12 },

    // The piano with its lamp
    { color: 'ink', path: 'M126 146h56v22h-56z M130 140h30v6h-30z', at: PIANO_AT },
    { color: 'ink', path: 'M132 168h4v10h-4z M172 168h4v10h-4z', at: PIANO_AT },
    { color: 'whiteCream', path: 'M130 150h48v4h-48z', at: PIANO_AT },
    { color: 'ink', path: 'M0 0h2v2h-2z', at: row(4, 132 + PIANO_AT[0][0], 176 + PIANO_AT[0][0], 150) },
    { color: 'ink', path: 'M160 120h2v24h-2z M150 118h20v3h-20z', at: PIANO_AT },

    // The singer and her microphone
    { color: 'ink', path: 'M336 152h4v1h-4z M334 153h2v1h-2z M340 153h2v1h-2z M333 154h1v1h-1z M342 154h1v1h-1z M333 155h1v1h-1z M342 155h1v1h-1z M333 156h1v1h-1z M342 156h1v1h-1z M333 157h1v1h-1z M335 157h1v1h-1z M340 157h1v1h-1z M342 157h1v1h-1z M333 158h1v1h-1z M342 158h1v1h-1z M333 159h1v1h-1z M342 159h1v1h-1z M334 160h1v1h-1z M341 160h1v1h-1z M333 161h1v1h-1z M343 161h1v1h-1z M332 162h1v1h-1z M344 162h1v1h-1z M331 163h1v1h-1z M345 163h1v1h-1z M331 164h1v1h-1z M345 164h1v1h-1z M331 165h1v1h-1z M345 165h1v1h-1z M331 166h1v1h-1z M345 166h1v1h-1z M332 167h2v1h-2z M343 167h2v1h-2z M333 168h1v1h-1z M343 168h1v1h-1z M333 169h1v1h-1z M342 169h1v1h-1z M334 170h1v1h-1z M342 170h1v1h-1z M334 171h1v1h-1z M337 171h3v1h-3z M342 171h1v1h-1z M334 172h1v1h-1z M337 172h1v1h-1z M339 172h1v1h-1z M342 172h1v1h-1z M334 173h1v1h-1z M337 173h1v1h-1z M339 173h1v1h-1z M342 173h1v1h-1z M333 174h1v1h-1z M337 174h1v1h-1z M339 174h1v1h-1z M343 174h1v1h-1z M333 175h4v1h-4z M340 175h4v1h-4z', at: SINGER_AT },
    { color: 'singerHair', path: 'M336 153h4v1h-4z M334 154h8v1h-8z M334 155h8v1h-8z M334 156h1v1h-1z M341 156h1v1h-1z', at: SINGER_AT },
    { color: 'skinTan', path: 'M335 156h6v1h-6z M334 157h1v1h-1z M336 157h4v1h-4z M341 157h1v1h-1z M334 158h8v1h-8z M334 159h3v1h-3z M339 159h3v1h-3z M332 165h2v1h-2z M343 165h2v1h-2z M332 166h2v1h-2z M343 166h2v1h-2z', at: SINGER_AT },
    { color: 'brickMortar', path: 'M337 159h2v1h-2z', at: SINGER_AT },
    { color: 'singerScarf', path: 'M335 160h6v1h-6z', at: SINGER_AT },
    { color: 'singerDress', path: 'M334 161h9v1h-9z M333 162h2v1h-2z M335 162h8v1h-8z M343 162h1v1h-1z M332 163h2v1h-2z M334 163h9v1h-9z M343 163h2v1h-2z M332 164h2v1h-2z M334 164h9v1h-9z M343 164h2v1h-2z M334 165h9v1h-9z M334 166h9v1h-9z M334 167h9v1h-9z M334 168h9v1h-9z', at: SINGER_AT },
    { color: 'skyline', path: 'M334 169h8v1h-8z M335 170h7v1h-7z M335 171h2v1h-2z M340 171h2v1h-2z M335 172h2v1h-2z M340 172h2v1h-2z M335 173h2v1h-2z M340 173h2v1h-2z', at: SINGER_AT },
    { color: 'whiteCream', path: 'M334 174h3v1h-3z M340 174h3v1h-3z', at: SINGER_AT },
    { color: 'ink', path: 'M326 156h2v22h-2z M322 176h10v2h-10z M325 152h4v4h-4z', at: SINGER_AT },

    // Lanes and the gold hit line
    { color: 'laneShadow', path: rectPath(LANE_LEFT, LANE_TOP, LANES_WIDTH, LANE_HEIGHT), alpha: 0.55 },
    { color: 'laneEdge', path: LANE_LINES, alpha: 0.6 },
    { color: 'gold', path: rectPath(LANE_LEFT, HIT_LINE_Y - 1, LANES_WIDTH, 1), alpha: 0.8 },

    // Curtains with gold tiebacks
    ...patternFill(CURTAIN_FOLDS, 'M24 8h96v20h-8v30h-10v40h-8v50h-10v28h-60z'),
    ...patternFill(CURTAIN_FOLDS, 'M456 8h-96v20h8v30h10v40h8v50h10v28h60z'),
    { color: 'amber', path: 'M60 126h18v4h-18z M402 126h18v4h-18z' },

    // Valance and the gold proscenium frame with footlights
    ...STAGE_VALANCE,
    { color: 'stageFrame', path: 'M18 8h6v190h-6z M456 8h6v190h-6z' },
    { color: 'stageFrameLight', path: rectPath(18, 8, 1, 190) },
    { color: 'gold', path: 'M0 0h4v2h-4z', at: row(20, 30, 450, 196) },

    // The audience, in three rows of silhouettes
    { color: 'laneShadow', path: rectPath(0, 200, 480, 70) },
    { color: 'audienceHead', path: 'M7 206h12v10h-12z M5 215h16v12h-16z M29 206h12v10h-12z M25 215h16v12h-16z M49 206h12v10h-12z M49 215h16v12h-16z M71 206h12v10h-12z M68 215h16v12h-16z M95 206h12v10h-12z M92 215h16v12h-16z M115 206h12v10h-12z M112 215h16v12h-16z M136 206h12v10h-12z M137 215h16v12h-16z M161 206h12v10h-12z M157 215h16v12h-16z M180 206h12v10h-12z M178 215h16v12h-16z M202 206h12v10h-12z M200 215h16v12h-16z M225 206h12v10h-12z M223 215h16v12h-16z M246 206h12v10h-12z M247 215h16v12h-16z M270 206h12v10h-12z M269 215h16v12h-16z M291 206h12v10h-12z M289 215h16v12h-16z M314 206h12v10h-12z M313 215h16v12h-16z M334 206h12v10h-12z M332 215h16v12h-16z M359 206h12v10h-12z M356 215h16v12h-16z M381 206h12v10h-12z M376 215h16v12h-16z M402 206h12v10h-12z M400 215h16v12h-16z M423 206h12v10h-12z M422 215h16v12h-16z M444 206h12v10h-12z M442 215h16v12h-16z M466 206h12v10h-12z M467 215h16v12h-16z M14 224h12v10h-12z M14 233h16v12h-16z M41 224h12v10h-12z M36 233h16v12h-16z M62 224h12v10h-12z M60 233h16v12h-16z M87 224h12v10h-12z M85 233h16v12h-16z M110 224h12v10h-12z M111 233h16v12h-16z M137 224h12v10h-12z M135 233h16v12h-16z M161 224h12v10h-12z M156 233h16v12h-16z M183 224h12v10h-12z M182 233h16v12h-16z M208 224h12v10h-12z M204 233h16v12h-16z M232 224h12v10h-12z M230 233h16v12h-16z M254 224h12v10h-12z M255 233h16v12h-16z M278 224h12v10h-12z M277 233h16v12h-16z M303 224h12v10h-12z M300 233h16v12h-16z M326 224h12v10h-12z M324 233h16v12h-16z M353 224h12v10h-12z M351 233h16v12h-16z M375 224h12v10h-12z M373 233h16v12h-16z M401 224h12v10h-12z M397 233h16v12h-16z M423 224h12v10h-12z M423 233h16v12h-16z M449 224h12v10h-12z M444 233h16v12h-16z M473 224h12v10h-12z M471 233h16v12h-16z M3 244h12v10h-12z M0 253h16v12h-16z M26 244h12v10h-12z M24 253h16v12h-16z M46 244h12v10h-12z M45 253h16v12h-16z M69 244h12v10h-12z M69 253h16v12h-16z M90 244h12v10h-12z M88 253h16v12h-16z M113 244h12v10h-12z M111 253h16v12h-16z M137 244h12v10h-12z M134 253h16v12h-16z M156 244h12v10h-12z M156 253h16v12h-16z M180 244h12v10h-12z M179 253h16v12h-16z M200 244h12v10h-12z M198 253h16v12h-16z M222 244h12v10h-12z M221 253h16v12h-16z M245 244h12v10h-12z M242 253h16v12h-16z M268 244h12v10h-12z M266 253h16v12h-16z M291 244h12v10h-12z M287 253h16v12h-16z M313 244h12v10h-12z M309 253h16v12h-16z M335 244h12v10h-12z M331 253h16v12h-16z M355 244h12v10h-12z M354 253h16v12h-16z M377 244h12v10h-12z M375 253h16v12h-16z M399 244h12v10h-12z M397 253h16v12h-16z M421 244h12v10h-12z M421 253h16v12h-16z M445 244h12v10h-12z M440 253h16v12h-16z M467 244h12v10h-12z M462 253h16v12h-16z' },
    { color: 'audienceBack', path: 'M10 216h10v6h-10z M36 216h10v6h-10z M62 216h10v6h-10z M88 216h10v6h-10z M114 216h10v6h-10z M140 216h10v6h-10z M166 216h10v6h-10z M192 216h10v6h-10z M218 216h10v6h-10z M244 216h10v6h-10z M270 216h10v6h-10z M296 216h10v6h-10z M322 216h10v6h-10z M348 216h10v6h-10z M374 216h10v6h-10z M400 216h10v6h-10z M426 216h10v6h-10z M452 216h10v6h-10z M478 216h10v6h-10z M0 236h10v6h-10z M26 236h10v6h-10z M52 236h10v6h-10z M78 236h10v6h-10z M104 236h10v6h-10z M130 236h10v6h-10z M156 236h10v6h-10z M182 236h10v6h-10z M208 236h10v6h-10z M234 236h10v6h-10z M260 236h10v6h-10z M286 236h10v6h-10z M312 236h10v6h-10z M338 236h10v6h-10z M364 236h10v6h-10z M390 236h10v6h-10z M416 236h10v6h-10z M442 236h10v6h-10z M468 236h10v6h-10z' }
];

// 16x16, pointing up, with the bottom row empty: turned a quarter or half turn around its center, it lands on the
// mockup's left, right, and down arrows. The shade is the tail's last row.
const ARROW_OUTLINE = 'M7 0h2v1h-2z M6 1h1v1h-1z M9 1h1v1h-1z M5 2h1v1h-1z M10 2h1v1h-1z M4 3h1v1h-1z M11 3h1v1h-1z M3 4h1v1h-1z M12 4h1v1h-1z M2 5h1v1h-1z M13 5h1v1h-1z M1 6h1v1h-1z M14 6h1v1h-1z M0 7h5v1h-5z M11 7h5v1h-5z M4 8h1v1h-1z M11 8h1v1h-1z M4 9h1v1h-1z M11 9h1v1h-1z M4 10h1v1h-1z M11 10h1v1h-1z M4 11h1v1h-1z M11 11h1v1h-1z M4 12h1v1h-1z M11 12h1v1h-1z M4 13h1v1h-1z M11 13h1v1h-1z M4 14h8v1h-8z';
const ARROW_FILL = 'M7 1h2v1h-2z M6 2h4v1h-4z M5 3h6v1h-6z M4 4h8v1h-8z M3 5h10v1h-10z M2 6h12v1h-12z M5 7h6v1h-6z M5 8h6v1h-6z M5 9h6v1h-6z M5 10h6v1h-6z M5 11h6v1h-6z M5 12h6v1h-6z';
const ARROW_SHADE = 'M5 13h6v1h-6z';

export function arrow(color: ColorName, shade: ColorName): Layer[] {
    return [
        { color: 'ink', path: ARROW_OUTLINE },
        { color, path: ARROW_FILL },
        { color: shade, path: ARROW_SHADE }
    ];
}

// 30x30: bright bits around a target on a Great hit. The target's center is at (15, 17).
export const SPARKLE: Layer[] = [
    { color: 'spotlight', path: 'M14 0h2v5h-2z M14 26h2v4h-2z M1 15h5v2h-5z M25 15h5v2h-5z M5 4h2v2h-2z M23 4h2v2h-2z M5 26h2v2h-2z M23 26h2v2h-2z' }
];
