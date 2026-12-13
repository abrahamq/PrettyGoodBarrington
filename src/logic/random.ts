// "Mulberry32", a small, fast random-number generator. Returns a number in [0, 1) and the next seed,
// so the same seed always gives the same numbers (tests depend on that).
export function random(seed: number): [number, number] {
    const next = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(next ^ (next >>> 15), 1 | next);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return [((r ^ (r >>> 14)) >>> 0) / 4294967296, next];
}
