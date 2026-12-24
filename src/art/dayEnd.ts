// The icons on the end-of-day screen, one character per pixel ('.' is clear): SoCo's cone, Coco's lollipop, Steam's
// bowl, the GB Eats egg, Bizen's sushi, the Mahaiwe's note, a slice from Baba Louie's, the handyman's wrench, and the
// junk truck's road cone. The GB bush uses the clippers from src/art/hedge.ts. The coin and the calendar are only on the
// leaderboards, for the most money and the longest game.
import type { ColorName } from '../palette.ts';
import type { Layer } from './paint.ts';
import { rectPath } from './svgPath.ts';

export interface PixelIcon {
    width: number;
    height: number;
    layers: Layer[];
}

export function icon(colors: Record<string, ColorName>, rows: string[]): PixelIcon {
    const paths = new Map<ColorName, string[]>();
    rows.forEach((row, y) => {
        for (const run of row.matchAll(/([^.])\1*/g)) {
            const color = colors[run[1]];
            paths.set(color, [...(paths.get(color) ?? []), rectPath(run.index, y, run[0].length, 1)]);
        }
    });

    return { width: rows[0].length, height: rows.length, layers: [...paths].map(([color, parts]) => ({ color, path: parts.join(' ') })) };
}

const BOWL = [
    'iiiiiiiiiiiiiiii', 'iooooooooooooooi', 'iwwwwwwwwwwwwwgi', 'iooooooooooooooi', '.iwwwwwwwwwwwgi.', '.iwwwwwwwwwwwgi.',
    '..iwwwwwwwwwgi..', '...iiggggggii...', '.....iiiiii.....'
];
const BOWL_STEAM = ['.....v....v.....', '....v....v......', '....v....v......', '.....v....v.....', '.....v....v.....', '................'];
const BOWL_COLORS: Record<string, ColorName> = { i: 'ink', w: 'white', g: 'cupPleat', o: 'steamOrange', v: 'bowlSteam' };

export const DAY_ICONS = {
    cone: icon({ p: 'vanillaScoop', e: 'vanillaScoopShade', i: 'ink', w: 'ochre', d: 'plank', s: 'white' }, [
        '...iiiii...', '..ipppppi..', '.ipssppppi.', '.ipspppppi.', '.ippppppei.', '.ieppppeei.', '.iiiiiiiii.', '..iwdwdwi..',
        '..iwwdwwi..', '...iwdwi...', '...iwwwi...', '....iwi....', '.....i.....'
    ]),
    lollipop: icon({ i: 'ink', p: 'dayLollipopPink', w: 'white', k: 'white' }, [
        '....iiiii....', '..iipppppii..', '.ippwwwwwppi.', '.ipwwpppwwpi.', 'ippwppppppwpi', 'ipwwppwwwpwpi', 'ipwppwwpwpwpi',
        'ipwppwpppwwpi', 'ipwwppwwwwppi', '.ipwwppppppi.', '.ippwwwwwwpi.', '..iipppppii..', '....iiiii....', '.....iki.....',
        '.....iki.....', '.....iki.....', '.....iii.....'
    ]),
    // Two frames: the steam sways from one to the other.
    bowl: icon(BOWL_COLORS, [...BOWL_STEAM, ...BOWL]),
    bowlSway: icon(BOWL_COLORS, [...BOWL_STEAM.map((row) => [...row].reverse().join('')), ...BOWL]),
    friedEgg: icon({ i: 'ink', w: 'white', g: 'eggWhiteShade', y: 'yolkOrange', s: 'dayYolkShine', d: 'yolkShade' }, [
        '....iii...ii....', '...iwwwiiiwwi...', '.iiwwwwwwwwwwi..', 'iwwwwwyyyywwwi..', 'iwwwwyssyyywwwi.', '.iwwwysyyyywwwwi',
        '..iwwyyyyydwwwwi', '.iwwwwyyddwwwgi.', '.iwwwwwwwwwwgi..', '..iggwwiiwwgi...', '...iiii..iii....'
    ]),
    sushi: icon({ n: 'noriGreen', w: 'white', s: 'salmon', c: 'cucumber', t: 'tuna' }, [
        '....nnnnn....', '..nnwwwwwnn..', '.nwwwwwwwwwn.', '.nwwwwwwwwwn.', 'nwwwsssccwwwn', 'nwwwsssccwwwn', 'nwwwsssccwwwn',
        'nwwwtttttwwwn', 'nwwwtttttwwwn', '.nwwwwwwwwwn.', '.nwwwwwwwwwn.', '..nnwwwwwnn..', '....nnnnn....'
    ]),
    note: icon({ i: 'ink', p: 'grapePurple', l: 'grapeShine' }, [
        '...iiiiiiiii', '...ilppppppi', '...ipiiiiipi', '...ipi...ipi', '...ipi...ipi', '.iiipi.iiipi', 'iplppiiplppi', 'ippppiippppi',
        '.iiii..iiii.'
    ]),
    pizza: icon({ i: 'ink', o: 'ochre', y: 'gold', r: 'awning' }, [
        'iiiiiiiiiiiii', 'ioooooooooooi', 'iyyyyyyyyyyyi', '.iyyryyyyryi.', '.iyyyyyyyyyi.', '..iyyyyryyi..', '..iyyryyyyi..',
        '...iyyyyyi...', '...iyyyryi...', '....iyyyi....', '....iyyyi....', '.....iyi.....', '......i......'
    ]),
    roadCone: icon({ i: 'ink', o: 'steamOrange', w: 'whiteCream' }, [
        '.....iii.....', '.....ioi.....', '....ioooi....', '....ioooi....', '....iwwwi....', '...iwwwwwi...', '...ioooooi...', '...ioooooi...',
        '..ioooooooi..', 'iiiiiiiiiiiii', 'ioooooooooooi', 'iiiiiiiiiiiii'
    ]),
    coin: icon({ i: 'ink', g: 'amber', l: 'gold', d: 'plank' }, [
        '....iiiii....', '..iillllgii..', '.illggdgggdi.', '.ilggdddggdi.', 'ilggdgdggggdi', 'ilggdgdggggdi', 'ilgggdddgggdi',
        'ilggggdgdggdi', 'ilggggdgdggdi', '.igggdddggdi.', '.idgggdgggdi.', '..iidddddii..', '....iiiii....'
    ]),
    calendar: icon({ i: 'ink', r: 'awning', w: 'whiteCream', g: 'road' }, [
        '...ii...ii...', '...ii...ii...', 'iiiiiiiiiiiii', 'irrrrrrrrrrri', 'irrrrrrrrrrri', 'iiiiiiiiiiiii', 'iwwwwwwwwwwwi',
        'iwggwggwggwwi', 'iwwwwwwwwwwwi', 'iwggwggwggwwi', 'iwwwwwwwwwwwi', 'iwggwrrwwwwwi', 'iwwwwwwwwwwwi', 'iiiiiiiiiiiii'
    ]),
    wrench: icon({ i: 'ink', s: 'steelLight', d: 'steel', r: 'bizenRed' }, [
        '..iii..iii..', '.isi....isi.', '.isi....isi.', '.issiiiissi.', '..isssssdi..', '...iisdii...', '....irri....', '....irri....',
        '....irri....', '....irri....', '....irri....', '.....ii.....'
    ])
};
