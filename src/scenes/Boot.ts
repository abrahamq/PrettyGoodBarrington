// Boot scene: loads the fonts, the overworld map, and the character PNGs, draws the placeholder textures, makes the
// walk animations, applies the saved sound setting, then opens the Title screen. No text appears before the fonts
// finish loading here.
import { Scene } from 'phaser';
import { CAT_KEYS, CHARACTER_HEIGHT, CHARACTER_WIDTH, HANDYMAN_KEY, JACK, JUNK_GUY_KEY, NPC_KEYS, TOWNSFOLK_KEYS, playerTextureKey, spriteUrl } from '../art/people.ts';
import { PACK_TRUCK_KEYS } from '../art/packTruck.ts';
import { VEHICLE_KEYS } from '../art/vehicles.ts';
import { createWalkAnimations, generatePlaceholderTextures } from '../art/textures.ts';
import { CHARACTER_IDS } from '../data/characters.ts';
import { MAP_KEY, MAP_URL } from '../map/files.ts';
import { loadSave, newSave } from '../state/save.ts';
import { startSession } from '../state/session.ts';
import { loadSettings } from '../state/settings.ts';
import { FONTS } from '../ui/text.ts';

export class Boot extends Scene {
    constructor() {
        super('Boot');
    }

    preload(): void {
        this.load.font(FONTS.pixel, 'assets/fonts/press-start-2p.woff2', 'woff2');
        this.load.font(FONTS.dialogue, 'assets/fonts/vt323.woff2', 'woff2');
        this.load.tilemapTiledJSON(MAP_KEY, MAP_URL);

        for (const character of CHARACTER_IDS) {
            const key = playerTextureKey(character);
            this.load.spritesheet(key, spriteUrl(key), { frameWidth: CHARACTER_WIDTH, frameHeight: CHARACTER_HEIGHT });
        }
        for (const key of [...NPC_KEYS, ...TOWNSFOLK_KEYS, ...CAT_KEYS, HANDYMAN_KEY, JUNK_GUY_KEY, ...VEHICLE_KEYS, ...PACK_TRUCK_KEYS]) {
            this.load.image(key, spriteUrl(key));
        }
        this.load.spritesheet(JACK.key, JACK.url, { frameWidth: JACK.frameWidth, frameHeight: JACK.frameHeight });
    }

    create(): void {
        generatePlaceholderTextures(this);
        createWalkAnimations(this);
        this.sound.mute = !loadSettings().sound;
        const shortcut = devShortcut();

        if (shortcut) {
            startSession(this, loadSave() ?? newSave());
            this.scene.start(shortcut.scene, shortcut.data);
        } else {
            this.scene.start('Title');
        }
    }
}

// Dev builds only: http://localhost:8080/?scene=ScoopStack&data={"stopId":"soco"} opens that scene first, with the
// stored save (or a new one) in play, to check one screen quickly.
function devShortcut(): { scene: string; data: object } | null {
    const query = new URLSearchParams(window.location.search);
    const scene = import.meta.env.DEV ? query.get('scene') : null;

    return scene ? { scene, data: JSON.parse(query.get('data') ?? '{}') } : null;
}
