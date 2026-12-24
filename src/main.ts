// Entry point: the Phaser game config (a 480x270 pixel-art canvas scaled to fit the screen) and the scene list.
import { AUTO, Game, Scale } from 'phaser';
import './style.css';
import { GAME_HEIGHT, GAME_WIDTH } from './layout.ts';
import { PALETTE } from './palette.ts';
import { Account } from './scenes/Account.ts';
import { Boot } from './scenes/Boot.ts';
import { Calibrate } from './scenes/Calibrate.ts';
import { CharacterSelect } from './scenes/CharacterSelect.ts';
import { DayEnd } from './scenes/DayEnd.ts';
import { Leaderboard } from './scenes/Leaderboard.ts';
import { BreakfastRush } from './scenes/minigames/BreakfastRush.ts';
import { CurtainCall } from './scenes/minigames/CurtainCall.ts';
import { DoggonePizza } from './scenes/minigames/DoggonePizza.ts';
import { CandyShop } from './scenes/minigames/CandyShop.ts';
import { HedgeTrim } from './scenes/minigames/HedgeTrim.ts';
import { NoodleShop } from './scenes/minigames/NoodleShop.ts';
import { PackTruck } from './scenes/minigames/PackTruck.ts';
import { PipeBurst } from './scenes/minigames/PipeBurst.ts';
import { ScoopStack } from './scenes/minigames/ScoopStack.ts';
import { SushiBar } from './scenes/minigames/SushiBar.ts';
import { Options } from './scenes/Options.ts';
import { Overworld } from './scenes/Overworld.ts';
import { Pause } from './scenes/Pause.ts';
import { Title } from './scenes/Title.ts';
import { UI } from './scenes/UI.ts';

const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    parent: 'game-container',
    backgroundColor: PALETTE.ink,
    pixelArt: true,
    roundPixels: true,
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH
    },
    scene: [
        Boot,
        Title,
        Options,
        Calibrate,
        Leaderboard,
        Account,
        CharacterSelect,
        Overworld,
        UI,
        Pause,
        DayEnd,
        ScoopStack,
        BreakfastRush,
        CurtainCall,
        DoggonePizza,
        CandyShop,
        NoodleShop,
        SushiBar,
        HedgeTrim,
        PipeBurst,
        PackTruck
    ]
};

const game = new Game(config);

// Dev builds only: lets you inspect the running game from the browser console as `game`.
if (import.meta.env.DEV) {
    (window as unknown as { game: Game }).game = game;
}
