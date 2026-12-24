// Art for Bizen's sushi bar: the black counter, the trays, the recipe book, the fillings, the mat, the knife and the
// finished slices. Everything is painted straight onto a PixelTarget, because most of it moves or changes shape.
// The knife has no outline and a flat shadow instead; its handle faces the player.
import type { FillingId } from '../data/sushiBar.ts';
import { colorNumber, type ColorName } from '../palette.ts';
import type { PixelTarget } from './paint.ts';

export const FILLING_WIDTH = 32;
export const FILLING_HEIGHT = 24;
export const BOOK_ICON = { width: 42, height: 34 };
export const KNIFE = { width: 30, height: 84, tipX: 5 };
// The line where the counter ends and the trays begin.
export const TRAY_LINE_Y = 217;

export function box(target: PixelTarget, x: number, y: number, width: number, height: number, color: ColorName, alpha = 1): void {
    if (width > 0 && height > 0) {
        target.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height), colorNumber(color), alpha);
    }
}

export function disc(target: PixelTarget, cx: number, cy: number, radius: number, color: ColorName): void {
    for (let y = -radius; y < radius; y++) {
        const half = Math.round(Math.sqrt(radius * radius - (y + 0.5) ** 2));
        box(target, cx - half, cy + y, half * 2, 1, color);
    }
}

export function paintSushiBar(target: PixelTarget): void {
    box(target, 0, 0, 480, 270, 'bizenBlack');
    for (let y = 66; y < TRAY_LINE_Y; y += 25) {
        box(target, 0, y, 480, 1, 'bizenTile');
    }
    box(target, 0, 0, 480, 3, 'bizenRed');
    box(target, 0, TRAY_LINE_Y, 480, 270 - TRAY_LINE_Y, 'bizenNight');
    box(target, 0, TRAY_LINE_Y, 480, 2, 'bizenRed');
}

// A filling as it lies in its tray and in the recipe book, 32x24.
export function paintFilling(target: PixelTarget, filling: FillingId): void {
    const draw = (x: number, y: number, width: number, height: number, color: ColorName) => box(target, x, y, width, height, color);

    switch (filling) {
        case 'cucumber':
            for (let i = 0; i < 3; i++) {
                draw(1 + i, 2 + i * 7, 28, 6, 'cucumberSkin');
                draw(1 + i, 4 + i * 7, 28, 3, 'cucumber');
                draw(1 + i, 5 + i * 7, 28, 1, 'cucumberPale');
            }
            break;
        case 'avocado':
            for (let i = 0; i < 4; i++) {
                const x = 1 + i * 8;
                draw(x + 1, 2, 5, 20, 'avocadoSkin');
                draw(x, 5, 6, 14, 'avocadoSkin');
                draw(x + 2, 3, 4, 18, 'avocado');
                draw(x + 4, 5, 2, 14, 'avocadoPale');
            }
            break;
        case 'crab':
            for (let i = 0; i < 2; i++) {
                const y = 2 + i * 11;
                draw(1, y, 30, 9, 'crab');
                draw(1, y, 30, 3, 'crabPink');
                for (let k = 0; k < 5; k++) {
                    draw(5 + k * 6, y + 3, 1, 6, 'crabLine');
                }
            }
            break;
        case 'tuna':
            draw(2, 3, 28, 18, 'tuna');
            draw(2, 3, 28, 3, 'tunaLight');
            for (let k = 0; k < 4; k++) {
                draw(6 + k * 7, 7, 2, 12, 'tunaDark');
            }
            break;
        case 'salmon':
            draw(2, 3, 28, 18, 'salmon');
            for (let k = 0; k < 4; k++) {
                for (let j = 0; j < 6; j++) {
                    draw(4 + k * 7 + (j < 3 ? j : 5 - j), 3 + j * 3, 2, 3, 'salmonStripe');
                }
            }
            break;
        case 'spicyMayo':
            draw(14, 0, 4, 3, 'bizenRed');
            draw(12, 3, 8, 3, 'bizenRed');
            draw(9, 6, 14, 17, 'spicyMayo');
            draw(9, 6, 3, 17, 'spicyMayoLight');
            draw(12, 12, 9, 5, 'bizenRed');
            break;
        case 'roe':
            for (const [x, y] of [[6, 17], [12, 18], [18, 18], [24, 17], [9, 12], [15, 12], [21, 12], [12, 7], [18, 7]]) {
                disc(target, x + 1, y, 4, 'roeDark');
                disc(target, x + 1, y, 3, 'roe');
                draw(x - 1, y - 2, 2, 2, 'roeShine');
            }
            break;
    }
}

export function paintBookIcon(target: PixelTarget): void {
    box(target, 0, 0, 42, 34, 'bizenRedDark');
    box(target, 2, 2, 38, 30, 'bizenRed');
    box(target, 5, 4, 32, 25, 'whiteCream');
    box(target, 20, 2, 2, 30, 'bizenRedDark');
    for (let i = 0; i < 4; i++) {
        box(target, 8, 8 + i * 5, 9, 1, 'riceShade');
        box(target, 25, 8 + i * 5, 9, 1, 'riceShade');
    }
    box(target, 11, 12, 4, 4, 'salmon');
    box(target, 27, 17, 4, 4, 'cucumber');
}

// The tip is at (KNIFE.tipX, 0), and the knife leans to the right.
export function paintKnife(target: PixelTarget): void {
    const length = 82;
    const row = (j: number): [number, number] => {
        const right = KNIFE.tipX + Math.round(j * 0.24);
        const width = j < 52 ? Math.min(5, Math.round(j * 0.4)) : 5;
        return [right - width, width + 1];
    };
    for (let j = 0; j < length; j++) {
        const [x, width] = row(j);
        box(target, x + 3, j + 2, width, 1, 'ink', 0.4);
    }
    for (let j = 0; j < length; j++) {
        const [x, width] = row(j);
        box(target, x, j, width, 1, j < 52 ? 'knifeSteel' : j < 55 ? 'knifeCollar' : 'bizenRed');
    }
}

const STRIP_COLORS: Record<Exclude<FillingId, 'roe' | 'spicyMayo'>, [ColorName, ColorName]> = {
    cucumber: ['cucumber', 'cucumberSkin'],
    avocado: ['avocado', 'avocadoSkin'],
    crab: ['crab', 'crabPink'],
    tuna: ['tuna', 'tunaDark'],
    salmon: ['salmon', 'salmonStripe']
};

// A filling laid out on the rice.
export function paintStrip(target: PixelTarget, filling: FillingId, x: number, y: number, width: number, height: number): void {
    if (filling === 'roe') {
        for (let i = 0; i + 6 <= width; i += 6) {
            disc(target, x + i + 3, y + height / 2 - 2, 3, 'roeDark');
            disc(target, x + i + 5, y + height / 2 + 3, 3, 'roe');
            box(target, x + i + 2, y + height / 2 - 4, 1, 1, 'roeShine');
        }
        return;
    }
    if (filling === 'spicyMayo') {
        for (let i = 0; i + 4 <= width; i += 4) {
            const rise = [0, 2, 4, 2][(i / 4) % 4] * (height - 5) / 4;
            box(target, x + i, y + 1 + rise, 5, 4, 'spicyMayo');
            box(target, x + i, y + 1 + rise, 5, 1, 'spicyMayoLight');
        }
        return;
    }
    const [fill, edge] = STRIP_COLORS[filling];
    box(target, x, y, width, height, fill);
    if (filling === 'tuna' || filling === 'salmon') {
        for (let i = 4; i < width - 2; i += 9) {
            box(target, x + i, y, 2, height, edge);
        }
    } else {
        box(target, x, y, width, 3, edge);
    }
}

const CENTER_COLORS: Record<FillingId, ColorName> = {
    cucumber: 'cucumber', avocado: 'avocado', crab: 'crabPink', tuna: 'tuna', salmon: 'salmon', spicyMayo: 'spicyMayo', roe: 'roe'
};

// One finished slice, face up: nori, rice with its grains, and the fillings in the middle.
export function paintSlice(target: PixelTarget, fillings: readonly FillingId[], cx: number, cy: number, radius: number): void {
    disc(target, cx, cy, radius, 'noriGreen');
    disc(target, cx, cy, radius - 2, 'white');
    for (let y = -radius + 3, row = 0; y < radius - 3; y += 3, row++) {
        for (let x = -radius + 3 + (row % 2) * 2; x < radius - 3; x += 4) {
            if (x * x + y * y > (radius - 4) ** 2) {
                continue;
            }
            const grain = Math.abs(x * 7 + y * 13 + x * y) % 5;
            if (grain < 2) {
                box(target, cx + x, cy + y, 2, 1, 'riceGrain');
            } else if (grain === 2) {
                box(target, cx + x, cy + y, 1, 2, 'riceShade');
            } else if (grain === 3) {
                box(target, cx + x, cy + y, 2, 1, 'riceGrainLight');
            }
        }
    }
    const size = Math.max(3, Math.round(radius * 0.42));
    fillings.forEach((filling, i) => {
        const alone = fillings.length === 3 && i === 2;
        const x = Math.round(alone ? cx - size / 2 : cx + (i % 2 ? 0 : -size));
        const y = cy + (i > 1 ? 0 : -size);
        box(target, x, y, size, size, CENTER_COLORS[filling]);
        if (filling === 'roe' || filling === 'salmon') {
            box(target, x + 1, y + 1, 1, 1, 'salmonStripe');
        }
    });
}
