// The rules of Bizen's sushi bar. No Phaser here: the scene (src/scenes/minigames/SushiBar.ts) passes in the time and the
// player's moves, draws the state, and reacts to `events`.
// One order goes: fill (tap fillings, drag the mat up) -> slice (swipe the cuts) -> plate, and then the next order.
// Until the player has worked a shift to the end, the first order is a lesson with no clock, and a New Yorker follows it.
import { newYorkerChance, type DayKind } from '../data/newYorkers.ts';
import { RECIPES, SUSHI_BAR, type FillingId, type Recipe } from '../data/sushiBar.ts';
import { random, randomIndex } from './random.ts';

export type Stage = 'fill' | 'badRoll' | 'slice' | 'plate' | 'walkedOut' | 'levelUp' | 'done';
// What the lesson is about right now. 'newYorker' holds the game still until endLesson.
export type Lesson = 'book' | 'fill' | 'roll' | 'slice' | 'newYorker';
export type Grade = 'perfect' | 'sloppy' | 'noTip' | 'noPay';

export interface Order {
    recipe: Recipe;
    slices: number;
    newYorker: boolean;
    // null: this customer waits forever. Below 0, the ticket is flashing.
    patienceMs: number | null;
    patienceLeftMs: number;
}

export interface Rolling {
    // How far up the mat is: 0 to 1.
    progress: number;
    lastProgress: number;
    speed: number;
    // Since the mat first moved.
    ms: number;
    fastMs: number;
    slowMs: number;
}

export interface RollResult {
    grade: Grade;
    wrongFillings: number;
    flaws: Flaw[];
    payCents: number;
    tipCents: number;
}

export type Flaw = 'tooFast' | 'tooSlow' | 'uneven';

export type SushiEvent =
    | { kind: 'filling' } | { kind: 'full' } | { kind: 'rolled' } | { kind: 'badRoll' } | { kind: 'cut' } | { kind: 'walkedOut' }
    | { kind: 'served'; result: RollResult } | { kind: 'levelUp'; level: number };

export interface SushiBarState {
    seed: number;
    day: DayKind;
    level: number;
    // Perfect rolls so far toward the next level.
    perfects: number;
    stage: Stage;
    stageMs: number;
    shiftLeftMs: number;
    order: Order;
    fillings: FillingId[];
    rolling: Rolling;
    // Where the cuts are, from 0 (left end) to 1.
    cuts: number[];
    bookOpen: boolean;
    // The book has a recipe in it that the player has not seen.
    bookNews: boolean;
    lesson: Lesson | null;
    result: RollResult | null;
    served: number;
    perfectRolls: number;
    payCents: number;
    tipCents: number;
    events: SushiEvent[];
}

const TOP_LEVEL = SUSHI_BAR.levels.length;
const NOT_ROLLED: Rolling = { progress: 0, lastProgress: 0, speed: 0, ms: 0, fastMs: 0, slowMs: 0 };

export function sushiPlayerLevel(level: number): number {
    return Number.isFinite(level) ? Math.min(TOP_LEVEL, Math.max(1, Math.floor(level))) : 1;
}

export function savedPerfectRolls(perfects: number): number {
    return Number.isFinite(perfects) ? Math.min(SUSHI_BAR.perfectsToLevelUp - 1, Math.max(0, Math.floor(perfects))) : 0;
}

export function recipesAt(level: number): Recipe[] {
    return RECIPES.filter((recipe) => recipe.level <= level);
}

export function hasFilling(level: number, filling: FillingId): boolean {
    return recipesAt(level).some(({ fillings }) => (fillings as readonly FillingId[]).includes(filling));
}

// A new order, never for the same roll as the last one, and the next seed.
export function newOrder(seed: number, day: DayKind, level: number, last?: Recipe, forceNewYorker = false): [Order, number] {
    const pool = recipesAt(level).filter((recipe) => recipe !== last);
    const newest = level > 1 ? pool.filter((recipe) => recipe.level === level) : [];
    const rules = SUSHI_BAR.levels[level - 1];
    let roll: number;
    let index: number;
    let next = seed;

    [roll, next] = random(next);
    const from = newest.length > 0 && roll < SUSHI_BAR.newRecipeChance ? newest : pool;
    [index, next] = randomIndex(next, from.length);
    const recipe = from[index];
    [index, next] = randomIndex(next, rules.slices.length);
    const slices = rules.slices[index];
    [roll, next] = random(next);
    const newYorker = forceNewYorker || roll < newYorkerChance(day, level === TOP_LEVEL);
    const patienceMs = newYorker ? rules.patienceMs.newYorker : rules.patienceMs.regular;

    return [{ recipe, slices, newYorker, patienceMs, patienceLeftMs: patienceMs ?? 0 }, next];
}

export interface SushiOptions {
    level?: number;
    perfects?: number;
    day?: DayKind;
    lesson?: boolean;
}

export function newSushiBar(seed: number, { level = 1, perfects = 0, day = 'weekday', lesson = false }: SushiOptions = {}): SushiBarState {
    const playerLevel = sushiPlayerLevel(level);
    const [order, next] = newOrder(seed, day, playerLevel);
    const first: Order = { recipe: RECIPES[0], slices: 4, newYorker: false, patienceMs: null, patienceLeftMs: 0 };

    return {
        seed: next,
        day,
        level: playerLevel,
        perfects: savedPerfectRolls(perfects),
        stage: 'fill',
        stageMs: 0,
        shiftLeftMs: SUSHI_BAR.shiftMs,
        order: lesson ? first : order,
        fillings: [],
        rolling: NOT_ROLLED,
        cuts: [],
        bookOpen: false,
        bookNews: false,
        lesson: lesson ? 'book' : null,
        result: null,
        served: 0,
        perfectRolls: 0,
        payCents: 0,
        tipCents: 0,
        events: []
    };
}

// The player's moves

export function toggleBook(state: SushiBarState): SushiBarState {
    if ((state.stage !== 'fill' && state.stage !== 'slice') || state.lesson === 'newYorker') {
        return { ...state, events: [] };
    }
    return { ...state, bookOpen: !state.bookOpen, bookNews: false, events: [] };
}

// Lays a filling on the rice, or takes it off again. It also closes the book.
export function tapFilling(state: SushiBarState, filling: FillingId): SushiBarState {
    if (state.stage !== 'fill' || state.lesson === 'newYorker' || state.rolling.progress > 0 || !hasFilling(state.level, filling)) {
        return { ...state, events: [] };
    }
    const closed = { ...state, bookOpen: false };
    if (!state.fillings.includes(filling) && state.fillings.length >= SUSHI_BAR.maxFillings) {
        return { ...closed, events: [{ kind: 'full' }] };
    }
    const fillings = state.fillings.includes(filling)
        ? state.fillings.filter((one) => one !== filling)
        : [...state.fillings, filling];

    // In the lesson, the mat waits for the right fillings.
    const lesson = state.lesson && (wrongFillings(state.order.recipe, fillings) === 0 ? 'roll' : 'fill');
    return { ...closed, fillings, lesson, events: [{ kind: 'filling' }] };
}

export function canRoll(state: SushiBarState): boolean {
    return state.stage === 'fill' && !state.bookOpen && state.fillings.length >= SUSHI_BAR.minFillings
        && (state.lesson === null || state.lesson === 'roll');
}

// Pushes the mat up to `progress`. It never comes back down.
export function rollTo(state: SushiBarState, progress: number): SushiBarState {
    if (!canRoll(state)) {
        return { ...state, events: [] };
    }
    const next = Math.min(1, Math.max(state.rolling.progress, progress));
    return { ...state, rolling: { ...state.rolling, progress: next }, events: [] };
}

export function cutAt(state: SushiBarState, x: number): SushiBarState {
    const gap = SUSHI_BAR.cutGap;
    if (state.stage !== 'slice' || state.bookOpen || x < gap || x > 1 - gap || state.cuts.some((cut) => Math.abs(cut - x) < gap)) {
        return { ...state, events: [] };
    }
    const next: SushiBarState = { ...state, cuts: [...state.cuts, x].sort((a, b) => a - b), events: [{ kind: 'cut' }] };
    return next.cuts.length === state.order.slices - 1 ? serve(next) : next;
}

// Taps the "too fast" card away.
export function dismissCard(state: SushiBarState): SushiBarState {
    return state.stage === 'badRoll' ? afterBadRoll({ ...state, events: [] }) : { ...state, events: [] };
}

// The New Yorker's message has been read: the shift starts, with that New Yorker's order.
export function endLesson(state: SushiBarState): SushiBarState {
    return state.lesson === 'newYorker' ? { ...state, lesson: null, events: [] } : { ...state, events: [] };
}

// Scoring

// Swapping one filling for another counts as one mistake.
export function wrongFillings(recipe: Recipe, fillings: readonly FillingId[]): number {
    const wanted: readonly FillingId[] = recipe.fillings;
    const missing = wanted.filter((one) => !fillings.includes(one)).length;
    const extra = fillings.filter((one) => !wanted.includes(one)).length;

    return Math.max(missing, extra);
}

export function sliceWidths(cuts: readonly number[]): number[] {
    const edges = [0, ...cuts, 1];
    return edges.slice(1).map((edge, i) => edge - edges[i]);
}

export function rollFlaw(rolling: Rolling): 'tooFast' | 'tooSlow' | null {
    const flicked = rolling.progress === 1 && rolling.ms < SUSHI_BAR.roll.shortestMs;
    if (flicked || rolling.fastMs > SUSHI_BAR.roll.tooFastMs) {
        return 'tooFast';
    }
    return rolling.slowMs > SUSHI_BAR.roll.tooSlowMs ? 'tooSlow' : null;
}

export function scoreRoll(state: SushiBarState): RollResult {
    const { order, fillings, rolling, cuts } = state;
    const wrong = wrongFillings(order.recipe, fillings);
    const even = 1 / order.slices;
    const uneven = sliceWidths(cuts).some((width) => Math.abs(width - even) / even > SUSHI_BAR.unevenShare);
    const flaw = rollFlaw(rolling);
    const flaws: Flaw[] = [...(flaw ? [flaw] : []), ...(uneven ? ['uneven' as const] : [])];
    const grade: Grade = wrong > 1 ? 'noPay' : wrong === 1 ? 'noTip' : flaws.length > 0 ? 'sloppy' : 'perfect';
    const tip = grade === 'perfect' || grade === 'sloppy' ? SUSHI_BAR.tipCents[grade] : 0;

    return {
        grade,
        wrongFillings: wrong,
        flaws,
        payCents: grade === 'noPay' ? 0 : SUSHI_BAR.rollCents,
        tipCents: tip * (order.newYorker ? SUSHI_BAR.newYorkerTipFactor : 1)
    };
}

function serve(state: SushiBarState): SushiBarState {
    const result = scoreRoll(state);
    const perfect = result.grade === 'perfect';

    return {
        ...state,
        stage: 'plate',
        stageMs: 0,
        bookOpen: false,
        result,
        served: state.served + (result.payCents > 0 ? 1 : 0),
        perfectRolls: state.perfectRolls + (perfect ? 1 : 0),
        perfects: state.perfects + (perfect && state.level < TOP_LEVEL ? 1 : 0),
        payCents: state.payCents + result.payCents + result.tipCents,
        tipCents: state.tipCents + result.tipCents,
        events: [...state.events, { kind: 'served', result }]
    };
}

// Time

// The shift clock stands still during the lesson, the "too fast" card and the level-up message.
export function updateSushiBar(state: SushiBarState, ms: number): SushiBarState {
    const next: SushiBarState = { ...state, stageMs: state.stageMs + ms, events: [] };

    switch (state.stage) {
        case 'fill':
        case 'slice':
            if (state.lesson === 'newYorker') {
                return next;
            }
            return updateOrder(next, ms);
        case 'badRoll':
            return next.stageMs >= SUSHI_BAR.badRollMs ? afterBadRoll(next) : next;
        case 'plate':
            return next.stageMs >= SUSHI_BAR.plateMs ? afterPlate(runClock(next, ms)) : runClock(next, ms);
        case 'walkedOut':
            return next.stageMs >= SUSHI_BAR.walkedOutMs ? nextOrder(runClock(next, ms)) : runClock(next, ms);
        case 'levelUp':
            return next.stageMs >= SUSHI_BAR.levelUpMs ? nextOrder(next) : next;
        case 'done':
            return next;
    }
}

function runClock(state: SushiBarState, ms: number): SushiBarState {
    return state.lesson ? state : { ...state, shiftLeftMs: Math.max(0, state.shiftLeftMs - ms) };
}

function updateOrder(before: SushiBarState, ms: number): SushiBarState {
    let state = runClock(before, ms);

    if (state.order.patienceMs !== null) {
        const patienceLeftMs = state.order.patienceLeftMs - ms;
        state = { ...state, order: { ...state.order, patienceLeftMs } };
        if (patienceLeftMs <= -SUSHI_BAR.walkOutFlashMs) {
            return { ...state, stage: 'walkedOut', stageMs: 0, bookOpen: false, events: [{ kind: 'walkedOut' }] };
        }
    }
    if (state.stage !== 'fill' || state.rolling.progress === 0) {
        return state;
    }

    const rolling = timeRolling(state.rolling, ms, state.bookOpen);
    if (rolling.progress < 1) {
        return { ...state, rolling };
    }
    return rollFlaw(rolling)
        ? { ...state, rolling, stage: 'badRoll', stageMs: 0, bookOpen: false, events: [{ kind: 'badRoll' }] }
        : startSlicing({ ...state, rolling, events: [{ kind: 'rolled' }] });
}

// Measures how fast the mat is moving, smoothed so that one jumpy frame doesn't count.
function timeRolling(rolling: Rolling, ms: number, paused: boolean): Rolling {
    if (ms <= 0) {
        return rolling;
    }
    const { tooFast, tooSlow, smoothingMs } = SUSHI_BAR.roll;
    const now = (rolling.progress - rolling.lastProgress) / (ms / 1000);
    const speed = rolling.speed + (now - rolling.speed) * (1 - Math.exp(-ms / smoothingMs));

    return {
        progress: rolling.progress,
        lastProgress: rolling.progress,
        speed,
        ms: rolling.ms + ms,
        fastMs: rolling.fastMs + (speed > tooFast ? ms : 0),
        slowMs: rolling.slowMs + (speed < tooSlow && !paused ? ms : 0)
    };
}

function startSlicing(state: SushiBarState): SushiBarState {
    return { ...state, stage: 'slice', stageMs: 0, lesson: state.lesson && 'slice' };
}

// In the lesson, a bad roll gets another try.
function afterBadRoll(state: SushiBarState): SushiBarState {
    return state.lesson ? { ...state, stage: 'fill', stageMs: 0, rolling: NOT_ROLLED } : startSlicing(state);
}

function afterPlate(state: SushiBarState): SushiBarState {
    if (state.perfects >= SUSHI_BAR.perfectsToLevelUp) {
        const level = state.level + 1;
        const bookNews = RECIPES.some((recipe) => recipe.level === level);
        return { ...state, level, perfects: 0, bookNews, stage: 'levelUp', stageMs: 0, events: [{ kind: 'levelUp', level }] };
    }
    return nextOrder(state);
}

function nextOrder(state: SushiBarState): SushiBarState {
    if (state.shiftLeftMs <= 0) {
        return { ...state, stage: 'done', stageMs: 0 };
    }
    const taught = state.lesson !== null;
    const [order, seed] = newOrder(state.seed, state.day, state.level, state.order.recipe, taught);

    return {
        ...state,
        seed,
        order,
        stage: 'fill',
        stageMs: 0,
        fillings: [],
        rolling: NOT_ROLLED,
        cuts: [],
        bookOpen: false,
        lesson: taught ? 'newYorker' : null,
        result: null
    };
}
