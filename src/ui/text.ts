// Text helpers. All in-canvas text uses the Press Start 2P pixel font at 8px (16px for big titles, 24px for the logo),
// so each glyph pixel lands on whole game pixels. The font is monospaced: each character is `size` pixels wide.
import type { GameObjects, Scene } from 'phaser';
import { colorHex, type ColorName } from '../palette.ts';

export const FONTS = {
    pixel: 'PressStart2P',
    dialogue: 'VT323'
} as const;

export type PixelSize = 8 | 16 | 24;

export interface TextShadow {
    color: ColorName;
    offset: number;
}

export function addPixelText(
    scene: Scene,
    x: number,
    y: number,
    text: string,
    color: ColorName,
    size: PixelSize = 8
): GameObjects.Text {
    return scene.add.text(x, y, text, {
        fontFamily: FONTS.pixel,
        fontSize: `${size}px`,
        color: colorHex(color)
    });
}

// The browser draws text with soft, see-through edge pixels, which look blurry on dark backgrounds such as the
// Scoop Stack flavor board. This makes every pixel of a one-color text either solid in `color` or empty, each time
// it is redrawn. Use it only on light text over a dark board: applied to every text it made some screens unreadable.
export function addCrispPixelText(scene: Scene, x: number, y: number, text: string, color: ColorName): GameObjects.Text {
    return crisp(addPixelText(scene, x, y, text, color), color);
}

function crisp(text: GameObjects.Text, color: ColorName): GameObjects.Text {
    const draw = text.updateText.bind(text);

    text.updateText = () => {
        draw();
        hardenEdges(text, color);
        return text;
    };
    hardenEdges(text, color);
    return text;
}

function hardenEdges(text: GameObjects.Text, color: ColorName): void {
    const { canvas, context } = text;
    if (!context || canvas.width === 0 || canvas.height === 0) {
        return;
    }

    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = image.data;
    // Solid pixels take the exact text color, since a faint edge pixel's own color comes back from the canvas
    // rounded and dark.
    const hex = parseInt(colorHex(color).slice(1), 16);
    for (let i = 0; i < pixels.length; i += 4) {
        const solid = pixels[i + 3] >= 128;
        pixels[i] = (hex >> 16) & 255;
        pixels[i + 1] = (hex >> 8) & 255;
        pixels[i + 2] = hex & 255;
        pixels[i + 3] = solid ? 255 : 0;
    }
    context.putImageData(image, 0, 0);

    const renderer = text.renderer as { gl?: unknown; canvasToTexture?: (...args: unknown[]) => unknown } | undefined;
    if (renderer?.gl && renderer.canvasToTexture) {
        text.frame.source.glTexture = renderer.canvasToTexture(canvas, text.frame.source.glTexture, true) as typeof text.frame.source.glTexture;
    }
}

export function pixelTextWidth(text: string, size: PixelSize = 8): number {
    return text.length * size;
}

// Left x that centers the text on centerX, rounded to a whole pixel.
export function centeredX(text: string, centerX: number, size: PixelSize = 8): number {
    return Math.round(centerX - pixelTextWidth(text, size) / 2);
}

// Draws hard drop shadows first (farthest first), then the text itself on top.
export function addShadowedText(
    scene: Scene,
    x: number,
    y: number,
    text: string,
    color: ColorName,
    shadows: TextShadow[],
    size: PixelSize = 8
): GameObjects.Text {
    const farthestFirst = [...shadows].sort((a, b) => b.offset - a.offset);

    for (const shadow of farthestFirst) {
        addPixelText(scene, x + shadow.offset, y + shadow.offset, text, shadow.color, size);
    }

    return addPixelText(scene, x, y, text, color, size);
}
