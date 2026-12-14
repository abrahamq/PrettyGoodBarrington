// Checks the home-screen install file: it asks for full screen, and each icon it lists exists at the stated size.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../scripts/png.ts';
import { PALETTE } from '../src/palette.ts';

interface ManifestIcon {
    src: string;
    sizes: string;
}

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

describe('manifest.webmanifest', () => {
    it('opens full screen in landscape', () => {
        expect(manifest.display).toBe('fullscreen');
        expect(manifest.orientation).toBe('landscape');
    });

    it('uses relative paths, so it works from a subfolder', () => {
        const paths = [manifest.start_url, manifest.scope, ...manifest.icons.map((icon: ManifestIcon) => icon.src)];
        for (const path of paths) {
            expect(path.startsWith('/')).toBe(false);
        }
    });

    it('lists a 192 and a 512 pixel icon', () => {
        const sizes = manifest.icons.map((icon: ManifestIcon) => icon.sizes);
        expect(sizes).toContain('192x192');
        expect(sizes).toContain('512x512');
    });

    it('lists icons that exist at the stated size', () => {
        for (const icon of manifest.icons as ManifestIcon[]) {
            const image = decodePng(readFileSync(`public/${icon.src}`));
            expect(`${image.width}x${image.height}`).toBe(icon.sizes);
        }
    });

    it('is linked from the page', () => {
        expect(readFileSync('index.html', 'utf8')).toContain('rel="manifest" href="/manifest.webmanifest"');
    });

    it('uses the ink color', () => {
        expect(manifest.background_color).toBe(PALETTE.ink);
        expect(manifest.theme_color).toBe(PALETTE.ink);
    });
});
