// Doggone Pizza rules (Baba Louie's). No Phaser here: stepRun takes a run, the buttons that are down, and a slice of
// time, and returns the run after it. The scene draws the run and plays its events.
// The player carries a pizza through a room, picks up 3 of each topping on the order, and takes it to the oven at the
// far end. A dog's bite, or a fall into a cellar hatch, costs a slice. Landing on a dog calms it, and a tossed crust
// keeps the dogs near it busy.
import { DOGGONE_PIZZA, PIZZA_LEVELS, type DogKind, type PizzaLevel, type ToppingId } from '../data/doggonePizza.ts';

export const FLOOR_Y = 156;

const RULES = DOGGONE_PIZZA;
// The player stops short of the oven, and the order is handed over inside this distance from the room's end.
const OVEN_STOP = 100;
const OVEN_REACH = 128;
const FALL_SPEED = 420;
const HINT_SEC = 1.5;

export interface PizzaInput {
    left: boolean;
    right: boolean;
    // Drops down from a shelf.
    down: boolean;
    jumpHeld: boolean;
    // True only in the step where the button went down.
    jumpPressed: boolean;
    tossPressed: boolean;
}

export const NO_INPUT: PizzaInput = { left: false, right: false, down: false, jumpHeld: false, jumpPressed: false, tossPressed: false };

export type RunMode = 'play' | 'won' | 'lost' | 'late';
export type DogMood = 'walk' | 'sit' | 'chew' | 'eat' | 'spot' | 'charge' | 'pant';
export type PizzaEventKind = 'jump' | 'get' | 'toss' | 'empty' | 'need' | 'won' | 'hurry' | 'tick' | 'late' | 'bark' | 'boop' | 'bite' | 'fall';

export interface PizzaEvent {
    kind: PizzaEventKind;
    x: number;
    y: number;
    // For 'get': what was picked up.
    item?: ToppingId | 'crust';
}

export interface Player {
    x: number;
    // The feet.
    y: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    onGround: boolean;
    coyoteSec: number;
    jumpBufferSec: number;
    safeSec: number;
    // Distance walked, for the walk cycle.
    stepPx: number;
    // The last safe spot on the floor, where the player comes back after a fall.
    homeX: number;
    dropSec: number;
    // A bounce off a dog is not cut short when the jump button is up.
    bouncing: boolean;
}

export interface Item {
    x: number;
    y: number;
    kind: ToppingId | 'crust';
    taken: boolean;
}

export interface Bait {
    x: number;
    y: number;
    vx: number;
    vy: number;
    landed: boolean;
    // Seconds of chewing left in it.
    leftSec: number;
}

export interface Dog {
    kind: DogKind;
    x: number;
    y: number;
    vy: number;
    // Where it walks back and forth, and the whole stretch of floor it can reach when it charges or smells a crust.
    walkFrom: number;
    walkTo: number;
    landFrom: number;
    landTo: number;
    facing: 1 | -1;
    mood: DogMood;
    moodSec: number;
    speed: number;
    stepPx: number;
}

export interface PizzaRun {
    levelIndex: number;
    level: PizzaLevel;
    newYorker: boolean;
    // A New Yorker's clock. It goes below 0 during the grace.
    leftSec: number;
    elapsedSec: number;
    mode: RunMode;
    modeSec: number;
    have: Partial<Record<ToppingId, number>>;
    // Toppings picked up past the 3 the order needs.
    extras: number;
    slices: number;
    crusts: number;
    // Every topping picked up, in order, for the picture of the pizza.
    eaten: ToppingId[];
    hintSec: number;
    player: Player;
    items: Item[];
    bait: Bait[];
    dogs: Dog[];
    // What happened in the last step.
    events: PizzaEvent[];
}

export interface OrderPay {
    base: number;
    slices: number;
    extras: number;
    tip: number;
    total: number;
}

export function newPizzaRun(levelIndex: number, newYorker = false): PizzaRun {
    const level = PIZZA_LEVELS[levelIndex];
    const edges = [0, ...level.gaps.flat(), level.length];
    // The stretch of floor between two hatches that holds x, a little in from its edges.
    const land = (x: number): [number, number] => {
        for (let i = 0; i < edges.length; i += 2) {
            if (x >= edges[i] && x <= edges[i + 1]) {
                return [edges[i] + 9, edges[i + 1] - 9];
            }
        }
        return [x, x];
    };
    const toppings: Item[] = level.spots.map(([x, height], i) =>
        ({ x, y: FLOOR_Y - height, kind: level.toppings[i % level.toppings.length], taken: false }));
    const crusts: Item[] = level.crusts.map(([x, height]) => ({ x, y: FLOOR_Y - height, kind: 'crust', taken: false }));

    return {
        levelIndex,
        level,
        newYorker,
        leftSec: newYorker ? RULES.newYorkerSec[levelIndex] : 0,
        elapsedSec: 0,
        mode: 'play',
        modeSec: 0,
        have: Object.fromEntries(level.toppings.map((topping) => [topping, 0])),
        extras: 0,
        slices: RULES.slices,
        crusts: RULES.startCrusts,
        eaten: [],
        hintSec: 0,
        player: {
            x: 50, y: FLOOR_Y, vx: 0, vy: 0, facing: 1, onGround: true, coyoteSec: 0, jumpBufferSec: 0, safeSec: 0, stepPx: 0, homeX: 50,
            dropSec: 0, bouncing: false
        },
        items: [...toppings, ...crusts],
        bait: [],
        dogs: level.dogs.map(([kind, x], i) => {
            const [from, to] = land(x);
            return {
                kind, x, y: FLOOR_Y, vy: 0, walkFrom: Math.max(from, x - 80), walkTo: Math.min(to, x + 80), landFrom: from,
                landTo: Math.min(to, level.length - 130), facing: i % 2 ? 1 : -1, mood: 'walk', moodSec: 0, speed: 0, stepPx: i
            };
        }),
        events: []
    };
}

export function countOf(run: PizzaRun, topping: ToppingId): number {
    return run.have[topping] ?? 0;
}

export function missingToppings(run: PizzaRun): ToppingId[] {
    return run.level.toppings.filter((topping) => countOf(run, topping) < RULES.toppingsNeeded);
}

// A later order pays more. A New Yorker pays twice for everything.
export function orderPay(run: PizzaRun): OrderPay {
    const base = RULES.orderPayCents * (run.levelIndex + 1);
    const slices = RULES.slicePayCents * run.slices;
    const extras = RULES.extraPayCents * run.extras;
    const sum = base + slices + extras;
    const tip = run.newYorker ? sum * (RULES.newYorkerPayTimes - 1) : 0;

    return { base, slices, extras, tip, total: sum + tip };
}

// How many black marks are left on a New Yorker's tape: one goes for each tenth of the time.
export function tapeMarksLeft(run: PizzaRun): number {
    const marks = Math.ceil((RULES.tapeMarks * run.leftSec) / RULES.newYorkerSec[run.levelIndex]);

    return Math.max(0, Math.min(RULES.tapeMarks, marks));
}

export function stepRun(before: PizzaRun, input: PizzaInput, dtSec: number): PizzaRun {
    const run: PizzaRun = {
        ...before,
        have: { ...before.have },
        eaten: [...before.eaten],
        player: { ...before.player },
        items: before.items.map((item) => ({ ...item })),
        bait: before.bait.map((bait) => ({ ...bait })),
        dogs: before.dogs.map((dog) => ({ ...dog })),
        events: []
    };

    run.elapsedSec += dtSec;
    run.modeSec += dtSec;
    if (run.mode === 'play') {
        movePlayer(run, input, dtSec);
        pickUpItems(run);
        if (input.tossPressed) {
            tossCrust(run);
        }
        reachOven(run, dtSec);
        runClock(run, dtSec);
    }
    moveBait(run, dtSec);
    for (const dog of run.dogs) {
        moveDog(run, dog, dtSec);
    }
    run.bait = run.bait.filter((bait) => bait.leftSec > 0);

    return run;
}

function inGap(level: PizzaLevel, x: number): boolean {
    return level.gaps.some(([from, to]) => x > from && x < to);
}

function say(run: PizzaRun, kind: PizzaEventKind, x: number, y: number, item?: PizzaEvent['item']): void {
    run.events.push({ kind, x, y, item });
}

function setMode(run: PizzaRun, mode: RunMode): void {
    run.mode = mode;
    run.modeSec = 0;
}

function loseSlice(run: PizzaRun, why: 'bite' | 'fall'): void {
    run.slices--;
    run.player.safeSec = RULES.safeSec;
    say(run, why, run.player.x, run.player.y - 20);
    if (run.slices <= 0) {
        setMode(run, 'lost');
    }
}

function movePlayer(run: PizzaRun, input: PizzaInput, dtSec: number): void {
    const player = run.player;
    const level = run.level;
    const want = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const change = RULES.acceleration * (player.onGround ? 1 : 0.75) * dtSec;

    player.vx += Math.max(-change, Math.min(change, want * RULES.runSpeed - player.vx));
    if (want !== 0) {
        player.facing = want > 0 ? 1 : -1;
    }
    player.x = Math.max(10, Math.min(level.length - OVEN_STOP, player.x + player.vx * dtSec));
    player.stepPx += Math.abs(player.vx) * dtSec;

    player.jumpBufferSec = input.jumpPressed ? RULES.jumpBufferSec : player.jumpBufferSec - dtSec;
    player.coyoteSec = player.onGround ? RULES.coyoteSec : player.coyoteSec - dtSec;
    player.dropSec -= dtSec;
    player.safeSec -= dtSec;

    if (player.onGround && input.down && player.y < FLOOR_Y) {
        player.dropSec = 0.2;
        player.onGround = false;
    }
    if (player.jumpBufferSec > 0 && player.coyoteSec > 0) {
        player.vy = -RULES.jumpSpeed;
        player.jumpBufferSec = 0;
        player.coyoteSec = 0;
        player.onGround = false;
        player.bouncing = false;
        say(run, 'jump', player.x, player.y);
    }
    // Letting go of the button early makes a short hop.
    if (!input.jumpHeld && player.vy < -120 && !player.bouncing) {
        player.vy = -120;
    }

    const wasY = player.y;
    player.vy = Math.min(player.vy + RULES.gravity * dtSec, FALL_SPEED);
    player.y += player.vy * dtSec;
    player.onGround = false;
    if (player.vy >= 0) {
        if (wasY <= FLOOR_Y + 0.01 && player.y >= FLOOR_Y && !inGap(level, player.x)) {
            landAt(player, FLOOR_Y);
        } else if (player.dropSec <= 0) {
            for (const [, left, width, height] of level.platforms) {
                const top = FLOOR_Y - height;
                if (player.x > left - 5 && player.x < left + width + 5 && wasY <= top + 0.01 && player.y >= top) {
                    landAt(player, top);
                    break;
                }
            }
        }
    }

    if (player.onGround && player.y === FLOOR_Y && !inGap(level, player.x - 16) && !inGap(level, player.x + 16)) {
        player.homeX = player.x;
    }
    if (player.y > FLOOR_Y + 100) {
        loseSlice(run, 'fall');
        player.x = player.homeX;
        player.y = FLOOR_Y - 60;
        player.vx = 0;
        player.vy = 0;
    }
}

function landAt(player: Player, y: number): void {
    player.y = y;
    player.onGround = true;
    player.vy = 0;
}

function pickUpItems(run: PizzaRun): void {
    const player = run.player;

    for (const item of run.items) {
        if (item.taken || Math.abs(item.x - player.x) >= 14 || item.y <= player.y - 34 || item.y >= player.y + 7) {
            continue;
        }

        item.taken = true;
        if (item.kind === 'crust') {
            run.crusts++;
        } else {
            if (countOf(run, item.kind) >= RULES.toppingsNeeded) {
                run.extras++;
            }
            run.have[item.kind] = countOf(run, item.kind) + 1;
            run.eaten.push(item.kind);
        }
        say(run, 'get', item.x, item.y, item.kind);
    }
}

function tossCrust(run: PizzaRun): void {
    const player = run.player;

    if (run.crusts <= 0) {
        say(run, 'empty', player.x, player.y);
        return;
    }
    run.crusts--;
    run.bait.push({
        x: player.x + player.facing * 8, y: player.y - 16, vx: player.facing * 130 + player.vx * 0.4, vy: -130, landed: false, leftSec: 3
    });
    say(run, 'toss', player.x, player.y);
}

function reachOven(run: PizzaRun, dtSec: number): void {
    const player = run.player;

    if (player.x > run.level.length - OVEN_REACH && player.onGround) {
        if (missingToppings(run).length === 0) {
            setMode(run, 'won');
            player.vx = 0;
            say(run, 'won', player.x, player.y);
        } else {
            if (run.hintSec <= 0) {
                say(run, 'need', player.x, player.y);
            }
            run.hintSec = HINT_SEC;
        }
    }
    run.hintSec -= dtSec;
}

// A New Yorker waits a few seconds past the end of the clock, then walks out.
function runClock(run: PizzaRun, dtSec: number): void {
    if (!run.newYorker || run.mode !== 'play') {
        return;
    }
    const player = run.player;
    const was = run.leftSec;

    run.leftSec -= dtSec;
    if (was > RULES.hurrySec && run.leftSec <= RULES.hurrySec) {
        say(run, 'hurry', player.x, player.y);
    }
    if (run.leftSec < 10 && Math.ceil(was) !== Math.ceil(run.leftSec)) {
        say(run, 'tick', player.x, player.y);
    }
    if (run.leftSec <= -RULES.newYorkerGraceSec) {
        setMode(run, 'late');
        say(run, 'late', player.x, player.y);
    }
}

function moveBait(run: PizzaRun, dtSec: number): void {
    for (const bait of run.bait) {
        if (bait.landed) {
            continue;
        }
        bait.vy += RULES.gravity * 0.6 * dtSec;
        bait.x += bait.vx * dtSec;
        bait.y += bait.vy * dtSec;
        if (bait.y >= FLOOR_Y - 2 && !inGap(run.level, bait.x)) {
            bait.y = FLOOR_Y - 2;
            bait.landed = true;
        }
        if (bait.y > FLOOR_Y + 60) {
            bait.leftSec = 0;
        }
    }
}

function moveDog(run: PizzaRun, dog: Dog, dtSec: number): void {
    const player = run.player;
    const playing = run.mode === 'play';
    const toPlayer = player.x - dog.x;
    const meal = run.bait.find((bait) =>
        bait.landed && bait.leftSec > 0 && Math.abs(bait.x - dog.x) < 100 && bait.x > dog.landFrom - 6 && bait.x < dog.landTo + 6);
    let speed = 0;

    dog.moodSec -= dtSec;
    if (dog.mood === 'sit' || dog.mood === 'chew') {
        if (dog.moodSec <= 0) {
            dog.mood = 'walk';
        }
    } else if (meal) {
        dog.mood = 'eat';
        if (Math.abs(meal.x - dog.x) > 9) {
            dog.facing = meal.x > dog.x ? 1 : -1;
            speed = 95;
        } else {
            meal.leftSec -= dtSec;
            if (meal.leftSec <= 0) {
                dog.mood = 'sit';
                dog.moodSec = 0.8;
            }
        }
    } else {
        if (dog.mood === 'eat') {
            dog.mood = 'walk';
        }
        if (dog.kind === 'shep') {
            speed = moveShepherd(run, dog, playing, toPlayer);
        } else if (dog.kind === 'pup') {
            // A puppy hops, and turns to the player when they are close.
            speed = dog.y < FLOOR_Y ? 62 : 30;
            if (dog.y >= FLOOR_Y && dog.moodSec <= 0) {
                dog.vy = -215;
                dog.moodSec = 1.35;
                if (Math.abs(toPlayer) < 90 && playing) {
                    dog.facing = toPlayer < 0 ? -1 : 1;
                }
            }
        } else {
            speed = 44;
        }
    }

    if (dog.y < FLOOR_Y || dog.vy < 0) {
        dog.vy += 700 * dtSec;
        dog.y = Math.min(FLOOR_Y, dog.y + dog.vy * dtSec);
        if (dog.y >= FLOOR_Y) {
            dog.vy = 0;
        }
    }
    dog.x += dog.facing * speed * dtSec;
    dog.speed = speed;
    dog.stepPx += speed * dtSec;

    const roams = dog.mood === 'charge' || dog.mood === 'eat';
    const from = roams ? dog.landFrom : dog.walkFrom;
    const to = roams ? dog.landTo : dog.walkTo;
    if (dog.x < from) {
        dog.x = from;
        dog.facing = 1;
    }
    if (dog.x > to) {
        dog.x = to;
        dog.facing = -1;
    }

    const calm = dog.mood === 'sit' || dog.mood === 'chew' || dog.mood === 'eat';
    const touching = Math.abs(player.x - dog.x) < 12 && player.y > dog.y - 13 && player.y - 20 < dog.y;
    if (!playing || calm || !touching) {
        return;
    }
    if (player.vy > 40 && player.y < dog.y - 3) {
        player.vy = -RULES.boopSpeed;
        player.bouncing = true;
        player.onGround = false;
        dog.mood = 'sit';
        dog.moodSec = 1.8;
        say(run, 'boop', dog.x, dog.y - 14);
    } else if (player.safeSec <= 0) {
        dog.mood = 'chew';
        dog.moodSec = 2;
        player.vx = (dog.x < player.x ? 1 : -1) * 150;
        player.vy = -150;
        player.bouncing = true;
        loseSlice(run, 'bite');
    }
}

// A shepherd spots the player, barks, charges along its stretch of floor, then stops to pant. Returns its speed.
function moveShepherd(run: PizzaRun, dog: Dog, playing: boolean, toPlayer: number): number {
    const player = run.player;

    switch (dog.mood) {
        case 'spot':
            if (dog.moodSec <= 0) {
                dog.mood = 'charge';
                dog.moodSec = 1.2;
            }
            return 0;
        case 'charge':
            if (dog.moodSec <= 0 || (dog.x <= dog.landFrom && dog.facing < 0) || (dog.x >= dog.landTo && dog.facing > 0)) {
                dog.mood = 'pant';
                dog.moodSec = 1.1;
            }
            return 126;
        case 'pant':
            if (dog.moodSec <= 0) {
                dog.mood = 'walk';
                dog.moodSec = 0.4;
                dog.walkFrom = Math.max(dog.landFrom, dog.x - 60);
                dog.walkTo = Math.min(dog.landTo, dog.x + 60);
            }
            return 0;
        default: {
            const sees = playing && Math.abs(toPlayer) < 120 && Math.abs(player.y - dog.y) < 46 && player.x > dog.landFrom && player.x < dog.landTo;
            if (dog.moodSec <= 0 && sees) {
                dog.mood = 'spot';
                dog.moodSec = 0.45;
                dog.facing = toPlayer < 0 ? -1 : 1;
                say(run, 'bark', dog.x, dog.y - 16);
                return 0;
            }
            return 34;
        }
    }
}
