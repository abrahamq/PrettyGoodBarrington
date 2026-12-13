// Turns one <svg> from a docs/mocks/*.dc.html mockup into Layer[] code for src/art/, printed to the terminal.
// Usage: node --experimental-strip-types scripts/mock-layers.ts docs/mocks/Main.dc.html [svg number, from 0]
// Colors the palette does not have yet print as NEW_rrggbb: add them to SCENERY in src/palette.ts under real names.
// <text> elements print as comments, because the game draws text in the scene, not in the backdrop.
import { readFileSync } from 'node:fs';
import { PALETTE, SCENERY } from '../src/palette.ts';

const [file, svgNumber = '0'] = process.argv.slice(2);
const html = readFileSync(file, 'utf8');
const svgs = [...html.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/g)];
const svg = svgs[Number(svgNumber)];

if (!svg) {
    throw new Error(`${file} has ${svgs.length} <svg> elements; there is no number ${svgNumber}`);
}

const NAMES = new Map<string, string>(Object.entries({ ...PALETTE, ...SCENERY }).map(([name, hex]) => [hex, name]));
const newColors = new Set<string>();

function attribute(attributes: string, name: string): string | undefined {
    return attributes.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
}

function colorName(hex: string): string {
    const known = NAMES.get(hex.toLowerCase());

    if (known) {
        return known;
    }

    newColors.add(hex.toLowerCase());
    return `NEW_${hex.slice(1).toLowerCase()}`;
}

function shapePath(tag: string, attributes: string): string {
    if (tag === 'path') {
        return `'${attribute(attributes, 'd')}'`;
    }

    const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((name) => attribute(attributes, name));
    return `rectPath(${x}, ${y}, ${width}, ${height})`;
}

function constantName(patternId: string): string {
    return `PATTERN_${patternId.replace(/[^a-z0-9]+/gi, '_').toUpperCase()}`;
}

function layerLines(body: string): string[] {
    const lines: string[] = [];

    for (const [, tag, attributes, inner] of body.matchAll(/<(rect|path|text)\b([^>]*)>([^<]*)/g)) {
        const fill = attribute(attributes, 'fill') ?? '#000000';
        const opacity = attribute(attributes, 'opacity');

        if (tag === 'text') {
            lines.push(`// TEXT "${inner.trim()}" x=${attribute(attributes, 'x')} baseline y=${attribute(attributes, 'y')} anchor=${attribute(attributes, 'text-anchor')} size=${attribute(attributes, 'font-size')} color=${colorName(fill)}`);
            continue;
        }

        const pattern = fill.match(/^url\(#(.*)\)$/);
        if (pattern) {
            lines.push(`...patternFill(${constantName(pattern[1])}, ${shapePath(tag, attributes)}),`);
            continue;
        }

        const alpha = opacity ? `, alpha: ${opacity}` : '';
        lines.push(`{ color: '${colorName(fill)}', path: ${shapePath(tag, attributes)}${alpha} },`);
    }

    return lines;
}

const indent = (lines: string[], spaces: number) => lines.map((line) => ' '.repeat(spaces) + line).join('\n');
const [defs = ''] = svg[2].match(/<defs>[\s\S]*?<\/defs>/) ?? [];
const drawing = svg[2].replace(defs, '');

console.log(`// From ${file}, <svg> number ${svgNumber}: ${svg[1].match(/viewBox="[^"]*"/)?.[0] ?? 'no viewBox'}`);
console.log("import { patternFill, type Layer, type Pattern } from './paint.ts';");
console.log("import { rectPath } from './svgPath.ts';\n");

for (const [, attributes, body] of defs.matchAll(/<pattern\b([^>]*)>([\s\S]*?)<\/pattern>/g)) {
    console.log(`const ${constantName(attribute(attributes, 'id') ?? '')}: Pattern = {`);
    console.log(`    width: ${attribute(attributes, 'width')},`);
    console.log(`    height: ${attribute(attributes, 'height')},`);
    console.log(`    layers: [\n${indent(layerLines(body), 8)}\n    ]\n};\n`);
}

console.log(`export const LAYERS: Layer[] = [\n${indent(layerLines(drawing), 4)}\n];`);

if (newColors.size > 0) {
    console.log(`\n// Colors to add to SCENERY in src/palette.ts (${newColors.size}):`);
    for (const hex of newColors) {
        console.log(`//   NEW_${hex.slice(1)}: '${hex}'`);
    }
}
