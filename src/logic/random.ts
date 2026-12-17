// A small seeded random-number generator, shared by the minigames. Rules files keep the seed in their state,
// so the same seed always plays out the same way, and tests can pick a seed.

// "Mulberry32", a small, fast random-number generator. Returns a number in [0, 1) and the next seed.
export function random(seed: number): [number, number] {
    const next = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(next ^ (next >>> 15), 1 | next);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return [((r ^ (r >>> 14)) >>> 0) / 4294967296, next];
}

// A whole number from 0 up to (but not including) `count`, and the next seed.
export function randomIndex(seed: number, count: number): [number, number] {
    const [roll, next] = random(seed);
    return [Math.floor(roll * count), next];
}

// A shuffled copy of `items` (Fisher-Yates), and the next seed.
export function shuffle<T>(items: readonly T[], seed: number): [T[], number] {
    const out = [...items];
    let next = seed;

    for (let i = out.length - 1; i > 0; i--) {
        let j: number;
        [j, next] = randomIndex(next, i + 1);
        [out[i], out[j]] = [out[j], out[i]];
    }

    return [out, next];
}
