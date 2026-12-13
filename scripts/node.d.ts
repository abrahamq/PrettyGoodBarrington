// Just enough type information for the Node built-ins that scripts/ and tests use, so `tsc` can check them
// without adding @types/node (it is not on the allowed dependency list).

declare module 'node:fs' {
    export function existsSync(path: string): boolean;
    export function mkdirSync(path: string, options?: { recursive?: boolean }): string | undefined;
    export function writeFileSync(path: string, data: string | Uint8Array): void;
    export function readFileSync(path: string): Uint8Array;
}

declare module 'node:zlib' {
    export function deflateSync(data: Uint8Array): Uint8Array;
    export function inflateSync(data: Uint8Array): Uint8Array;
    export function crc32(data: Uint8Array | string, value?: number): number;
}

declare module 'node:fs' {
    export function readFileSync(path: string, encoding: 'utf8'): string;
}

declare module 'node:path' {
    export function resolve(...paths: string[]): string;
}

declare module 'node:url' {
    export function pathToFileURL(path: string): URL;
}

declare const process: { argv: string[] };
