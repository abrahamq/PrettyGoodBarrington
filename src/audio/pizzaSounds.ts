// Doggone Pizza sounds, made with Web Audio (no recordings): one short effect for each thing that happens in a
// run, and a tune in 6/8 written for this game. They play through the game's master output, so the Sound ON/OFF
// setting mutes them.
import type { Scene } from 'phaser';
import type { PizzaEventKind } from '../logic/doggonePizza.ts';
import { gameAudio } from './gameAudio.ts';

export type PizzaSound = PizzaEventKind | 'pick';

const SILENT = 0.0001;
const VOLUME = 0.5;
let sharedNoise: AudioBuffer | null = null;

export function playPizzaSound(scene: Scene, sound: PizzaSound): void {
    const audio = gameAudio(scene);
    if (!audio) {
        return;
    }
    const { context, destination: out } = audio;
    const at = context.currentTime;

    switch (sound) {
        case 'jump':
            tone(context, out, 'square', 240, 520, at, 0.13, 0.09);
            break;
        case 'get':
            tone(context, out, 'square', 660, 660, at, 0.07, 0.09);
            tone(context, out, 'square', 990, 990, at + 0.07, 0.12, 0.09);
            break;
        case 'bark':
            for (const delay of [0, 0.16]) {
                tone(context, out, 'sawtooth', 330, 150, at + delay, 0.1, 0.2);
                hiss(context, out, 900, at + delay, 0.08, 0.3);
            }
            break;
        case 'boop':
            tone(context, out, 'triangle', 300, 760, at, 0.16, 0.3);
            tone(context, out, 'triangle', 760, 420, at + 0.14, 0.12, 0.2);
            break;
        case 'bite':
            hiss(context, out, 1800, at, 0.07, 0.6);
            hiss(context, out, 1200, at + 0.1, 0.09, 0.6);
            tone(context, out, 'square', 300, 90, at, 0.3, 0.12);
            break;
        case 'fall':
            tone(context, out, 'square', 500, 70, at, 0.5, 0.12);
            break;
        case 'toss':
            hiss(context, out, 2600, at, 0.12, 0.25);
            tone(context, out, 'triangle', 500, 300, at, 0.1, 0.15);
            break;
        case 'hurry':
            tone(context, out, 'square', 880, 880, at, 0.08, 0.09);
            tone(context, out, 'square', 880, 880, at + 0.14, 0.08, 0.09);
            break;
        case 'tick':
            tone(context, out, 'square', 1600, 1600, at, 0.03, 0.08);
            break;
        case 'late':
            tone(context, out, 'sawtooth', 330, 325, at, 0.18, 0.14);
            tone(context, out, 'sawtooth', 330, 325, at + 0.24, 0.4, 0.14);
            break;
        case 'crack':
            hiss(context, out, 700, at, 0.09, 0.4);
            hiss(context, out, 500, at + 0.12, 0.12, 0.3);
            break;
        case 'empty':
            tone(context, out, 'square', 150, 140, at, 0.08, 0.08);
            break;
        case 'need':
            tone(context, out, 'square', 220, 220, at, 0.1, 0.08);
            tone(context, out, 'square', 185, 185, at + 0.12, 0.16, 0.08);
            break;
        case 'won':
            [523, 659, 784, 1047, 784, 1047].forEach((hz, i) => tone(context, out, 'square', hz, hz, at + i * 0.11, 0.16, 0.1));
            break;
        case 'pick':
            tone(context, out, 'square', 520, 520, at, 0.05, 0.07);
            break;
    }
}

// One number per eighth note (a MIDI note, or 0 for a rest), 6 to a bar, and the bass note of each bar.
const LEAD = [
    [76, 0, 74, 72, 0, 71], [72, 0, 69, 69, 0, 0], [71, 0, 72, 74, 0, 76], [74, 72, 71, 72, 0, 0], [76, 0, 77, 76, 0, 72], [74, 0, 72, 74, 0, 69],
    [71, 0, 74, 72, 0, 71], [69, 0, 0, 69, 0, 0], [72, 0, 72, 76, 0, 79], [77, 76, 74, 72, 0, 0], [71, 0, 71, 74, 0, 77], [76, 74, 72, 71, 0, 0],
    [69, 72, 76, 81, 0, 76], [77, 74, 69, 74, 0, 0], [76, 74, 72, 71, 0, 68], [69, 0, 0, 0, 0, 0]
];
const BASS = [45, 45, 40, 45, 45, 50, 40, 45, 48, 48, 43, 40, 45, 50, 40, 45];
const LOOK_AHEAD_SEC = 0.2;

function hz(midi: number): number {
    return 440 * 2 ** ((midi - 69) / 12);
}

// Plays the tune a little ahead of the clock. Call update() every frame while the music should go on; it stops by
// itself soon after the calls stop.
export class PizzaTune {
    private beat = 0;
    private nextAt = 0;
    private readonly scene: Scene;

    constructor(scene: Scene) {
        this.scene = scene;
    }

    update(eighthSec: number): void {
        const audio = gameAudio(this.scene);
        if (!audio || audio.context.state !== 'running') {
            return;
        }
        const { context, destination: out } = audio;

        if (this.nextAt < context.currentTime) {
            this.nextAt = context.currentTime + 0.05;
        }
        while (this.nextAt < context.currentTime + LOOK_AHEAD_SEC) {
            const bar = Math.floor(this.beat / 6) % LEAD.length;
            const step = this.beat % 6;
            const note = LEAD[bar][step];
            const root = BASS[bar];

            if (note) {
                tone(context, out, 'square', hz(note), hz(note), this.nextAt, eighthSec * 1.3, 0.035);
            }
            if (step === 0) {
                tone(context, out, 'triangle', hz(root), hz(root), this.nextAt, eighthSec * 2, 0.2);
            }
            if (step === 3) {
                tone(context, out, 'triangle', hz(root + 7), hz(root + 7), this.nextAt, eighthSec * 2, 0.16);
            }
            if (step === 2 || step === 5) {
                tone(context, out, 'triangle', hz(root + 24), hz(root + 24), this.nextAt, eighthSec, 0.05);
                hiss(context, out, 7000, this.nextAt, 0.04, 0.08);
            }
            this.beat++;
            this.nextAt += eighthSec;
        }
    }
}

// A tone that slides from `fromHz` to `toHz`, with a quick attack and a smooth fade.
function tone(context: AudioContext, out: AudioNode, type: OscillatorType, fromHz: number, toHz: number, at: number, durationSec: number, peak: number): void {
    const osc = context.createOscillator();
    const gain = context.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, at);
    if (toHz !== fromHz) {
        osc.frequency.exponentialRampToValueAtTime(toHz, at + durationSec);
    }
    gain.gain.setValueAtTime(SILENT, at);
    gain.gain.linearRampToValueAtTime(peak * VOLUME, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(SILENT, at + durationSec);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + durationSec + 0.02);
}

// A short burst of noise around `centerHz`.
function hiss(context: AudioContext, out: AudioNode, centerHz: number, at: number, durationSec: number, peak: number): void {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();

    source.buffer = noiseBuffer(context);
    filter.type = 'bandpass';
    filter.frequency.value = centerHz;
    gain.gain.setValueAtTime(peak * VOLUME, at);
    gain.gain.exponentialRampToValueAtTime(SILENT, at + durationSec);
    source.connect(filter).connect(gain).connect(out);
    source.start(at);
    source.stop(at + durationSec);
}

function noiseBuffer(context: AudioContext): AudioBuffer {
    if (!sharedNoise || sharedNoise.sampleRate !== context.sampleRate) {
        sharedNoise = context.createBuffer(1, Math.floor(context.sampleRate * 0.4), context.sampleRate);
        const samples = sharedNoise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) {
            samples[i] = Math.random() * 2 - 1;
        }
    }

    return sharedNoise;
}
