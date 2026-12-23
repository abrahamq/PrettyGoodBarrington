// The green door to the player's apartment, standing open: a dark doorway over the drawn door.
import type { GameObjects, Scene } from 'phaser';
import { colorNumber } from '../palette.ts';

const HEIGHT = 24;
const WIDTH = 12;

export function openDoor(scene: Scene, doorX: number, doorstepY: number, depth: number): GameObjects.Rectangle {
    return scene.add.rectangle(doorX - WIDTH / 2, doorstepY - HEIGHT, WIDTH, HEIGHT, colorNumber('ink')).setOrigin(0).setDepth(depth);
}
