// Checks the Coco's Candy Shop art: one 12x12 sprite per candy, jars big enough to tap, the bag's size,
// and customer looks and faces.
import { describe, expect, it } from 'vitest';
import {
    BAG_HEIGHT, BAG_WIDTH, CANDY_ART, CANDY_BAG, CANDY_SIZE, CUSTOMER_CROP_HEIGHT, JAR_AREAS, JAR_HEIGHT, JAR_WIDTH, jarAt, pickCustomerLook
} from '../src/art/candyShop.ts';
import type { Layer } from '../src/art/paint.ts';
import { CHARACTER_HEIGHT, NPC_ART, customerLayers } from '../src/art/people.ts';
import { pathToSpans } from '../src/art/svgPath.ts';
import { CANDIES } from '../src/data/candyShop.ts';
import { GAME_HEIGHT, GAME_WIDTH } from '../src/layout.ts';

function fitsIn(layers: Layer[], width: number, height: number): boolean {
    return layers
        .flatMap((layer) => pathToSpans(layer.path))
        .every((span) => span.x >= 0 && span.y >= 0 && span.x + span.width <= width && span.y < height);
}

describe('candies and bag', () => {
    it('has a 12x12 sprite for every candy on the shelves', () => {
        for (const candy of CANDIES) {
            expect(CANDY_ART[candy.id].length, candy.id).toBeGreaterThan(0);
            expect(fitsIn(CANDY_ART[candy.id], CANDY_SIZE, CANDY_SIZE), candy.id).toBe(true);
        }
    });

    it('draws the bag inside its 46x50 frame', () => {
        expect(fitsIn(CANDY_BAG, BAG_WIDTH, BAG_HEIGHT)).toBe(true);
    });
});

describe('jars', () => {
    it('has a tap area for each of the 10 jars, at least 24 game pixels each way, on screen', () => {
        expect(JAR_AREAS).toHaveLength(CANDIES.length);
        expect(JAR_WIDTH).toBeGreaterThanOrEqual(24);
        expect(JAR_HEIGHT).toBeGreaterThanOrEqual(24);
        for (const jar of JAR_AREAS) {
            expect(jar.x + JAR_WIDTH).toBeLessThanOrEqual(GAME_WIDTH);
            expect(jar.y + JAR_HEIGHT).toBeLessThanOrEqual(GAME_HEIGHT);
        }
    });

    it('finds the jar under a tap, or none', () => {
        expect(jarAt(JAR_AREAS[0].x + 1, JAR_AREAS[0].y + 1)).toBe(0);
        expect(jarAt(JAR_AREAS[7].x + JAR_WIDTH - 1, JAR_AREAS[7].y + JAR_HEIGHT - 1)).toBe(7);
        expect(jarAt(400, 250)).toBeNull();
    });

    it('keeps the tap areas from overlapping', () => {
        JAR_AREAS.forEach((a, i) => {
            JAR_AREAS.slice(i + 1).forEach((b) => {
                const apart = a.x + JAR_WIDTH <= b.x || b.x + JAR_WIDTH <= a.x || a.y + JAR_HEIGHT <= b.y || b.y + JAR_HEIGHT <= a.y;
                expect(apart).toBe(true);
            });
        });
    });
});

describe('customers', () => {
    it('picks the same look from the same seed', () => {
        expect(pickCustomerLook(false, 11)).toEqual(pickCustomerLook(false, 11));
    });

    it('dresses NY visitors in a dark jacket and sunglasses, with no cap', () => {
        const [look] = pickCustomerLook(true, 11);
        const layers = customerLayers(look, 'neutral');

        expect(look).toMatchObject({ nyVisitor: true, hair: 'ink', shirt: 'nyJacket', hat: null });
        expect(layers.some((layer) => layer.color === 'sunglasses')).toBe(true);
    });

    it('changes only the face between moods', () => {
        const [look] = pickCustomerLook(false, 11);
        const neutral = customerLayers(look, 'neutral');
        const happy = customerLayers(look, 'happy');
        const upset = customerLayers(look, 'upset');
        const changed = (other: Layer[]) => other.filter((layer, i) => JSON.stringify(layer) !== JSON.stringify(neutral[i]));

        expect(changed(happy)).toHaveLength(1);
        expect(changed(upset)).toHaveLength(1);
    });

    it('crops at the waist, inside the 16x24 person', () => {
        expect(CUSTOMER_CROP_HEIGHT).toBeLessThan(CHARACTER_HEIGHT);
    });

    it('leaves the shopkeepers with their neutral faces', () => {
        expect(NPC_ART['npc-scooper']).toContainEqual({ color: 'brickMortar', path: 'M7 7h2v1h-2z' });
    });
});
