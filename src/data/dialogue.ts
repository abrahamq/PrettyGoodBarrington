// Every NPC and sign line in the game, keyed by id.
// Business names never appear here: write {stopId} (for example {soco}) and fillNames() swaps in
// the name from src/data/stops.ts, so renaming a business there renames it everywhere.
// Each string in a list starts a new page of the dialogue box.
import type { SideGameId } from './sideGames.ts';
import { STOPS, type StopId } from './stops.ts';

export interface Line {
    speaker: string;
    text: string[];
}

export interface PlayableScript {
    kind: 'playable';
    speaker: string;
    intro: string[];
    again: string[];
    accept: string;
    decline: string;
    win: string[];
    lose: string[];
}

export interface StubScript {
    kind: 'stub';
    speaker: string;
    text: string[];
}

export type StopScript = PlayableScript | StubScript;

export const STOP_SCRIPTS: Record<StopId, StopScript> = {
    soco: {
        kind: 'playable',
        speaker: 'SCOOPER',
        intro: ["Hey, new face on Railroad Street! Stack each customer's cone in the order they ask, without a spill. Bigger orders pay more, and New Yorkers won't wait long!"],
        again: ['Back for seconds? Want to stack again?'],
        accept: "LET'S SCOOP",
        decline: 'MAYBE LATER',
        win: ['What a shift! The customers loved their cones.'],
        lose: ['Oof, sticky situation. Come back and try again!']
    },
    gbeats: {
        kind: 'playable',
        speaker: 'GRILL COOK',
        intro: [
            'You wanna help with the breakfast rush?',
            'Good luck, you are going to have to keep up with the other line cooks, Juan and Leo.',
            'Also, remember: no substitutions and the customer is never right.'
        ],
        again: ['Want another shift?'],
        accept: 'FIRE IT UP',
        decline: 'NOT NOW',
        win: ['Thanks for the help. Leo approves.'],
        lose: ['Well.. we still need hands if we get slammed again.']
    },
    mahaiwe: {
        kind: 'playable',
        speaker: 'USHER',
        intro: ['The show starts in five and our drummer is stuck in traffic! Keep the beat and win over the crowd.'],
        again: ['Up for an encore?'],
        accept: 'BREAK A LEG',
        decline: 'NOT TONIGHT',
        win: ['Standing ovation! What a show.'],
        lose: ['The crowd wanted more. Come back for an encore!']
    },
    baba: { kind: 'stub', speaker: 'PIZZA MAKER', text: ['Our dough toss contest is still rising. Come back soon!'] },
    triplex: { kind: 'stub', speaker: 'PROJECTIONIST', text: ["Popcorn Panic isn't showing yet. Check back soon!"] },
    coop: { kind: 'stub', speaker: 'GROCER', text: ["We're still stocking this aisle. Come back soon!"] },
    // After a full shift the candy maker says `win`, with {pay} filled in; quitting gets no line.
    cocos: {
        kind: 'playable',
        speaker: 'CANDY MAKER',
        intro: ["Welcome to {cocos}! Each customer shows their order once, then it's gone. Fill their bag from memory."],
        again: ['Ready for another shift behind the counter?'],
        accept: 'START SHIFT',
        decline: 'NOT NOW',
        win: ['Nice shift! The customers paid {pay}.'],
        lose: ['Come back for another shift any time.']
    },
    riverwalk: { kind: 'stub', speaker: 'RANGER', text: ['The trail crew is still building this stop. Come back soon!'] },
    // After a full shift the noodle cook says `win`, with {pay} filled in; quitting gets no line.
    steam: {
        kind: 'playable',
        speaker: 'NOODLE COOK',
        intro: ['Welcome to {steam}! Pull the dough until it is silky, pour the broth, then drop in what the ticket asks for.'],
        again: ['Ready for another shift at the noodle bar?'],
        accept: 'START SHIFT',
        decline: 'NOT NOW',
        win: ['Nice shift! The customers paid {pay}.'],
        lose: ['Come back for another shift any time.']
    }
};

// A side game's lines. After a round, one ending is said: `lost` when the time ran out, `great` for a finished
// round that scored at least the game's `greatScore` (src/data/sideGames.ts), and `finished` for any other.
// {score} is replaced with the round's score.
export interface SideGameScript {
    speaker: string;
    intro: string[];
    again: string[];
    accept: string;
    decline: string;
    endings: Record<'lost' | 'finished' | 'great', string>;
}

export const SIDE_GAME_SCRIPTS: Record<SideGameId, SideGameScript> = {
    hedgeTrim: {
        speaker: 'JACK',
        intro: ['Help me trim these bushes?'],
        again: ['Help me trim these bushes?'],
        accept: "LET'S TRIM",
        decline: 'NOT NOW',
        endings: {
            lost: 'Could be better... you only scored {score}.',
            finished: 'Those look okay, you got {score} points.',
            great: 'Not bad, you scored {score}.'
        }
    }
};

// {rent}, {left} and {weeks} are filled in by the Overworld.
export const RENT_SCRIPT = {
    speaker: 'LANDLORD',
    welcome: [
        'Welcome to Main Street! Your room costs {rent} a week. I take it from your money every Sunday at midnight.',
        'Work shifts at the shops to earn it. No rent, no room!'
    ],
    paid: ['Rent day! I took {rent}. You have {left} left. See you next Sunday.'],
    evicted: [
        'Rent is {rent} and you have {left}. No rent, no room. You are EVICTED! Weeks paid: {weeks}.',
        'You start over with $0. Your best scores stay.'
    ]
};

export const LINES: Record<string, Line> = {
    local: { speaker: 'LOCAL', text: ['I walk up Railroad Street every day. The ice cream is worth the trip.'] },
    dog: { speaker: 'DOG', text: ['Woof! It looks like it wants you to go earn some money.'] },
    'sign-railroad': { speaker: 'SIGN', text: ['RAILROAD ST. Shops, a cinema, and ice cream to the north.'] },
    'sign-river': { speaker: 'SIGN', text: ['{riverwalk}. Please stay on the path.'] },
    'sign-bridge': { speaker: 'SIGN', text: ['BRIDGE ST. The {coop} is down by the river.'] },
    'gb-hedge': { speaker: 'HEDGE', text: ['The town hedge, shaped like a G and a B. Jack keeps it trimmed.'] }
};

export function fillNames(text: string): string {
    return text.replace(/\{(\w+)\}/g, (token, id: string) => STOPS.find((stop) => stop.id === id)?.name ?? token);
}
