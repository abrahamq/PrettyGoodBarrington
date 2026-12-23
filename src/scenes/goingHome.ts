// The short scene when the player goes to bed: they step through the green door, the window upstairs lights up,
// someone crosses it, and it goes dark. A tap or a key skips to the end.
import type { GameObjects, Scene } from 'phaser';
import { colorNumber } from '../palette.ts';

export interface GoingHome {
    player: GameObjects.Sprite;
    // The middle of the door and the street in front of it, in map pixels.
    doorX: number;
    doorstepY: number;
    // The glass of the apartment's window.
    glass: { x: number; y: number; width: number; height: number };
    // Below the night tint, and above it.
    doorDepth: number;
    lightDepth: number;
    onDone: () => void;
}

const DOOR_HEIGHT = 24;
const STAIRS_MS = 800;
const CROSSING_MS = 1500;
const SHADOW_WIDTH = 7;
// Halos around the lit glass: how far each one reaches, and how strong it is.
const GLOW = [[14, 0.1], [8, 0.14], [4, 0.2]] as const;

// The green door standing open: a dark doorway over the drawn door.
export function openDoor(scene: Scene, doorX: number, doorstepY: number, depth: number): GameObjects.Rectangle {
    return scene.add.rectangle(doorX - 6, doorstepY - DOOR_HEIGHT, 12, DOOR_HEIGHT, colorNumber('ink')).setOrigin(0).setDepth(depth);
}

export function playGoingHome(scene: Scene, { player, doorX, doorstepY, glass, doorDepth, lightDepth, onDone }: GoingHome): void {
    const door = openDoor(scene, doorX, doorstepY, doorDepth);
    const light = scene.add.graphics().setDepth(lightDepth);
    let done = false;

    const finish = () => {
        if (!done) {
            done = true;
            scene.input.off('pointerdown', finish);
            scene.input.keyboard?.off('keydown', finish);
            onDone();
        }
    };
    // Not at once, so the press that picked GO TO BED does not skip the scene too.
    scene.time.delayedCall(300, () => {
        scene.input.on('pointerdown', finish);
        scene.input.keyboard?.on('keydown', finish);
    });

    // `crossed` goes from 0 to 1 as the shadow walks from the left of the window to the right.
    const drawLight = (crossed: number) => {
        const { x, y, width, height } = glass;
        light.clear();
        for (const [reach, alpha] of GLOW) {
            light.fillStyle(colorNumber('gold'), alpha).fillRect(x - reach, y - reach, width + reach * 2, height + reach * 2);
        }
        light.fillStyle(colorNumber('gold')).fillRect(x, y, width, height);

        const left = Math.round(x - SHADOW_WIDTH + crossed * (width + SHADOW_WIDTH));
        const shadow = (from: number, top: number, wide: number, high: number) => {
            const start = Math.max(x, from);
            const end = Math.min(x + width, from + wide);
            if (end > start) {
                light.fillStyle(colorNumber('wood')).fillRect(start, top, end - start, high);
            }
        };
        shadow(left + 1, y + 3, SHADOW_WIDTH - 2, 4);
        shadow(left, y + 7, SHADOW_WIDTH, height - 7);
        light.fillStyle(colorNumber('whiteCream')).fillRect(x + 3, y, 1, height).fillRect(x, y + 4, width, 1);
    };

    scene.tweens.add({ targets: player, x: doorX, duration: 200 });
    scene.tweens.add({
        targets: player,
        y: doorstepY,
        delay: 250,
        duration: 400,
        onComplete: () => {
            player.setVisible(false);
            door.destroy();
            scene.time.delayedCall(STAIRS_MS, () => {
                drawLight(0);
                scene.tweens.addCounter({
                    from: 0,
                    to: 1,
                    delay: 400,
                    duration: CROSSING_MS,
                    onUpdate: (tween) => drawLight(tween.getValue() ?? 0),
                    onComplete: () => scene.time.delayedCall(500, () => {
                        light.clear();
                        scene.time.delayedCall(400, finish);
                    })
                });
            });
        }
    });
}
