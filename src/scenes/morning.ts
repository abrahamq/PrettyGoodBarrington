// The short scene that opens a day: a card with the weekday and the time, then the green door opens and the player
// walks out onto the sidewalk. A tap or a key skips to the end.
import type { GameObjects, Scene } from 'phaser';
import { idleFrame, walkAnimationKey } from '../art/people.ts';
import type { CharacterId } from '../data/characters.ts';
import { DayCard } from '../ui/DayCard.ts';
import { openDoor } from './goingHome.ts';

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
const STEP_OUT_MS = 450;

// The player starts, and ends, where the sprite stands now.
export function playMorning(scene: Scene, { ui, weekday, time, player, character, doorX, doorstepY, doorDepth, onDone }: Morning): void {
    const { x, y } = player;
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
        player.setPosition(x, y).setVisible(true).setFrame(idleFrame('down'));
        onDone();
    };
    const stepOut = () => {
        if (done) {
            return;
        }
        // The camera stays on the sidewalk, where the player is about to be.
        scene.cameras.main.stopFollow();
        door = openDoor(scene, doorX, doorstepY, doorDepth);
        player.setPosition(doorX, doorstepY).setVisible(true).anims.play(walkAnimationKey(character, 'down'), true);
        scene.tweens.add({ targets: player, x, y, duration: STEP_OUT_MS, onComplete: finish });
    };

    player.setVisible(false);
    const card = new DayCard(ui, weekday, time, () => scene.time.delayedCall(LOOK_MS, stepOut));
    scene.input.on('pointerdown', finish);
    scene.input.keyboard?.on('keydown', finish);
}
