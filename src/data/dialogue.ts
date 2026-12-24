// Every NPC and sign line in the game, keyed by id.
// Business names never appear here: write {stopId} (for example {soco}) and fillNames() swaps in
// the name from src/data/stops.ts, so renaming a business there renames it everywhere.
// Each string in a list starts a new page of the dialogue box.
import type { SideGameId } from './sideGames.ts';
import { STOPS, type StopId } from './stops.ts';
import type { JobId } from './unlocks.ts';

// A street line. When `text` holds more than one line, each talk shows just one of them, and talking again moves on to
// the next, back to the first after the last (see lineForTalk).
export interface Line {
    speaker: string;
    text: string[];
}

// The line to show the `talks`-th time (counting from 0) the player talks to someone with these lines.
export function lineForTalk(text: string[], talks: number): string {
    return text[((talks % text.length) + text.length) % text.length];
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
        speaker: 'DINER DAD',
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
        win: ["Standing ovation! What a show. Here's your {pay}."],
        lose: ['The crowd wanted more. Come back tomorrow for an encore!']
    },
    // After a full shift the pizza maker says `win`, with {pay} filled in; quitting gets no line.
    baba: {
        kind: 'playable',
        speaker: 'PIZZA MAKER',
        intro: [
            'Orders come in for two minutes. Grab three of each topping on the ticket, then run the pie to the oven.',
            'Mind the dogs. Every bite costs a slice. Jump on one to boop it, or toss a crust and it forgets you.'
        ],
        again: ['The orders are stacking up. The dogs are hungry too.'],
        accept: 'START SHIFT',
        decline: 'NOT NOW',
        win: ['Nice shift! The pizzas paid {pay}.'],
        lose: ['Come back for another shift any time.']
    },
    // After a full shift the sushi chef says `win`, with {pay} filled in; quitting gets no line.
    bizen: {
        kind: 'playable',
        speaker: 'SUSHI CHEF',
        intro: ['Welcome to {bizen}. Learn the recipes, roll slowly, and cut evenly. The book is there if you forget. You will forget.'],
        again: ['The rice is ready. Are you?'],
        accept: "LET'S ROLL",
        decline: 'NOT NOW',
        win: ['Clean cuts. The customers paid {pay}.'],
        lose: ['Come back for another shift any time.']
    },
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

// On the first Friday, each shop owner says this page first, then their usual lines, whether or not they are hiring.
export const FIRST_FRIDAY_LINES: Partial<Record<StopId, string>> = {
    soco: 'More New Yorkers means more scoops means more money.',
    cocos: 'Did you see all the New York license plates on Main Street? Get ready to really use your brain and be speedy with those bag fills.',
    steam: 'The New Yorkers have arrived. Three of them already told me about a better noodle place in the city.',
    gbeats: '*grumble*...New Yorkers... *grumble* .... think they own the place ... always changing the goddamn menu ... get ready.',
    mahaiwe: 'We have a full house of New Yorkers tonight! One of them said we are almost as good as Broadway. Almost!',
    baba: 'Six New Yorkers came in today. All six folded their slice and told me it was the water.',
    bizen: 'Those New Yorkers, they love their sushi.',
    coop: 'The New Yorkers are up for the weekend. We are already out of oat milk.'
};

// What the shopkeepers of the shops that start locked say (src/logic/unlocks.ts). `locked` is for a player with no
// job yet; `lockedAfter` replaces it once the player has worked a shift at that shop. `hired` is said once, when the
// shop opens, and the shop's `intro` follows it.
export interface JobLines {
    locked: string;
    lockedAfter: Partial<Record<JobId, string>>;
    hired: string;
}

export const JOB_LINES: Record<Exclude<JobId, 'soco'>, JobLines> = {
    cocos: {
        locked: "Sorry, you don't have enough experience in the sweets business for us to hire you.",
        lockedAfter: {},
        hired: 'Ah I see, you are now an experienced confectioner. You would be perfect working the candy counter.'
    },
    steam: {
        locked: "You've never worked a job before! Absolutely not. Come back when you have some work hours under your belt.",
        lockedAfter: { soco: "Hm, you still don't seem work hardened enough. Get some more experience and come back later." },
        hired: 'I can see you really care about service industry work. We would love to have you.'
    },
    baba: {
        locked: "Carry a pie past these dogs? You've never even had a job.",
        lockedAfter: {
            soco: 'Ice cream never had to get past a dog. Come back with more experience.',
            cocos: "Candy is a start. Get some time in a kitchen, then we'll talk.",
            steam: "Noodles, huh? You're getting warmer. One good shift over there and we'll talk."
        },
        hired: 'You held your own at {steam}? Then you can carry a pie. You start now.'
    },
    gbeats: {
        locked: "Ha. You've never worked in a kitchen before.",
        lockedAfter: {
            soco: "Scooping ice cream isn't a real job.",
            cocos: "Putting candy into a bag is even less of a real job than scooping ice cream. Come back when you've been in a real kitchen.",
            steam: "Noodles are a pot of hot water. Go run pies at {baba} first.",
            baba: "So you've carried a pizza. Carry a few more, then come back."
        },
        hired: "You've worked in a kitchen before? You're hired!"
    },
    bizen: {
        locked: 'No. The knives are sharp and you have never had a job.',
        lockedAfter: {
            soco: 'Ice cream. You cut nothing. You scoop.',
            cocos: 'Candy goes in a bag. That is not a skill. That is a bag.',
            steam: 'Noodles. Closer. But they gave you a ladle. I would have to give you a knife.',
            baba: 'Pizza. You ran from dogs. A knife does not run.',
            gbeats: '{gbeats}? Hm. You are fast. Now come back when you are fast and good.'
        },
        hired: 'You survived {gbeats}. Fine. Wash your hands.'
    }
};

// What a shopkeeper says after a finished shift until the next shop has hired the player (src/logic/unlocks.ts): `good`
// sends the player there, and `bad` is for a shift that was not good enough to open it. After that, and at the last
// shop, the lines are `win` and `lose` in STOP_SCRIPTS. {pay} is what the shift paid (not at SoCo or GB Eats).
export interface NextShopLines {
    good: string[];
    bad: string[];
}

export const NEXT_SHOP_LINES: Record<Exclude<JobId, 'bizen'>, NextShopLines> = {
    soco: {
        good: ['What a shift! The customers loved their cones.', 'I heard the candy place is hiring across the street. Tell them I sent you.'],
        bad: ['Oof, sticky situation. Come back and try again!']
    },
    cocos: {
        good: ['Nice shift! The customers paid {pay}.', "You've got quite a memory. I bet you would do well serving up some ramen."],
        bad: ['That was ... not great. You should keep practicing your bagging.']
    },
    steam: {
        good: ["That's some tasty ramen. You might be ready to toss some pizza."],
        bad: ["Good try kid. You've definitely got some learning to do."]
    },
    baba: {
        good: [
            'Nice shift! The customers paid {pay}.',
            "You're speedy, but I heard the line cooks at {gbeats} are insane... you should see if you can keep up."
        ],
        bad: ["Well, you're still new. I am sure you will pick it up eventually. Avoid those doggos."]
    },
    gbeats: {
        good: ['Thanks for the help. Leo approves.', "I heard that uppity sushi place might be hiring, if you're looking for a few more shifts."],
        bad: ['Boludos. You need more practice kid.']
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
    // Said when the player picks `decline`. Without it, the box just closes.
    declined?: string;
    // Replaces the usual "come back tomorrow", for someone who is not out every day.
    tooLate?: string;
    endings: Record<'lost' | 'finished' | 'great', string>;
}

const PIPE_EMERGENCY = [
    "Hey, kid. You're not scared of water, are you?",
    "We've got a building emergency. A pipe burst in the basement, and I've got two hands and about fifteen leaks.",
    'Patch the leaks before the water gets up to the fuse box. Can you help?'
];

const HOUSE_CLEAROUT = [
    'Hey, wanna make a buck and help me out?',
    'I need to clear all this trash ASAP.',
    'Pack it in under the red line. Anything over it falls off when I hit the gas. Got it?'
];

export const SIDE_GAME_SCRIPTS: Record<SideGameId, SideGameScript> = {
    hedgeTrim: {
        speaker: 'JACK',
        intro: ['Help me trim these bushes?'],
        again: ['Help me trim these bushes?'],
        accept: "LET'S TRIM",
        decline: 'NOT NOW',
        endings: {
            lost: 'Could be better... you only scored {score}.',
            finished: "Those look okay, you got {score} points. Here's {pay}.",
            great: "Not bad, you scored {score}. Here's {pay}."
        }
    },
    // The same lines on every visit.
    pipeBurst: {
        speaker: 'HANDYMAN',
        intro: PIPE_EMERGENCY,
        again: PIPE_EMERGENCY,
        accept: "LET'S GO",
        decline: 'NOT NOW',
        declined: 'Suit yourself. If you hear a gurgling sound, walk faster.',
        tooLate: "It's too late to start now.",
        endings: {
            lost: "So the basement is a pool now. I'll tell the landlord it's an amenity.",
            finished: "Well, the floor's wet, but the lights are still on. Here's {pay}.",
            great: "Would you look at that. Barely a puddle. Here's {pay}."
        }
    },
    // The same lines on every visit.
    packTruck: {
        speaker: 'JUNK GUY',
        intro: HOUSE_CLEAROUT,
        again: HOUSE_CLEAROUT,
        accept: "LET'S PACK",
        decline: 'NOT NOW',
        declined: "No rush. It's been junk for forty years.",
        tooLate: "Too dark to load now. I can't tell the junk from the lawn.",
        endings: {
            lost: 'Well, somebody on Main Street just got free furniture.',
            finished: "Everything made it. Even the dolls. Here's {pay}.",
            great: "Thirty years of hauling junk and I've never seen it go in that fast. Here's {pay}."
        }
    }
};

// When the player has already had the day's try at a once-a-day game. {next} is the person's next day in town.
export const PLAYED_TODAY = {
    mahaiwe: 'One show a day, or the crowd gets spoiled. Come back tomorrow!',
    hedgeTrim: 'Whaddya want? The bush is still trimmed. Come back tomorrow!',
    pipeBurst: 'All dry for today. Something will break again {next}. It always does.',
    packTruck: "Truck's full. Come find me {next}. There's always more junk."
};

// {next} above, by the day it is said, for the people who are not out every day.
export const NEXT_VISIT: Partial<Record<SideGameId, Record<string, string>>> = {
    pipeBurst: { TUE: 'on Thursday', THU: 'next Tuesday' },
    packTruck: { SAT: 'tomorrow', SUN: 'next Saturday' }
};

// What a shopkeeper, or anyone with a side job, says first after a shift that breaks the all-time record.
export const RECORD_LINES = ['Wow! That is an all time record.', 'Check the local leadership board next to SoCo to see all the records.'];

// What the player reads about the end of the day.
export const BEDTIME = {
    home: { speaker: 'HOME', text: ['Go to bed? You will sleep until 9:00 AM.'], accept: 'GO TO BED', decline: 'NOT YET' },
    // No speaker: these are messages to the player.
    sleepy: ['You are getting sleepy.', 'You should return to your apartment.'],
    tooLate: {
        shop: ["It's too late to start a shift now. Come back tomorrow!"],
        show: ["It's too late to start now. Come back tomorrow!"]
    }
};

// Rent. The landlord writes letters and never appears. {name}, {rent} and {rise} are filled in by the Overworld.
export const RENT_SCRIPT = {
    // One string for each line of the letter.
    letter: [
        'Happy Monday{name}.',
        '',
        'Your rent is going up! Starting this',
        'week, it is {rent} due every Sunday',
        'night. I heard the ice cream shop on',
        'Railroad St is hiring. With all those',
        'tourists coming in from New York, you',
        'should have no problem making that',
        'money.',
        '',
        '-Your Landlord'
    ],
    // On the Monday after the last week at the first rent (src/data/housing.ts).
    riseLetter: [
        'Dear Resident,',
        'Your rent has increased {rise} a week.',
        'I will now expect {rent} each Sunday',
        'night.',
        '',
        '-Your landlord'
    ]
};

// The handyman's letter, the morning after the first night on the street.
export const HANDYMAN_LETTER = [
    'Hey kid,',
    'I had to drag you back to your',
    "apartment last night. You're working",
    'too hard. I did take a small fee,',
    'though, for my troubles.',
    '',
    'Make sure you get back to your',
    "apartment before 11pm or I'm gonna",
    'have to charge you for my services',
    'again.',
    '',
    '-Handy Man'
];

export const LINES: Record<string, Line> = {
    local: { speaker: 'LOCAL', text: ["I walk up Railroad Street every day. The ice cream is worth the trip. See the sign outside {soco}? That's the leaderboard. Everybody in town checks it!"] },
    dog: { speaker: 'DOG', text: ['Woof!'] },
    shepherd: { speaker: 'DOG', text: ['Woof!'] },
    cat: { speaker: 'CAT', text: ['Meow!'] },
    chris: {
        speaker: 'CHRIS',
        text: [
            "Wyn, wyn, lekker wyn. Suiker soet soos suur asyn.",
            "I'm here getting sushi with my parents, Meghan and Abe.",
            "Ek hou van pennekoek."
        ]
    },
    meghan: {
        speaker: 'MEGHAN',
        text: [
            "Stop being a numnut and get to work.",
            "AirBNB's are why you can't afford your rent. And why business owners can't find employees.",
            "F*cking c**ts. This wait time for sushi is stupid."
        ]
    },
    candice: {
        speaker: 'CANDICE',
        text: [
            "Make good choices. Don't cause a ruckus in town.",
            "Stop rage baiting me and go get a job.",
            "I don't even know what this town is going to look like in 10 years. It's insane."
        ]
    },
    jacob: {
        speaker: 'JACOB',
        text: [
            "Bruv, watch where you are stepping. These are Gucci.",
            "Is your apartment building for sale? I could turn that into an AirBNB...",
            "Bro - did you hear that they are putting litter boxes in schools now? Furries man..."
        ]
    },
    abraham: {
        speaker: 'ABRAHAM',
        text: [
            "Cars are dangerous. They should close off Railroad St just for pedestrians.",
            "Raising rents... that's really bad for your health.",
            "I need a booth. I can't sit on the floor with my back."
        ]
    },
    'sign-railroad': { speaker: 'SIGN', text: ['RAILROAD ST. Shops, a cinema, and ice cream to the north.'] },
    'sign-river': { speaker: 'SIGN', text: ['{riverwalk}. Please stay on the path.'] },
    'sign-bridge': { speaker: 'SIGN', text: ['BRIDGE ST. The {coop} is down by the river.'] },
    'gb-hedge': { speaker: 'HEDGE', text: ['The town hedge, shaped like a G and a B. Jack keeps it trimmed.'] }
};

export function fillNames(text: string): string {
    return text.replace(/\{(\w+)\}/g, (token, id: string) => STOPS.find((stop) => stop.id === id)?.name ?? token);
}
