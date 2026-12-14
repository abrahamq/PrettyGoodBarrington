// The game's colors. Use these names everywhere instead of hard-coded hex values.
// PALETTE is the 17-color core palette from the plan. SCENERY holds the extra shades
// the mockups use for backdrops (the title screen's sunset, mountains, and skyline).

export const PALETTE = {
    ink: '#2b2230',
    cream: '#f4ecd6',
    parchment: '#e7d3a1',
    wood: '#8a5a2b',
    brick: '#b5553c',
    brickDark: '#7d3326',
    gold: '#f7d58c',
    amber: '#f2b84b',
    teal: '#3f8f7a',
    mint: '#6cc3a0',
    pink: '#f29bab',
    red: '#9b2d30',
    grass: '#7bb454',
    grassDark: '#5e9a40',
    road: '#6d6a7a',
    paver: '#dcc9a0',
    sky: '#6f9fd8'
} as const;

export const SCENERY = {
    duskTop: '#4c5a9a',
    duskHigh: '#6f6aa8',
    duskMid: '#b27fa6',
    duskLow: '#e39a8a',
    duskGlow: '#f4bf7c',
    sunlight: '#fbe3a0',
    mountainFar: '#8a6f9e',
    mountainNear: '#5a4f7e',
    mountainMist: '#7a6b9a',
    treeline: '#3a5a4f',
    skyline: '#3b2f4a',
    awning: '#d9534f',
    lawn: '#2f4a2e',
    lawnDark: '#243a24',
    curb: '#6b5f5a',
    asphaltDusk: '#4a4452',
    laneLine: '#f2c94c',
    goldenTint: '#f2963c',
    nightTint: '#1c1850',

    // Title backdrop, from docs/mocks/Main.dc.html
    duskZenith: '#3d4a8c',
    mountainHaze: '#a48ab4',
    treelineDark: '#2f4a42',
    vergeDusk: '#2f3a2e',

    // Overworld ground, from docs/mocks/Overworld.dc.html
    grassLight: '#98cd6c',
    paverJoint: '#c2ab7f',
    asphaltSpeck: '#615e6e',
    curbStone: '#8e8a7a',
    waterLight: '#a9c9ee',
    waterDeep: '#5a86c0',
    plank: '#b07a35',

    // Overworld buildings
    brickMortar: '#8f3f2c',
    shinglePurple: '#5b4a6e',
    shinglePurpleLine: '#4a3b5b',
    shingleRed: '#9a4040',
    shingleRedLine: '#7a2f30',
    roofRedEdge: '#5a1f22',
    shingleTeal: '#4a7b8c',
    shingleTealLine: '#386473',
    roofTealEdge: '#2c4f5a',
    shingleGreen: '#5e8a4a',
    shingleGreenLine: '#4a7039',
    facadeCream: '#e8d9b5',
    facadePink: '#f3c6c8',
    facadeSage: '#a7c49a',
    facadeSageLine: '#8fae82',
    facadeNavy: '#3d4f7a',
    facadeNavyLine: '#34446a',
    facadeMustard: '#e0a040',
    facadeMustardLine: '#c98d33',
    whiteCream: '#fff7ea',
    glassShine: '#cfe6f5',
    signGreen: '#2f7a4f',
    ochre: '#d9a45b',

    // Overworld tiles, from the 480x270 docs/mocks/Overworld.dc.html
    paverLight: '#e7d8b2',
    shingleSlate: '#4f5a6b',
    shingleSlateLine: '#3f4858',
    stuccoSpeck: '#ddcba2',
    stuccoPilaster: '#cbb88f',
    facadePinkEdge: '#e3a7ab',
    facadeTeal: '#4a8c86',
    shutter: '#2f6e5e',
    ovenGlow: '#f2a24b',
    fire: '#ff7a3c',
    doorPlum: '#6b4a5a',
    counterSteel: '#7e7c8a',
    chalkboard: '#2f4a3a',

    // Coco's (pink and white) and SoCo (tan, black and white) on the overworld
    candyPinkDeep: '#c8507a',
    shinglePink: '#e8849c',
    shinglePinkLine: '#cf6a84',
    roofPinkEdge: '#9e3f60',
    shingleBlack: '#3a3440',
    shingleBlackLine: '#2b2230',
    roofBlackEdge: '#1c1620',
    facadeTan: '#d9c095',
    facadeTanEdge: '#bfa274',

    // Overworld plants and props
    leaf: '#4e8a36',
    leafLight: '#6fae4f',
    leafDark: '#3a6b28',
    bark: '#6b3e22',
    carBlue: '#4b6fb5',
    carBlueDark: '#3d5a96',
    glassLight: '#bfe3ef',

    // SoCo Creamery (Scoop Stack), from docs/mocks/SoCo.dc.html
    mintWainscot: '#9dd3c0',
    mintTrimDark: '#7fc2ad',
    counterTop: '#c28b4f',
    counterWood: '#a86b3a',
    caseGlass: '#d8eef4',
    coneHolder: '#6b6878',
    vanillaIce: '#fbf1d3',
    vanillaShade: '#e9d3a0',
    white: '#ffffff',
    chocShade: '#4a2a17',
    chocShine: '#9a6444',
    strawberryShade: '#d97787',
    strawberryShine: '#ffd6de',
    mintShine: '#e3f7ee',
    scoopOutline: '#a88f63',
    socoWallBand: '#efb8bd',
    mintPlankLight: '#b2e0cf',
    pictureHills: '#8fb8a0',
    flavorBoard: '#2f3a36',
    flavorBoardLine: '#5a6a64',
    counterEdge: '#c9c1b0',
    coneStand: '#7e7c8a',
    vanillaOutline: '#c9a86a',
    chocOutline: '#33190c',
    strawberryOutline: '#b8566a',
    strawberrySeed: '#c94a60',
    mintOutline: '#4f9a86',
    emptyScoop: '#d6c49c',
    emptyScoopShade: '#cbb88f',

    // GB Eats (Order Up!), from docs/mocks/GBEats.dc.html
    dinerGrout: '#ddd0b3',
    steel: '#a8a6b3',
    steelLight: '#c9c7d3',
    grillTop: '#3b3a45',
    grillLine: '#4e4d5a',
    grillFront: '#57555f',
    smoke: '#8e8a9a',
    kitchenFloorLine: '#357866',
    pattyRare: '#b8645a',
    pattyRareLight: '#d98b7e',

    // Mahaiwe stage (Curtain Call), from docs/mocks/Mahaiwe.dc.html
    stageDark: '#1f1830',
    stageBack: '#2e2445',
    spotlight: '#fff4c2',
    curtainShade: '#7a1f24',
    curtainLight: '#b8403f',
    laneShadow: '#140f20',
    laneEdge: '#6a5f80',
    receptorOff: '#4a3f63',
    stageFrame: '#c9953c',
    stageFrameDark: '#8a6a2a',
    audienceHead: '#2e2540',
    audienceBack: '#3a3050',
    audienceFloor: '#2a1f38',
    stageFrameLight: '#f2c96a',
    amberShade: '#c98a24',
    singerHair: '#e8c46a',
    singerScarf: '#a86b35',
    singerDress: '#6f4a9a',

    // Jack's lawn and the GB hedge (Trim the GB)
    lawnMowed: '#8cc35f',
    mulch: '#7a5234',
    mulchDark: '#5c3b22',
    mulchLight: '#9a6c45',

    // People
    skinLight: '#f1c27d',
    skinTan: '#c68642',
    skinDeep: '#8d5a3b',
    skinLightShade: '#d9a066',
    dogFur: '#c08a4a',
    denimDark: '#2c3f6a',
    hairBrown: '#5a3a22',
    hairGray: '#a09aa6',
    mintLight: '#a8e0c8',

    // The three player boys
    skinFair: '#f6d5b5',
    skinMid: '#d9a56e',
    hairMousey: '#8c7158',
    hairBlonde: '#ecc663',
    eyeLightBrown: '#a8743f',
    eyeBlue: '#3f78c8'
} as const;

const COLORS = { ...PALETTE, ...SCENERY };

export type ColorName = keyof typeof COLORS;

export function colorHex(name: ColorName): string {
    return COLORS[name];
}

// Phaser Graphics methods (fillStyle, lineStyle) take numbers like 0x2b2230,
// while text styles take '#2b2230' strings.
// The runtime check still matters for names that come from JSON data, which TypeScript cannot see.
export function colorNumber(name: ColorName): number {
    const hex = COLORS[name];

    if (!hex) {
        throw new Error(`Unknown palette color: ${name}`);
    }

    return parseInt(hex.slice(1), 16);
}
