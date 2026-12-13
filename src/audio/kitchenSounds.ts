// Breakfast Rush sound effects, made with Web Audio (no recordings): a sizzle when food hits the griddle or the
// fryer, a click when a slice goes down, a pop when it comes up, the serve bell, and a thud in the trash chute.
// They play through the game's master output, so the Sound ON/OFF setting mutes them.
import type { Scene } from 'phaser';
import { gameAudio } from './gameAudio.ts';

export type KitchenSound = 'sizzle' | 'toasterDown' | 'pop' | 'bell' | 'trash';

const SILENT = 0.0001;
let sharedNoise: AudioBuffer | null = null;

export function playKitchenSound(scene: Scene, sound: KitchenSound): void {
    const audio = gameAudio(scene);
    if (!audio) {
        return;
    }
    const { context, destination } = audio;
    const at = context.currentTime;

    switch (sound) {
        case 'sizzle':
            noise(context, destination, 'highpass', 2500, 0.12, 0.45, at);
            break;
        case 'toasterDown':
            tone(context, destination, 'square', 220, 110, 0.08, 0.06, at);
            break;
        case 'pop':
            tone(context, destination, 'square', 700, 1400, 0.1, 0.07, at);
            noise(context, destination, 'highpass', 4000, 0.08, 0.05, at);
            break;
        case 'bell':
            tone(context, destination, 'triangle', 1318, 1318, 0.25, 0.9, at);
            tone(context, destination, 'sine', 1976, 1976, 0.12, 0.6, at);
            break;
        case 'trash':
            noise(context, destination, 'lowpass', 500, 0.35, 0.18, at);
            break;
    }
}

// A tone that slides from `fromHz` to `toHz`, with a quick attack and a smooth fade.
function tone(context: AudioContext, out: AudioNode, type: OscillatorType, fromHz: number, toHz: number, peak: number, durationSec: number, at: number): void {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, at);
    if (toHz !== fromHz) {
        osc.frequency.exponentialRampToValueAtTime(toHz, at + durationSec * 0.6);
    }
    envelope(context, out, osc, peak, durationSec, at);
}

function noise(context: AudioContext, out: AudioNode, filterType: BiquadFilterType, hz: number, peak: number, durationSec: number, at: number): void {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context);
    const filter = context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = hz;
    source.connect(filter);
    envelope(context, out, source, peak, durationSec, at, filter);
}

function envelope(context: AudioContext, out: AudioNode, source: AudioScheduledSourceNode, peak: number, durationSec: number, at: number, through?: AudioNode): void {
    const gain = context.createGain();
    gain.gain.setValueAtTime(SILENT, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.005);
    gain.gain.exponentialRampToValueAtTime(SILENT, at + durationSec);
    (through ?? source).connect(gain);
    gain.connect(out);
    source.start(at);
    source.stop(at + durationSec + 0.05);
}

function noiseBuffer(context: AudioContext): AudioBuffer {
    if (sharedNoise && sharedNoise.sampleRate === context.sampleRate) {
        return sharedNoise;
    }
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    sharedNoise = buffer;
    return buffer;
}
