# Assets

The game draws placeholder art at startup (`src/art/textures.ts`). To swap in real art, load an image under the same key in `Boot.preload()`. When a key already exists, the placeholder is skipped, so no other code changes.

All sizes are in game pixels. The game draws at 480x270 and scales up with nearest-neighbor filtering, so art must use whole pixels and no anti-aliasing.

## Character sprites

`npm run export:sprites` saves the player and NPC art from `src/art/people.ts` as PNGs in `assets/sprites/`, one file per key below. Boot loads them, so a pixel edit made in Aseprite, Piskel, or LibreSprite shows in the game. The script skips files that already exist. To redraw one from `people.ts`, delete it and run the script again.

## Textures

| Key | Size | Layout | Used by |
|---|---|---|---|
| `title-bg` | 480x270 | One image: dithered sky, stars, sun, mountains, skyline with the Mahaiwe marquee, street. No other text. | Title, Options, Calibrate, Leaderboard, Name Entry, Character Select |
| `ui-panel` | 7x7 | 9-slice with 3px corners. From the outside in: 1px ink, 1px parchment, 1px wood, then cream. The 1x1 center stretches. | `src/ui/Panel.ts` |
| `ui-cursor` | 6x7 | Right-pointing gold menu arrow on a transparent background. | `src/ui/Menu.ts` |
| `ui-pick-arrow` | 7x4 | Down-pointing gold arrow over the chosen boy. | Character Select |
| `ui-stamp` | 10x10 | Red stamp icon for the HUD stamp count. | UI scene |
| `ui-stick-base`, `ui-stick-knob` | 72x72, 28x28 | The joystick: a dark ring with a 2px cream rim, and a cream knob with a 2px dark rim. | `src/ui/TouchControls.ts` |
| `ui-more` | 9x5 | Small down arrow: "tap for more" in the dialogue box. | `src/ui/DialogueBox.ts` |
| `tiles` | 128x192 | The overworld tileset: 16x16 tiles, 8 per row, 94 tiles, in the order of `TILE_ART` in `src/map/tileset.ts`. Must match `public/maps/tiles.png`. | Overworld |
| `player-five`, `player-eleven`, `player-fifteen` | 48x96 each | One spritesheet per boy, of 16x24 frames. Rows, top to bottom: facing down, left, right, up. Columns: standing, left foot forward, right foot forward. Frames are numbered 0-11 row by row. Feet are on the bottom row of each frame, and the body is centered. The painted PNGs still hold the older 12x16 drawings, padded (`scripts/pad-player-sheets.ts`). Load a real one with `this.load.spritesheet('player-five', url, { frameWidth: 16, frameHeight: 24 })`. | Character Select, Overworld |
| `soco-bg` | 480x270 | The inside of SoCo Creamery: striped wall, picture, two lamps, flavor board (frame and swatches; the scene draws the names), wainscot, counter, display case, wood floor. | Scoop Stack |
| `cone` | 26x28 | The waffle cone (rows 0-25) in its stand (rows 20-27). The first scoop sits on row 0. | Scoop Stack |
| `scoop-vanilla`, `scoop-dark-choc`, `scoop-strawberry`, `scoop-mint-chip` | 28x18 each | One scoop. The ball is rows 1-13; rows 14-16 are drips that hang over the scoop below; scoops stack 13px apart. | Scoop Stack |
| `icon-scoop-vanilla`, `icon-scoop-dark-choc`, `icon-scoop-strawberry`, `icon-scoop-mint-chip`, `icon-scoop-empty` | 28x18 each | HUD icons for stacked scoops, and the faded shape for scoops still to go. | Scoop Stack |
| `gbeats-bg` | 240x160 | The GB Eats kitchen at the old size. Order Up! shows its 240x160 stage at 1.5x until Breakfast Rush replaces it. | Order Up! |
| `patty-raw`, `patty-rare`, `patty-medium`, `patty-well`, `patty-burnt` | 16x10 each | A patty from above, one per doneness. | Order Up! |
| `smoke` | 10x11 | Smoke puffs over a burnt patty. | Order Up! |
| `burger` | 20x16 | The finished burger shown on the plate after a good order. | Order Up! |
| `icon-cheese`, `icon-fries` | 7x6 each | Extras icons on order tickets. | Order Up! |
| `stage-bg` | 480x270 | The Mahaiwe stage: backdrop, spotlight, piano, singer, wood floor, four lanes with the gold hit line, curtains, gold frame, audience. | Curtain Call |
| `stage-valance` | 480x27 | The top strip (valance, scallops, gold beam, crest), drawn above the notes so they slide out from behind it. | Curtain Call |
| `note-left`, `note-down`, `note-up`, `note-right` | 16x16 each | A note arrow, pointing up in rows 0-14 (the game turns it per lane). Pink, blue, amber, mint. | Curtain Call |
| `arrow-off`, `arrow-lit` | 16x16 each | The targets on the hit line, dark and lit amber. | Curtain Call, Calibrate |
| `sparkle` | 30x30 | Bright bits around a target on a Great hit; the target's center is at (15, 17). | Curtain Call |
| `lawn-bg` | 480x270 | Jack's lawn: sky, clouds, treeline, flagpole and flag, mowed stripes, the mulch bed. The hedge is drawn over it at run time. | Trim the GB |
| `clippers` | 13x13 | The hedge clippers; the blades meet at (6, 6), the cutting point. | Trim the GB |
| `cocos-bg` | 480x270 | Coco's: pink wall, two shelves of 5 jars (each filled with its candy), the window onto the street, the counter. Jar tap areas are `JAR_AREAS` in `src/art/candyShop.ts`. | Coco's Candy Shop |
| `candy-bag` | 46x50 | The brown paper bag. Thrown candies drop behind it, so its top edge hides what is inside. | Coco's Candy Shop |
| `candy-gumball`, `candy-sunrise`, `candy-lollipop`, `candy-truffle`, `candy-gummy`, `candy-toffee`, `candy-jellybean`, `candy-gummycluster`, `candy-maple`, `candy-licorice` | 12x12 each | One candy, for the order bubble, the throw, and the result rows. | Coco's Candy Shop |
| `npc-jack` | 20x44 | `sprites/jack_sprite.png`, painted only (no code placeholder): two 20x22 frames stacked top to bottom. The game shows only the top frame. Feet on the bottom row of each frame. | Overworld |
| `npc-scooper`, `npc-grillcook`, `npc-usher`, `npc-pizzaiolo`, `npc-projectionist`, `npc-grocer`, `npc-confectioner`, `npc-ranger`, `npc-local`, `npc-dog` | 16x24 each | One standing frame, facing down (the local faces up). Feet on the bottom row. | Overworld |

## Map

`public/maps/downtown.json` (the map, Tiled JSON) and `public/maps/tiles.png` (its tileset image) are made by `npm run build:map` from `src/map/downtown.ts` and `src/map/tileset.ts`. You can open the JSON in Tiled. Running the script again overwrites any edits made in Tiled.

## Fonts

| File | Family key | License |
|---|---|---|
| `fonts/press-start-2p.woff2` | `PressStart2P` | SIL OFL 1.1, see `fonts/OFL-PressStart2P.txt` |
| `fonts/vt323.woff2` | `VT323` | SIL OFL 1.1, see `fonts/OFL-VT323.txt` |

Both are the Latin subsets from Google Fonts. Use Press Start 2P at 8px (16px for titles, 24px for the logo), so each glyph pixel lands on a game pixel. It is monospaced: each character is exactly `size` pixels wide.
