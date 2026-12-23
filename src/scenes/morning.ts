// The short scene that opens a day: a card with the weekday and the time, then the green door opens and the player
// walks out onto the sidewalk. A tap or a key skips to the end.
import type { GameObjects, Scene } from 'phaser';
import { idleFrame, walkAnimationKey } from '../art/people.ts';
import type { CharacterId } from '../data/characters.ts';
import { DayCard } from '../ui/DayCard.ts';
import { openDoor } from './door.ts';

export interface Morning {
    // The card goes on the UI scene, so it covers the HUD too.
    ui: Scene;
    weekday: string;
    time: string;
    player: GameObjects.Sprite;
    character: CharacterId;
    // The middle of the door and the street in front of it, in map pixels.
    doorX: number;
    doorstepY: number;
    doorDepth: number;
    onDone: () => void;
}

const LOOK_MS = 350;
const STAND_MS = 200;
const STEP_OUT_MS = 720;
const DOOR_CLOSES_MS = 120;
// While the player is still in the doorway, only the part of them inside its 12 pixels shows.
const DOORWAY = { x: 2, width: 12, height: 24 };

// The player walks straight down from the door, and stays there: right in front of it, where the sprite ends up.
export function playMorning(scene: Scene, { ui, weekday, time, player, character, doorX, doorstepY, doorDepth, onDone }: Morning): void {
    const { y } = player;
    let door: GameObjects.Rectangle | undefined;
    let done = false;

    const finish = () => {
        if (done) {
            return;
        }
        done = true;
        scene.input.off('pointerdown', finish);
        scene.input.keyboard?.off('keydown', finish);
        scene.tweens.killTweensOf(player);
        card.destroy();
        door?.destroy();
        player.anims.stop();
        player.setPosition(doorX, y).setVisible(true).setCrop().setFrame(idleFrame('down'));
        onDone();
    };
    const after = (ms: number, next: () => void) => scene.time.delayedCall(ms, () => {
        if (!done) {
            next();
        }
    });
    const openUp = () => {
        // The camera stays on the sidewalk, where the player is about to be.
        scene.cameras.main.stopFollow();
        door = openDoor(scene, doorX, doorstepY, doorDepth);
        player.setPosition(doorX, doorstepY).setVisible(true).setFrame(idleFrame('down')).setCrop(DOORWAY.x, 0, DOORWAY.width, DOORWAY.height);
        after(STAND_MS, stepOut);
    };
    const stepOut = () => {
        player.anims.play(walkAnimationKey(character, 'down'), true);
        scene.tweens.add({
            targets: player,
            y,
            duration: STEP_OUT_MS,
            onUpdate: (tween) => {
                if (tween.progress >= 0.5) {
                    player.setCrop();
                }
            },
            onComplete: () => {
                player.anims.stop();
                player.setFrame(idleFrame('down'));
                after(DOOR_CLOSES_MS, finish);
            }
        });
    };

    player.setPosition(doorX, y).setVisible(false);
    const card = new DayCard(ui, weekday, time, () => after(LOOK_MS, openUp));
    scene.input.on('pointerdown', finish);
    scene.input.keyboard?.on('keydown', finish);
}
