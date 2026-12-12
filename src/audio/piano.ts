import * as Tone from 'tone';
import type { RingType } from '../data/circleData';

let polySynth: Tone.PolySynth | null = null;
let filterNode: Tone.Filter | null = null;
let reverbNode: Tone.Reverb | null = null;
let limiterNode: Tone.Limiter | null = null;

function ensureAudioGraph(): Tone.PolySynth {
  if (polySynth) return polySynth;

  limiterNode = new Tone.Limiter(-2).toDestination();

  reverbNode = new Tone.Reverb({
    decay: 1.6,
    preDelay: 0.015,
    wet: 0.22,
  }).connect(limiterNode);

  filterNode = new Tone.Filter({
    frequency: 2400,
    type: 'lowpass',
    rolloff: -12,
  }).connect(reverbNode);

  polySynth = new Tone.PolySynth(Tone.Synth, {
    oscillator: {
      type: 'custom',
      partials: [1, 0.48, 0.22, 0.1, 0.05, 0.02],
    },
    envelope: {
      attack: 0.008,
      decay: 1.35,
      sustain: 0.16,
      release: 1.15,
    },
  }).connect(filterNode);

  polySynth.maxPolyphony = 24;
  polySynth.volume.value = -7;

  return polySynth;
}

function getChordMidiNotes(semitone: number, ring: RingType): number[] {
  // Keep bass note in a warm piano register (A2 = 45 .. G#3 = 56)
  let bass = 48 + semitone;
  if (bass > 56) bass -= 12;

  // Keep upper triad in C4..B4 register
  const root4 = 60 + semitone;
  const intervals =
    ring === 'major'
      ? [0, 4, 7]
      : ring === 'minor'
        ? [0, 3, 7]
        : [0, 3, 6];

  const triad = intervals.map((iv) => {
    let note = root4 + iv;
    if (note > 76) note -= 12;
    return note;
  });

  return [bass, ...triad];
}

export async function playChord(
  semitone: number,
  ring: RingType,
  durationSeconds = 1.1
): Promise<void> {
  if (Tone.getContext().state !== 'running') {
    await Tone.start();
  }

  const synth = ensureAudioGraph();
  const midiNotes = getChordMidiNotes(semitone, ring);
  const now = Tone.now();

  midiNotes.forEach((midi, index) => {
    const noteName = Tone.Frequency(midi, 'midi').toNote();
    const velocity = index === 0 ? 0.72 : 0.62 - index * 0.03;
    const strumOffset = index * 0.016;
    synth.triggerAttackRelease(noteName, durationSeconds, now + strumOffset, velocity);
  });
}

export function stopAllChords(): void {
  if (polySynth) {
    polySynth.releaseAll();
  }
}
