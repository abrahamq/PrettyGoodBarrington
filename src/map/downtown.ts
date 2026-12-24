// Lays out the downtown map (60x24 tiles) in Tiled's JSON format. `npm run build:map` saves it to
// public/maps/downtown.json. Stylized, not exact: Main Street runs east-west across rows 13-16,
// Railroad Street goes north from it at columns 22-25, Castle Street is a lane at the west end,
// Bridge Street goes south to the river, and the River Walk boardwalk runs along the water.
// At the east end, north of Main Street, Jack mows the town lawn next to the GB hedge.
// A fence runs along the north edge. Buildings stand with their doors on the bottom row, facing south.
// Positions below are (column, row) in tiles; row 0 is the top of the map.
import { MAP_HEDGE_POLE_X } from '../art/hedge.ts';
import { HANDYMAN_KEY, JACK, JUNK_GUY_KEY } from '../art/people.ts';
import type { VehicleKey } from '../art/vehicles.ts';
import { stopById, type StopId } from '../data/stops.ts';
import { TILE_SIZE } from '../layout.ts';
import { HOME_WINDOW } from './files.ts';
import type { TiledMap, TiledObject, TiledObjectLayer, TiledTileLayer } from './tiled.ts';
import { HEDGE_COLUMNS, HEDGE_ROWS, hedgeTileName, tileGid, tilesetForMap, type TileName } from './tileset.ts';

export const MAP_WIDTH = 60;
export const MAP_HEIGHT = 24;

type TileLayerName = 'ground' | 'buildings' | 'decor';
type ObjectLayerName = 'interactables' | 'zones' | 'labels';

class MapBuilder {
    private readonly tiles: Record<TileLayerName, number[]>;
    private readonly objects: Record<ObjectLayerName, TiledObject[]> = { interactables: [], zones: [], labels: [] };
    private nextObjectId = 1;

    constructor() {
        const empty = () => new Array(MAP_WIDTH * MAP_HEIGHT).fill(0);
        this.tiles = { ground: empty(), buildings: empty(), decor: empty() };
    }

    set(layer: TileLayerName, col: number, row: number, name: TileName): void {
        this.tiles[layer][row * MAP_WIDTH + col] = tileGid(name);
    }

    fill(layer: TileLayerName, col: number, row: number, width: number, height: number, name: TileName): void {
        for (let r = row; r < row + height; r++) {
            for (let c = col; c < col + width; c++) {
                this.set(layer, c, r, name);
            }
        }
    }

    addObject(
        layer: ObjectLayerName,
        type: string,
        name: string,
        area: { x: number; y: number; width: number; height: number },
        properties: Record<string, string> = {}
    ): void {
        const object: TiledObject = { id: this.nextObjectId++, name, type, ...area, rotation: 0, visible: true };
        const entries = Object.entries(properties);

        if (entries.length > 0) {
            object.properties = entries.map(([key, value]) => ({ name: key, type: 'string', value }));
        }
        this.objects[layer].push(object);
    }

    toTiled(): TiledMap {
        const tileLayerNames: TileLayerName[] = ['ground', 'buildings', 'decor'];
        const objectLayerNames: ObjectLayerName[] = ['interactables', 'zones', 'labels'];
        const tileLayers: TiledTileLayer[] = tileLayerNames.map((name, index) => ({
            id: index + 1, name, type: 'tilelayer', x: 0, y: 0,
            width: MAP_WIDTH, height: MAP_HEIGHT, opacity: 1, visible: true, data: this.tiles[name]
        }));
        const objectLayers: TiledObjectLayer[] = objectLayerNames.map((name, index) => ({
            id: tileLayers.length + index + 1, name, type: 'objectgroup', draworder: 'topdown',
            x: 0, y: 0, opacity: 1, visible: true, objects: this.objects[name]
        }));

        return {
            type: 'map', version: '1.10', tiledversion: '1.11.2', orientation: 'orthogonal', renderorder: 'right-down',
            infinite: false, compressionlevel: -1,
            width: MAP_WIDTH, height: MAP_HEIGHT, tilewidth: TILE_SIZE, tileheight: TILE_SIZE,
            nextlayerid: tileLayers.length + objectLayers.length + 1,
            nextobjectid: this.nextObjectId,
            tilesets: [tilesetForMap()],
            layers: [...tileLayers, ...objectLayers]
        };
    }
}

function tileArea(col: number, row: number, width = 1, height = 1) {
    return { x: col * TILE_SIZE, y: row * TILE_SIZE, width: width * TILE_SIZE, height: height * TILE_SIZE };
}

interface Building {
    col: number;
    row: number;
    width: number;
    // Includes the roof row.
    height: number;
    roof: TileName;
    wall: TileName;
    // Corner trim for the wall's west and east columns.
    wallEdges?: [TileName, TileName];
}

function addBuilding(map: MapBuilder, building: Building): void {
    const { col, row, width, height, roof, wall, wallEdges } = building;

    map.fill('buildings', col, row, width, 1, roof);
    map.fill('buildings', col, row + 1, width, height - 1, wall);

    if (wallEdges) {
        map.fill('buildings', col, row + 1, 1, height - 1, wallEdges[0]);
        map.fill('buildings', col + width - 1, row + 1, 1, height - 1, wallEdges[1]);
    }
}

function addDecorRow(map: MapBuilder, row: number, cols: number[], tile: TileName): void {
    for (const col of cols) {
        map.set('decor', col, row, tile);
    }
}

// A door with its shopkeeper standing in it. The door faces south, so the player talks from the tile below.
function addStopDoor(map: MapBuilder, stopId: StopId, npc: string, col: number, row: number, width = 1): void {
    map.addObject('interactables', 'door', stopId, tileArea(col, row, width), { stopId, npc });
}

// A run of decor tiles side by side: a shop window cut into pieces, or a theater canopy.
function addDecorRun(map: MapBuilder, col: number, row: number, tiles: TileName[]): void {
    tiles.forEach((tile, index) => map.set('decor', col + index, row, tile));
}

const NAMEPLATE_HEIGHT = 12;

// The name board over a storefront. The game paints the board and the name from stops.ts.
// It hangs at the bottom of its row, just above the awning in the row below.
function addNameplate(map: MapBuilder, stopId: StopId, board: string, building: Building, row: number): void {
    const width = stopById(stopId).sign.length * 8 + 8;
    const x = Math.round(building.col * TILE_SIZE + (building.width * TILE_SIZE - width) / 2);
    const y = (row + 1) * TILE_SIZE - NAMEPLATE_HEIGHT;

    map.addObject('labels', 'nameplate', stopId, { x, y, width, height: NAMEPLATE_HEIGHT }, { stopId, board });
}

function addTree(map: MapBuilder, col: number, row: number): void {
    map.set('buildings', col, row, 'treeTrunk');
    map.set('decor', col, row - 1, 'treeCanopy');
}

function addLamp(map: MapBuilder, col: number, row: number): void {
    map.set('buildings', col, row, 'lampPost');
    map.set('decor', col, row - 1, 'lampHead');
}

function addSign(map: MapBuilder, dialogueId: string, col: number, row: number): void {
    map.set('buildings', col, row, 'streetSign');
    map.addObject('interactables', 'sign', dialogueId, tileArea(col, row), { dialogueId });
}

function addNpc(map: MapBuilder, npc: string, col: number, row: number, properties: Record<string, string>): void {
    map.addObject('interactables', 'npc', npc, tileArea(col, row), { npc, ...properties });
}

// The tiles it covers are blocked while it is parked there.
function addVehicle(map: MapBuilder, key: VehicleKey, col: number, row: number, width: number, height: number): void {
    map.addObject('interactables', 'vehicle', key, tileArea(col, row, width, height));
}

function layGround(map: MapBuilder): void {
    map.fill('ground', 0, 0, MAP_WIDTH, MAP_HEIGHT, 'grass');

    for (let row = 0; row < MAP_HEIGHT; row++) {
        for (let col = 0; col < MAP_WIDTH; col++) {
            if ((col * 7 + row * 13) % 17 === 0) {
                map.set('ground', col, row, 'grassFlowers');
            }
        }
    }

    // Main Street
    map.fill('ground', 0, 13, MAP_WIDTH, 1, 'paverCurbSouth');
    map.fill('ground', 0, 14, MAP_WIDTH, 1, 'roadLine');
    map.fill('ground', 0, 15, MAP_WIDTH, 1, 'road');
    map.fill('ground', 0, 16, MAP_WIDTH, 1, 'paverCurbNorth');

    // Railroad Street, with a dashed center line and a crosswalk over Main Street
    map.fill('ground', 22, 0, 1, 13, 'paverCurbEast');
    map.fill('ground', 23, 0, 1, 13, 'roadDashEast');
    map.fill('ground', 24, 0, 1, 13, 'roadDashWest');
    map.fill('ground', 23, 13, 2, 1, 'road');
    map.fill('ground', 25, 0, 1, 13, 'paverCurbWest');
    map.set('ground', 22, 13, 'paverCurbSouthEast');
    map.set('ground', 25, 13, 'paverCurbSouthWest');
    map.fill('ground', 23, 14, 1, 2, 'crosswalkWest');
    map.fill('ground', 24, 14, 1, 2, 'crosswalkEast');

    // Castle Street lane, forecourts, and the park path down to the river
    map.fill('ground', 11, 0, 2, 13, 'paver');
    map.fill('ground', 14, 5, 8, 1, 'paver');
    map.fill('ground', 26, 5, 8, 1, 'paver');
    map.fill('ground', 24, 17, 1, 3, 'paver');

    // Bridge Street, down to a bridge over the river
    map.set('ground', 47, 16, 'paverCurbNorthEast');
    map.set('ground', 50, 16, 'paverCurbNorthWest');
    map.fill('ground', 48, 16, 2, 5, 'road');
    map.fill('ground', 47, 17, 1, 4, 'paverCurbEast');
    map.fill('ground', 50, 17, 1, 4, 'paverCurbWest');

    // River Walk boardwalk, the Housatonic, the bridge, and the ranger's pier
    map.fill('ground', 0, 20, 47, 1, 'boardwalk');
    map.fill('ground', 51, 20, 9, 1, 'boardwalk');
    map.fill('ground', 0, 21, MAP_WIDTH, 1, 'waterBank');
    map.fill('ground', 0, 22, MAP_WIDTH, 2, 'water');
    map.fill('ground', 47, 21, 4, 3, 'boardwalk');
    map.set('ground', 20, 21, 'boardwalk');
}

// Places a two-tile picture (a tall door or shop window): the upper piece on the row above, the lower on `row`.
function addTall(map: MapBuilder, col: number, row: number, name: string): void {
    map.set('decor', col, row - 1, `${name}Upper` as TileName);
    map.set('decor', col, row, `${name}Lower` as TileName);
}

// Storefronts follow the mockup from the top down: roof, upper windows, name board, awning, then the shop.
// The shop is two rows tall, so its doors are 24 pixels, as tall as the NPCs who stand in them.
function layBuildings(map: MapBuilder): void {
    const mahaiwe: Building = {
        col: 2, row: 7, width: 9, height: 6, roof: 'roofPurple', wall: 'wallCream', wallEdges: ['wallCreamWest', 'wallCreamEast']
    };
    addBuilding(map, mahaiwe);
    addDecorRow(map, 8, [4, 6, 8], 'window');
    addDecorRun(map, 4, 10, ['marqueeLeft', 'marquee', 'marquee', 'marquee', 'marqueeRight']);
    addDecorRow(map, 12, [3, 9], 'poster');
    for (const col of [5, 6, 7]) {
        addTall(map, col, 12, 'doorGlassTall');
    }
    addStopDoor(map, 'mahaiwe', 'npc-usher', 5, 12, 3);
    addNameplate(map, 'mahaiwe', 'red', mahaiwe, 9);

    // Railroad Street (columns 22-25) goes north from Main Street. On its west side: SoCo on the corner, Bizen
    // above it. On its east side: Coco's on the corner, Baba Louie's above it, then Steam and GB Eats along Main.
    const soco: Building = {
        col: 14, row: 7, width: 6, height: 6, roof: 'roofBlack', wall: 'wallTan', wallEdges: ['wallTanWest', 'wallTanEast']
    };
    addBuilding(map, soco);
    addDecorRow(map, 8, [15, 18], 'windowLit');
    addDecorRow(map, 10, [14, 15, 16, 17, 18, 19], 'awningBlack');
    addTall(map, 15, 12, 'shopSocoLeftTall');
    addTall(map, 16, 12, 'shopSocoRightTall');
    addTall(map, 17, 12, 'doorBlackTall');
    map.set('buildings', 20, 12, 'sandwichBoard');
    // The sign on the sidewalk opens the leaderboards.
    map.addObject('interactables', 'sign', 'leaderboard', tileArea(20, 12), { leaderboard: 'true' });
    addStopDoor(map, 'soco', 'npc-scooper', 17, 12);
    addNameplate(map, 'soco', 'ink', soco, 9);

    // Bizen, the sushi bar, in the Japanese style: black timber and red posts, a curved eave that overhangs both
    // sides, shoji windows, a red noren over the door and a paper lantern.
    const bizen: Building = {
        col: 15, row: 0, width: 6, height: 5, roof: 'roofBizen', wall: 'wallBizen', wallEdges: ['wallBizenWest', 'wallBizenEast']
    };
    addBuilding(map, bizen);
    addDecorRun(map, 14, 2, ['eaveBizenWest', 'eaveBizen', 'eaveBizen', 'eaveBizen', 'eaveBizen', 'eaveBizen', 'eaveBizen', 'eaveBizenEast']);
    addTall(map, 16, 4, 'shojiBizenLeftTall');
    addTall(map, 17, 4, 'shojiBizenRightTall');
    addTall(map, 18, 4, 'doorBizenTall');
    map.set('decor', 19, 3, 'lanternBizen');
    addStopDoor(map, 'bizen', 'npc-sushichef', 18, 4);
    addNameplate(map, 'bizen', 'bizen', bizen, 1);

    // Coco's, the candy shop: pink with white trim, on the corner of Main and Railroad.
    const cocos: Building = {
        col: 27, row: 7, width: 7, height: 6, roof: 'roofPink', wall: 'wallPink', wallEdges: ['wallPinkTrimWest', 'wallPinkTrimEast']
    };
    addBuilding(map, cocos);
    addDecorRow(map, 9, [28, 32], 'windowPink');
    addDecorRow(map, 10, [27, 28, 29, 30, 31, 32, 33], 'awningPink');
    for (const col of [28, 29, 31, 32]) {
        addTall(map, col, 12, 'windowPinkTall');
    }
    addTall(map, 30, 12, 'doorWhiteTall');
    addStopDoor(map, 'cocos', 'npc-confectioner', 30, 12);
    addNameplate(map, 'cocos', 'pink', cocos, 8);

    // Baba Louie's stands behind Coco's and backs onto the north edge of the map, where the fence stops for it.
    // A row of grass separates its sidewalk from Coco's roof, so it is one row shorter than Coco's: no upstairs windows.
    const baba: Building = { col: 27, row: 0, width: 7, height: 5, roof: 'roofRed', wall: 'wallBrick' };
    addBuilding(map, baba);
    addDecorRow(map, 2, [27, 28, 29, 30, 31, 32, 33], 'awningRed');
    ['shopBabaLeftTall', 'shopBabaMiddleTall', 'shopBabaRightTall'].forEach((name, index) => addTall(map, 27 + index, 4, name));
    addTall(map, 31, 4, 'doorTealTall');
    map.set('decor', 33, 4, 'planter');
    addStopDoor(map, 'baba', 'npc-pizzaiolo', 31, 4);
    addNameplate(map, 'baba', 'ink', baba, 1);

    // Steam, the noodle bar, between Coco's and GB Eats: a narrow grey building with heavy orange accents.
    // The noodle cook stands in the right door.
    const steam: Building = {
        col: 35, row: 7, width: 5, height: 6, roof: 'roofSteam', wall: 'wallSteam', wallEdges: ['wallSteamTrimWest', 'wallSteamTrimEast']
    };
    addBuilding(map, steam);
    map.set('decor', HOME_WINDOW.col, HOME_WINDOW.row, 'windowHome');
    map.set('decor', 38, 8, 'windowLitOrange');
    addDecorRun(map, 35, 10, ['scallopOrangeWestEnd', 'scallopOrange', 'scallopOrange', 'scallopOrange', 'scallopOrangeEastEnd']);
    const front = ['doorHomeFrontLeft', 'doorHomeFrontRight', 'shopSteamFront', 'doorSteamFrontLeft', 'doorSteamFrontRight'] as const;
    front.forEach((name, index) => addTall(map, steam.col + index, 12, name));
    // Each door spans parts of two tiles, so it opens from either one. Its area is centered on the drawn door.
    const doorArea = (centerX: number) => ({ x: steam.col * TILE_SIZE + centerX - 14, y: 12 * TILE_SIZE, width: 28, height: TILE_SIZE });
    // The player's apartment is upstairs: the green door leads to it, and its window is the top left one.
    map.addObject('interactables', 'door', 'home', doorArea(14), { home: 'true' });
    map.addObject('interactables', 'door', 'steam', doorArea(66), { stopId: 'steam', npc: 'npc-noodlecook' });
    addNameplate(map, 'steam', 'steam', steam, 9);

    // GB Eats: black with a green awning and white lettering, the door in the middle and a big window on each side.
    const gbEats: Building = { col: 41, row: 8, width: 7, height: 5, roof: 'roofSlate', wall: 'wallDiner' };
    addBuilding(map, gbEats);
    map.fill('buildings', gbEats.col, 9, gbEats.width, 1, 'wallDinerTop');
    map.fill('buildings', gbEats.col, 10, gbEats.width, 1, 'wallDinerBand');
    addDecorRow(map, 10, [41, 42, 43, 44, 45, 46, 47], 'awningGreen');
    for (const col of [42, 45]) {
        addTall(map, col, 12, 'windowDinerWideLeftTall');
        addTall(map, col + 1, 12, 'windowDinerWideRightTall');
    }
    addTall(map, 44, 12, 'doorRedTall');
    map.set('buildings', 48, 12, 'bistroTable');
    addStopDoor(map, 'gbeats', 'npc-grillcook', 44, 12);
    addNameplate(map, 'gbeats', 'white', gbEats, 9);

    // The Co-op sits between Main Street and the river, so it cannot grow taller: its name board hangs on the roof.
    const coop: Building = { col: 51, row: 17, width: 7, height: 3, roof: 'roofGreen', wall: 'wallSage' };
    addBuilding(map, coop);
    addDecorRow(map, 19, [52, 53], 'windowLit');
    addDecorRow(map, 19, [57], 'window');
    addTall(map, 55, 19, 'doorBark');
    addStopDoor(map, 'coop', 'npc-grocer', 55, 19);
    addNameplate(map, 'coop', 'cream', coop, 17);
}

// A fence closes the north edge of the map, with gaps where Castle Street and Railroad Street leave town
// and where Bizen and Baba Louie's back onto the edge.
function layFence(map: MapBuilder): void {
    const openCols = [11, 12, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25, 27, 28, 29, 30, 31, 32, 33];

    for (let col = 0; col < MAP_WIDTH; col++) {
        if (!openCols.includes(col)) {
            map.set('buildings', col, 0, 'fence');
        }
    }
}

function layStreetLife(map: MapBuilder): void {
    layFence(map);

    const trees = [
        [1, 6], [4, 3], [8, 2], [9, 6], [0, 12],
        [36, 4], [40, 2], [42, 6], [44, 4], [47, 7], [50, 2], [53, 6], [56, 3], 
        [2, 19], [6, 18], [10, 19], [14, 18], [18, 19], [28, 19], [32, 18], [36, 19], [40, 18], [44, 19]
    ];
    for (const [col, row] of trees) {
        addTree(map, col, row);
    }

    addLamp(map, 13, 12);
    addLamp(map, 34, 12);
    addLamp(map, 40, 12);

    for (const col of [3, 14, 34, 43]) {
        map.set('buildings', col, 16, 'planter');
    }
    map.set('buildings', 9, 16, 'bench');

    // Parked on Main Street, on their own days (src/data/schedules.ts). The blue car and the junk truck face east in the
    // near lane and block both lanes. The truck's load covers the sidewalk behind it, so it is
    // parked just clear of the usher at the Mahaiwe. The red car faces west in the far lane, in front of Coco's, and leaves the sidewalk free.
    addVehicle(map, 'car-blue', 6, 14, 3, 2);
    addVehicle(map, 'junk-truck', 7, 14, 6, 2);
    addVehicle(map, 'car-red', 29, 14, 3, 1);
    // The truck's driver, on the near sidewalk below its cab door.
    addNpc(map, JUNK_GUY_KEY, 11, 16, { sideGameId: 'packTruck' });

    addSign(map, 'sign-railroad', 21, 12);
    addSign(map, 'sign-river', 23, 19);
    addSign(map, 'sign-bridge', 46, 17);

    addNpc(map, 'npc-ranger', 20, 21, { stopId: 'riverwalk' });
    addNpc(map, 'npc-local', 37, 16, { dialogueId: 'local', facing: 'up' });
    // The grey dog is on the Main Street sidewalk. The German shepherd stands on the grass just below and to the right,
    // drawn 8 px left and 4 px up so the two overlap.
    addNpc(map, 'npc-dog', 27, 16, { dialogueId: 'dog' });
    // Two cats on the grass in the top left corner of town, next to a tree: a black one sitting, an orange one lying down.
    // They are one sprite across two tiles; talking to either tile gets a meow.
    map.addObject('interactables', 'npc', 'npc-cats', tileArea(2, 3, 2), { npc: 'npc-cats', dialogueId: 'cat' });
    addNpc(map, 'npc-shepherd', 28, 17, { dialogueId: 'shepherd', drawOffsetX: '-8', drawOffsetY: '-4' });
    // Townsfolk who are only out on some days of the week (src/data/schedules.ts). On Mondays and Tuesdays Jacob stands across Main Street from GB Eats,
    // between the planter and the Bridge Street sign. On Wednesdays and Sundays Candice stands between Coco's door and the green
    // apartment door. On Fridays and Saturdays, Meghan and Abraham stand side by side just west of Bizen, clear of
    // its walls, so the way in stays open.
    addNpc(map, 'npc-jacob', 44, 16, { dialogueId: 'jacob' });
    addNpc(map, 'npc-candice', 33, 13, { dialogueId: 'candice' });
    addNpc(map, 'npc-meghan', 13, 5, { dialogueId: 'meghan' });
    addNpc(map, 'npc-abraham', 14, 5, { dialogueId: 'abraham' });
    // On Saturdays Chris stands next to Abraham, in front of Bizen and still clear of its door.
    addNpc(map, 'npc-chris', 15, 5, { dialogueId: 'chris' });
    // On the sidewalk by the left windows of GB Eats. The Overworld leaves him out on his days off.
    addNpc(map, HANDYMAN_KEY, 42, 13, { sideGameId: 'pipeBurst' });

    // A new game starts at the player's own front door.
    map.addObject('interactables', 'spawn', 'start', tileArea(35, 13));

    layJacksLawn(map);
}

// The GB hedge with the flagpole between its letters, and Jack at the far east edge with his mower. The lawn is the
// same grass as the rest of town, without flowers behind the letters.
function layJacksLawn(map: MapBuilder): void {
    const hedge = { col: 51, row: 10 };
    map.fill('ground', hedge.col, hedge.row, HEDGE_COLUMNS, HEDGE_ROWS, 'grass');
    for (let row = 0; row < HEDGE_ROWS; row++) {
        for (let col = 0; col < HEDGE_COLUMNS; col++) {
            map.set('buildings', hedge.col + col, hedge.row + row, hedgeTileName(col, row));
        }
    }
    const poleCol = hedge.col + Math.floor(MAP_HEDGE_POLE_X / TILE_SIZE);
    map.set('buildings', poleCol, hedge.row - 1, 'flagPole');
    map.set('buildings', poleCol, hedge.row - 2, 'flagPole');
    map.set('decor', poleCol, hedge.row - 3, 'flagTop');
    map.addObject('interactables', 'sign', 'gb-hedge', tileArea(hedge.col, hedge.row, HEDGE_COLUMNS, HEDGE_ROWS), { dialogueId: 'gb-hedge' });

    addNpc(map, JACK.key, 58, 11, { sideGameId: 'hedgeTrim' });
}

// Checked in order: the first zone that contains the player names the street. MAIN ST catches the rest.
function layZones(map: MapBuilder): void {
    map.addObject('zones', 'zone', 'RAILROAD ST', tileArea(13, 0, 21, 13));
    map.addObject('zones', 'zone', 'CASTLE ST', tileArea(0, 0, 13, 13));
    map.addObject('zones', 'zone', 'BRIDGE ST', tileArea(46, 17, 14, 7));
    map.addObject('zones', 'zone', 'RIVER WALK', tileArea(0, 20, MAP_WIDTH, 4));
    map.addObject('zones', 'zone', 'MAIN ST', tileArea(0, 0, MAP_WIDTH, MAP_HEIGHT));
}

export function buildDowntownMap(): TiledMap {
    const map = new MapBuilder();

    layGround(map);
    layBuildings(map);
    layStreetLife(map);
    layZones(map);

    return map.toTiled();
}
