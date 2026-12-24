// Checks the Doggone Pizza rules: running and jumping, toppings, hatches, belts, trays, old boards, dogs, crusts, the
// oven, New Yorkers, pay, and the two-minute shift with its levels.
import { describe, expect, it } from 'vitest';
import { DOGGONE_PIZZA, PIZZA_LEVELS } from '../src/data/doggonePizza.ts';
import {
    FLOOR_Y, NO_INPUT, countOf, isGoodShift, isSolid, missingToppings, newPizzaRun, newPizzaShift, orderPay, pizzaPlayerLevel, runShiftClock,
    savedDeliveries, settleOrder, stepRun, tapeMarksLeft, type Dog, type PizzaEventKind, type PizzaInput, type PizzaRun, type RunMode
} from '../src/logic/doggonePizza.ts';

const FRAME = 1 / 60;

// Steps the run for `seconds` and collects every event. A pressed button counts in the first step only.
function advance(run: PizzaRun, input: Partial<PizzaInput>, seconds: number): { run: PizzaRun; events: PizzaEventKind[] } {
    const events: PizzaEventKind[] = [];
    let next = run;
    let first = true;

    for (let t = 0; t < seconds - FRAME / 2; t += FRAME) {
        next = stepRun(next, { ...NO_INPUT, ...input, jumpPressed: first && !!input.jumpPressed, tossPressed: first && !!input.tossPressed }, FRAME);
        events.push(...next.events.map((event) => event.kind));
        first = false;
    }

    return { run: next, events };
}

function withoutDogs(run: PizzaRun): PizzaRun {
    return { ...run, dogs: [] };
}

function withAllToppings(run: PizzaRun): PizzaRun {
    return { ...run, have: Object.fromEntries(run.level.toppings.map((topping) => [topping, DOGGONE_PIZZA.toppingsNeeded])) };
}

function at(run: PizzaRun, x: number): PizzaRun {
    return { ...run, player: { ...run.player, x, homeX: x } };
}

function dogAt(run: PizzaRun, x: number, more: Partial<Dog> = {}): PizzaRun {
    const dog: Dog = {
        kind: 'dog', x, y: FLOOR_Y, homeY: FLOOR_Y, vy: 0, walkFrom: x, walkTo: x, landFrom: x - 200, landTo: x + 200, facing: -1, mood: 'walk', moodSec: 0,
        speed: 0, stepPx: 0, ...more
    };

    return { ...run, dogs: [dog] };
}

describe('the rooms', () => {
    it('puts each topping of the order in the room 4 times', () => {
        for (const [index, level] of PIZZA_LEVELS.entries()) {
            const run = newPizzaRun(index);

            for (const topping of level.toppings) {
                expect(run.items.filter((item) => item.kind === topping), `${level.name} ${topping}`).toHaveLength(4);
            }
        }
    });

    it('keeps every dog between two hatches, or on its platform', () => {
        for (const index of PIZZA_LEVELS.keys()) {
            const run = newPizzaRun(index);

            for (const dog of run.dogs) {
                const overHatch = run.level.gaps.some(([from, to]) => dog.walkFrom < to && dog.walkTo > from);
                const perch = run.platforms.find((platform) => platform.y === dog.homeY && dog.walkFrom >= platform.x && dog.walkTo <= platform.x + platform.width);
                expect(dog.homeY === FLOOR_Y ? !overHatch : perch !== undefined, `${run.level.name} dog at ${dog.x}`).toBe(true);
                expect(dog.walkFrom).toBeLessThanOrEqual(dog.x);
                expect(dog.walkTo).toBeGreaterThanOrEqual(dog.x);
            }
        }
    });

    it('keeps the hatches, the shelves and the toppings inside the room', () => {
        for (const level of PIZZA_LEVELS) {
            const xs = [...level.gaps.flat(), ...level.spots.map(([x]) => x), ...level.platforms.map(([, left, width]) => left + width)];

            expect(Math.max(...xs), level.name).toBeLessThan(level.length - 128);
            expect(Math.min(...xs), level.name).toBeGreaterThan(50);
        }
    });

    it('puts every topping within a jump of the floor or of something to stand on', () => {
        // A jump lifts the feet about 50 px, and the player reaches 34 px up from the feet.
        const reach = 80;

        for (const [index, level] of PIZZA_LEVELS.entries()) {
            const run = newPizzaRun(index);
            const overFloor = (x: number) => !level.gaps.some(([from, to]) => x > from && x < to);

            for (const item of run.items) {
                const fromFloor = overFloor(item.x) && FLOOR_Y - item.y < reach;
                const fromPlatform = level.platforms.some(([kind, left, width, height, a = 0, b = 0]) => {
                    const across = kind === 'tray' ? a : 0;
                    const up = kind === 'tray' ? b : 0;
                    const above = FLOOR_Y - height - item.y;
                    return item.x > left - 40 && item.x < left + width + across + 40 && above > -7 && above - up < reach;
                });
                expect(fromFloor || fromPlatform, `${level.name} ${item.kind} at ${item.x}`).toBe(true);
            }
        }
    });

    it('gets longer, with more dogs, level by level', () => {
        const [first, second, third] = PIZZA_LEVELS;

        expect([first.length, second.length, third.length]).toEqual([1960, 2300, 2700]);
        expect([first.dogs.length, second.dogs.length, third.dogs.length]).toEqual([7, 10, 14]);
    });
});

describe('stepRun', () => {
    it('does not change the run it is given', () => {
        const run = newPizzaRun(0);
        const copy = structuredClone(run);

        stepRun(run, { ...NO_INPUT, right: true, jumpPressed: true, jumpHeld: true, tossPressed: true }, FRAME);

        expect(run).toEqual(copy);
    });

    it('runs right, up to full speed', () => {
        const { run } = advance(withoutDogs(newPizzaRun(0)), { right: true }, 1);

        expect(run.player.vx).toBe(DOGGONE_PIZZA.runSpeed);
        expect(run.player.x).toBeGreaterThan(130);
        expect(run.player.facing).toBe(1);
    });

    it('stops the player in front of the oven', () => {
        const start = at(withoutDogs(newPizzaRun(0)), PIZZA_LEVELS[0].length - 110);

        expect(advance(start, { right: true }, 1).run.player.x).toBe(PIZZA_LEVELS[0].length - 100);
    });

    it('jumps higher while the button is held', () => {
        const top = (held: boolean): number => {
            let run = withoutDogs(newPizzaRun(0));
            let highest = FLOOR_Y;
            for (let i = 0; i < 90; i++) {
                run = stepRun(run, { ...NO_INPUT, jumpPressed: i === 0, jumpHeld: held }, FRAME);
                highest = Math.min(highest, run.player.y);
            }
            expect(run.player.onGround).toBe(true);
            return FLOOR_Y - highest;
        };

        expect(top(true)).toBeGreaterThan(44);
        expect(top(false)).toBeLessThan(top(true) / 2);
    });

    it('lands on a table and drops through it with down', () => {
        const [, left, width, height] = PIZZA_LEVELS[0].platforms[0];
        const above = at(withoutDogs(newPizzaRun(0)), left + width / 2);
        const onTable = advance({ ...above, player: { ...above.player, y: FLOOR_Y - height - 20, onGround: false } }, {}, 0.5).run;

        expect(onTable.player.y).toBe(FLOOR_Y - height);
        expect(onTable.player.onGround).toBe(true);
        expect(advance(onTable, { down: true }, 0.5).run.player.y).toBe(FLOOR_Y);
    });
});

describe('toppings', () => {
    it('picks up a topping the player walks into', () => {
        const start = withoutDogs(newPizzaRun(0));
        const first = start.items[0];
        const { run, events } = advance(at(start, first.x - 30), { right: true }, 0.4);

        expect(events).toContain('get');
        expect(countOf(run, 'tomato')).toBe(1);
        expect(run.eaten).toEqual(['tomato']);
        expect(run.items[0].taken).toBe(true);
    });

    it('counts a fourth one as an extra', () => {
        const start = withoutDogs(newPizzaRun(0));
        const full = { ...start, have: { ...start.have, tomato: 3 } };
        const { run } = advance(at(full, full.items[0].x), {}, 0.1);

        expect(countOf(run, 'tomato')).toBe(4);
        expect(run.extras).toBe(1);
    });

    it('lists what the order still needs', () => {
        const run = newPizzaRun(0);

        expect(missingToppings(run)).toEqual(['tomato', 'cheese', 'basil']);
        expect(missingToppings({ ...run, have: { tomato: 3, cheese: 2, basil: 3 } })).toEqual(['cheese']);
    });
});

describe('cellar hatches', () => {
    it('costs a slice to fall in, and puts the player back on the floor before it', () => {
        const [from] = PIZZA_LEVELS[0].gaps[0];
        const start = at(withoutDogs(newPizzaRun(0)), from - 30);
        const { run, events } = advance(start, { right: true }, 1);

        expect(events).toContain('fall');
        expect(run.slices).toBe(DOGGONE_PIZZA.slices - 1);
        expect(run.player.homeX).toBeLessThan(from - 15);
    });
});

describe('dogs', () => {
    it('bites off a slice, then leaves the player alone for a moment', () => {
        const start = dogAt(at(newPizzaRun(0), 300), 305);
        const { run, events } = advance(start, {}, 0.5);

        expect(events.filter((kind) => kind === 'bite')).toHaveLength(1);
        expect(run.slices).toBe(DOGGONE_PIZZA.slices - 1);
        expect(run.dogs[0].mood).toBe('chew');
        expect(run.player.safeSec).toBeGreaterThan(0);
    });

    it('ends the order when the last slice goes', () => {
        const start = { ...dogAt(at(newPizzaRun(0), 300), 305), slices: 1 };

        expect(advance(start, {}, 0.2).run.mode).toBe('lost');
    });

    it('sits down when the player lands on it, and the player bounces', () => {
        const start = dogAt(at(newPizzaRun(0), 300), 300);
        const falling = { ...start, player: { ...start.player, y: FLOOR_Y - 30, vy: 100, onGround: false } };
        const { run, events } = advance(falling, {}, 0.2);

        expect(events).toContain('boop');
        expect(run.slices).toBe(DOGGONE_PIZZA.slices);
        expect(run.dogs[0].mood).toBe('sit');
        expect(run.player.vy).toBeLessThan(0);
    });

    it('lets a shepherd bark, then charge at the player', () => {
        const start = dogAt(at(newPizzaRun(0), 300), 400, { kind: 'shep' });
        const barked = advance(start, {}, 0.2);

        expect(barked.events).toContain('bark');
        expect(barked.run.dogs[0].mood).toBe('spot');
        expect(advance(barked.run, {}, 0.5).run.dogs[0].mood).toBe('charge');
    });
});

describe('crusts', () => {
    it('keeps a dog busy until the crust is eaten', () => {
        const start = dogAt(at(newPizzaRun(0), 200), 300);
        const tossed = advance(start, { tossPressed: true }, 1.2);

        expect(tossed.events).toContain('toss');
        expect(tossed.run.crusts).toBe(DOGGONE_PIZZA.startCrusts - 1);
        expect(tossed.run.dogs[0].mood).toBe('eat');

        const eaten = advance(tossed.run, {}, 4).run;
        expect(eaten.bait).toEqual([]);
        expect(eaten.dogs[0].mood).not.toBe('eat');
    });

    it('does not bite while it eats', () => {
        const start = dogAt(at(newPizzaRun(0), 300), 305, { mood: 'eat' });
        const fed = { ...start, bait: [{ x: 305, y: FLOOR_Y - 2, vx: 0, vy: 0, landed: true, leftSec: 3 }] };

        expect(advance(fed, {}, 1).run.slices).toBe(DOGGONE_PIZZA.slices);
    });

    it('says so when there is no crust to toss', () => {
        const { run, events } = advance({ ...withoutDogs(newPizzaRun(0)), crusts: 0 }, { tossPressed: true }, 0.1);

        expect(events).toContain('empty');
        expect(run.bait).toEqual([]);
    });
});

describe('the oven', () => {
    const ovenX = PIZZA_LEVELS[0].length - 110;

    it('asks for the missing toppings', () => {
        const { run, events } = advance(at(withoutDogs(newPizzaRun(0)), ovenX), {}, 0.5);

        expect(events.filter((kind) => kind === 'need')).toHaveLength(1);
        expect(run.mode).toBe('play');
    });

    it('takes a pizza with every topping on it', () => {
        const { run, events } = advance(at(withAllToppings(withoutDogs(newPizzaRun(0))), ovenX), {}, 0.1);

        expect(events).toContain('won');
        expect(run.mode).toBe('won');
    });
});

describe('a New Yorker', () => {
    it('walks out a few seconds after the clock runs out', () => {
        const start = { ...withoutDogs(newPizzaRun(0, true)), leftSec: 0.5 };
        const waiting = advance(start, {}, 1 + DOGGONE_PIZZA.newYorkerGraceSec - 1);
        const gone = advance(waiting.run, {}, 1);

        expect(waiting.run.mode).toBe('play');
        expect(gone.run.mode).toBe('late');
        expect(gone.events).toContain('late');
    });

    it('says to hurry with 15 seconds left', () => {
        const start = { ...withoutDogs(newPizzaRun(0, true)), leftSec: 15.2 };

        expect(advance(start, {}, 0.5).events).toContain('hurry');
    });

    it('has a clock for each level, and no clock for anyone else', () => {
        expect([0, 1, 2].map((level) => newPizzaRun(level, true).leftSec)).toEqual([35, 45, 55]);
        expect(advance(withoutDogs(newPizzaRun(0)), {}, 2).run.leftSec).toBe(0);
    });

    it('loses a tape mark for each tenth of the time', () => {
        const run = newPizzaRun(0, true);

        expect(tapeMarksLeft(run)).toBe(10);
        expect(tapeMarksLeft({ ...run, leftSec: 17.5 })).toBe(5);
        expect(tapeMarksLeft({ ...run, leftSec: 17.4 })).toBe(5);
        expect(tapeMarksLeft({ ...run, leftSec: -2 })).toBe(0);
    });
});

describe('orderPay', () => {
    it('pays for the pizza by level, plus a tip for each slice left and each spare topping', () => {
        expect(orderPay({ ...newPizzaRun(0), slices: 4 })).toEqual({ base: 200, tip: 200, total: 400 });
        expect(orderPay({ ...newPizzaRun(1), slices: 3, extras: 2 })).toEqual({ base: 300, tip: 170, total: 470 });
        expect(orderPay({ ...newPizzaRun(2), slices: 1 })).toEqual({ base: 400, tip: 50, total: 450 });
    });

    it('doubles only the tip for a New Yorker', () => {
        expect([0, 1, 2].map((level) => orderPay({ ...newPizzaRun(level, true), slices: 4 }).total)).toEqual([600, 700, 800]);
    });
});

describe('things that move and break', () => {
    const second = PIZZA_LEVELS[1];
    const third = PIZZA_LEVELS[2];

    function standingOn(run: PizzaRun, index: number): PizzaRun {
        const platform = run.platforms[index];

        return { ...run, player: { ...run.player, x: platform.x + platform.width / 2, y: platform.y, onGround: true, ride: index } };
    }

    it('carries the player along a belt', () => {
        const index = second.platforms.findIndex(([kind, , , , speed = 0]) => kind === 'belt' && speed > 0);
        const start = standingOn(withoutDogs(newPizzaRun(1)), index);
        const after = advance(start, {}, 0.5).run;

        expect(after.player.x - start.player.x).toBeCloseTo(second.platforms[index][4]! * 0.5, 0);
        expect(after.player.ride).toBe(index);
    });

    it('moves a tray there and back, with the player on it', () => {
        const index = second.platforms.findIndex(([kind, , , , across = 0]) => kind === 'tray' && across > 0);
        const [, left, , , across = 0, , seconds = 1] = second.platforms[index];
        const start = standingOn(withoutDogs(newPizzaRun(1)), index);
        const half = advance(start, {}, seconds / 2).run;
        const whole = advance(half, {}, seconds / 2).run;

        expect(half.platforms[index].x).toBeCloseTo(left + across, 0);
        expect(half.player.x - start.player.x).toBeCloseTo(across, 0);
        expect(whole.platforms[index].x).toBeCloseTo(left, 0);
        expect(whole.player.ride).toBe(index);
    });

    it('breaks an old board soon after the player steps on it, and brings it back', () => {
        const index = third.platforms.findIndex(([kind]) => kind === 'crumb');
        const board = newPizzaRun(2).platforms[index];
        const above = withoutDogs(newPizzaRun(2));
        const start = { ...above, player: { ...above.player, x: board.x + board.width / 2, y: board.y - 4, onGround: false } };
        const landed = advance(start, {}, 0.3);
        const broken = advance(landed.run, {}, DOGGONE_PIZZA.crumbleSec);
        const back = advance(broken.run, {}, DOGGONE_PIZZA.crumbleBackSec);

        expect(landed.events).toContain('crack');
        expect(landed.run.player.ride).toBe(index);
        expect(isSolid(broken.run.platforms[index])).toBe(false);
        expect(broken.run.player.y).toBeGreaterThan(board.y);
        expect(isSolid(back.run.platforms[index])).toBe(true);
    });
});

describe('dogs by level', () => {
    it('walks faster at a higher level', () => {
        const walked = (level: number) => {
            const run = dogAt(at(newPizzaRun(level), 60), 800, { walkFrom: 0, walkTo: 2000 });
            return 800 - advance(run, {}, 1).run.dogs[0].x;
        };

        expect(walked(0)).toBeCloseTo(44, 0);
        expect(walked(1)).toBeCloseTo(55, 0);
        expect(walked(2)).toBeCloseTo(63.8, 0);
    });

    it('leaves a dog on a platform up there when a crust lands under it', () => {
        const run = newPizzaRun(1);
        const perched = run.dogs.find((dog) => dog.homeY < FLOOR_Y)!;
        const bait = { x: perched.x, y: FLOOR_Y - 2, vx: 0, vy: 0, landed: true, leftSec: 3 };
        const after = advance({ ...at(run, 60), dogs: [perched], bait: [bait] }, {}, 1).run;

        expect(after.dogs[0].mood).toBe('walk');
        expect(after.dogs[0].y).toBe(perched.homeY);
    });
});

describe('a shift', () => {
    const ended = (level: number, mode: RunMode, newYorker = false): PizzaRun => ({ ...newPizzaRun(level, newYorker), mode });

    it('starts with two minutes, at the saved level', () => {
        expect(newPizzaShift(2, 1)).toMatchObject({ leftSec: 120, level: 2, progress: 1, payCents: 0, delivered: 0, lost: 0, note: null });
        expect([pizzaPlayerLevel(0), pizzaPlayerLevel(9), pizzaPlayerLevel(Number.NaN)]).toEqual([1, 3, 1]);
        expect([savedDeliveries(-1), savedDeliveries(7), savedDeliveries(2.6)]).toEqual([0, 2, 2]);
    });

    it('pays for a delivered pizza only', () => {
        const delivered = settleOrder(newPizzaShift(), ended(0, 'won'));
        const eaten = settleOrder(delivered, ended(0, 'lost'));
        const left = settleOrder(eaten, ended(0, 'late', true));

        expect(delivered).toMatchObject({ payCents: 400, delivered: 1, lost: 0, progress: 1, note: { kind: 'delivered', payCents: 400 } });
        expect(eaten).toMatchObject({ payCents: 400, delivered: 1, lost: 1, note: { kind: 'eaten' } });
        expect(left).toMatchObject({ payCents: 400, lost: 2, note: { kind: 'left' } });
    });

    it('moves up a level on the third delivery, and stops at level 3', () => {
        const up = settleOrder(newPizzaShift(1, 2), ended(0, 'won'));
        const top = settleOrder(newPizzaShift(3, 0), ended(2, 'won'));

        expect(up).toMatchObject({ level: 2, progress: 0, note: { kind: 'levelUp' } });
        expect(top).toMatchObject({ level: 3, progress: 0, note: { kind: 'delivered' } });
    });

    it('runs the clock only while the player can move', () => {
        const shift = newPizzaShift();

        expect(runShiftClock(shift, newPizzaRun(0), 1).shift.leftSec).toBe(119);
        expect(runShiftClock(shift, ended(0, 'won'), 1).shift.leftSec).toBe(120);
    });

    it('ends the order in hand with no pay at 0:00', () => {
        const last = { ...newPizzaShift(), leftSec: 0.01, payCents: 400, delivered: 1 };
        const { shift, run } = runShiftClock(last, withAllToppings(newPizzaRun(0)), 1 / 60);

        expect(shift.leftSec).toBe(0);
        expect(run.mode).toBe('over');
        expect(settleOrder(shift, run)).toEqual(shift);
    });

    it('is a good shift with two pizzas delivered', () => {
        expect(isGoodShift({ ...newPizzaShift(), delivered: 1 })).toBe(false);
        expect(isGoodShift({ ...newPizzaShift(), delivered: 2 })).toBe(true);
    });
});
