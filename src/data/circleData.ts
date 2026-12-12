export type RingType = 'major' | 'minor' | 'dim';
export type BadgeShape = 'square' | 'circle';

export interface PitchClassStyle {
  fifthsIndex: number; // 0 = C, 1 = G, ..., 11 = F
  semitone: number; // 0 = C, 1 = C#, ..., 11 = B
  name: string;
  altName?: string;
  color: string;
  shape: BadgeShape;
  lightText: boolean;
}

export interface ChordCell {
  id: string; // e.g. "0-major"
  sliceIndex: number; // 0..11 clockwise from 12 o'clock
  ring: RingType;
  primary: string;
  secondary?: string;
  pitchIndex: number; // 0..11 in fifths order (determines color & shape)
  semitone: number; // 0..11 chromatic (0 = C)
  color: string;
  shape: BadgeShape;
  lightText: boolean;
}

export type ModeName =
  | 'Ionian'
  | 'Lydian'
  | 'Mixolydian'
  | 'Dorian'
  | 'Aeolian'
  | 'Phrygian'
  | 'Locrian';

export interface OverlaySlot {
  offset: number; // 0..11 clockwise from Ionian
  mode: ModeName | null;
  modeSubtitle?: string;
  numerals: {
    major: string;
    minor: string;
    dim: string;
  };
}

// One Dark-inspired accent palette around the Circle of Fifths.
// Even fifths indices (C, D, E, F#, Ab, Bb) are squares; odd (G, A, B, Db, Eb, F) are circles.
export const PITCH_STYLES: PitchClassStyle[] = [
  { fifthsIndex: 0, semitone: 0, name: 'C', color: '#E06C75', shape: 'square', lightText: false },
  { fifthsIndex: 1, semitone: 7, name: 'G', color: '#D19A66', shape: 'circle', lightText: false },
  { fifthsIndex: 2, semitone: 2, name: 'D', color: '#E5C07B', shape: 'square', lightText: false },
  { fifthsIndex: 3, semitone: 9, name: 'A', color: '#D9A96E', shape: 'circle', lightText: false },
  { fifthsIndex: 4, semitone: 4, name: 'E', altName: 'Fb', color: '#B5C97A', shape: 'square', lightText: false },
  { fifthsIndex: 5, semitone: 11, name: 'B', altName: 'Cb', color: '#98C379', shape: 'circle', lightText: false },
  { fifthsIndex: 6, semitone: 6, name: 'F#', altName: 'Gb', color: '#83C49A', shape: 'square', lightText: false },
  { fifthsIndex: 7, semitone: 1, name: 'Db', altName: 'C#', color: '#56B6C2', shape: 'circle', lightText: false },
  { fifthsIndex: 8, semitone: 8, name: 'Ab', altName: 'G#', color: '#61AFEF', shape: 'square', lightText: false },
  { fifthsIndex: 9, semitone: 3, name: 'Eb', altName: 'D#', color: '#7B9FE8', shape: 'circle', lightText: false },
  { fifthsIndex: 10, semitone: 10, name: 'Bb', color: '#C678DD', shape: 'square', lightText: false },
  { fifthsIndex: 11, semitone: 5, name: 'F', color: '#D17CBA', shape: 'circle', lightText: false },
];

// Explicit enharmonic labels matching the diagram for every slice & ring
const SLICE_LABELS: Array<{
  major: [string, string?];
  minor: [string, string?];
  dim: [string, string?];
}> = [
  { major: ['C'], minor: ['Am'], dim: ['B°'] },
  { major: ['G'], minor: ['Em'], dim: ['F#°'] },
  { major: ['D'], minor: ['Bm'], dim: ['C#°'] },
  { major: ['A'], minor: ['F#m'], dim: ['G#°'] },
  { major: ['E', 'Fb'], minor: ['C#m', 'Dbm'], dim: ['D#°'] },
  { major: ['B', 'Cb'], minor: ['G#m', 'Abm'], dim: ['A#°', 'Bb°'] },
  { major: ['F#', 'Gb'], minor: ['Ebm', 'D#m'], dim: ['F°', 'E#°'] },
  { major: ['Db', 'C#'], minor: ['Bbm', 'A#m'], dim: ['C°', 'B#°'] },
  { major: ['Ab', 'G#'], minor: ['Fm', 'E#m'], dim: ['G°', 'Fx°'] },
  { major: ['Eb', 'D#'], minor: ['Cm', 'B#m'], dim: ['D°'] },
  { major: ['Bb'], minor: ['Gm'], dim: ['A°'] },
  { major: ['F'], minor: ['Dm'], dim: ['E°'] },
];

function makeCell(sliceIndex: number, ring: RingType): ChordCell {
  const pitchOffset = ring === 'major' ? 0 : ring === 'minor' ? 3 : 5;
  const pitchIndex = (sliceIndex + pitchOffset) % 12;
  const style = PITCH_STYLES[pitchIndex];
  const [primary, secondary] = SLICE_LABELS[sliceIndex][ring];

  return {
    id: `${sliceIndex}-${ring}`,
    sliceIndex,
    ring,
    primary,
    secondary,
    pitchIndex,
    semitone: style.semitone,
    color: style.color,
    shape: style.shape,
    lightText: style.lightText,
  };
}

export interface SliceData {
  sliceIndex: number;
  major: ChordCell;
  minor: ChordCell;
  dim: ChordCell;
}

export const CIRCLE_SLICES: SliceData[] = Array.from({ length: 12 }, (_, sliceIndex) => ({
  sliceIndex,
  major: makeCell(sliceIndex, 'major'),
  minor: makeCell(sliceIndex, 'minor'),
  dim: makeCell(sliceIndex, 'dim'),
}));

export const ALL_CHORD_CELLS: ChordCell[] = CIRCLE_SLICES.flatMap((s) => [
  s.major,
  s.minor,
  s.dim,
]);

export function getChordCell(sliceIndex: number, ring: RingType): ChordCell {
  const norm = ((sliceIndex % 12) + 12) % 12;
  return CIRCLE_SLICES[norm][ring];
}

// Roman numerals + Outer Mode Ring (moves together as one unit)
export const OVERLAY_SLOTS: OverlaySlot[] = [
  { offset: 0, mode: 'Ionian', modeSubtitle: 'Major', numerals: { major: 'I', minor: 'vi', dim: 'vii°' } },
  { offset: 1, mode: 'Lydian', modeSubtitle: 'Bright Major', numerals: { major: 'V', minor: 'iii', dim: '#iv°' } },
  { offset: 2, mode: null, numerals: { major: 'II', minor: 'vii', dim: '#i°' } },
  { offset: 3, mode: null, numerals: { major: 'VI', minor: '#iv', dim: '#v°' } },
  { offset: 4, mode: null, numerals: { major: 'III', minor: '#i', dim: '#ii°' } },
  { offset: 5, mode: null, numerals: { major: 'VII', minor: '#v', dim: '#vi°' } },
  { offset: 6, mode: null, numerals: { major: 'bV', minor: 'biii', dim: 'iv°' } },
  { offset: 7, mode: 'Locrian', modeSubtitle: 'Half-Dim', numerals: { major: 'bII', minor: 'bvii', dim: 'i°' } },
  { offset: 8, mode: 'Phrygian', modeSubtitle: 'Spanish Minor', numerals: { major: 'bVI', minor: 'iv', dim: 'v°' } },
  { offset: 9, mode: 'Aeolian', modeSubtitle: 'Natural Minor', numerals: { major: 'bIII', minor: 'i', dim: 'ii°' } },
  { offset: 10, mode: 'Dorian', modeSubtitle: 'Groove Minor', numerals: { major: 'bVII', minor: 'v', dim: 'vi°' } },
  { offset: 11, mode: 'Mixolydian', modeSubtitle: 'Dominant Major', numerals: { major: 'IV', minor: 'ii', dim: 'iii°' } },
];

export function normalizeStep(step: number): number {
  return ((Math.round(step) % 12) + 12) % 12;
}

export function getRomanNumeralForCell(
  sliceIndex: number,
  ring: RingType,
  overlayStep: number
): string {
  const offset = normalizeStep(sliceIndex - overlayStep);
  return OVERLAY_SLOTS[offset].numerals[ring];
}

export function isCellHighlighted(
  sliceIndex: number,
  ring: RingType,
  highlighterStep: number
): boolean {
  const center = normalizeStep(highlighterStep);
  const left = normalizeStep(highlighterStep - 1);
  const right = normalizeStep(highlighterStep + 1);
  if (sliceIndex === center) return true;
  if ((sliceIndex === left || sliceIndex === right) && (ring === 'major' || ring === 'minor')) {
    return true;
  }
  return false;
}

export interface HighlightedChordInfo {
  cell: ChordCell;
  roman: string;
}

function getRomanDegree(roman: string): number {
  const numeral = roman.replace(/^[b#]/, '').replace(/°$/, '').toLowerCase();
  return ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'].indexOf(numeral);
}

export function getHighlightedChords(
  overlayStep: number,
  highlighterStep: number
): HighlightedChordInfo[] {
  const center = normalizeStep(highlighterStep);
  const left = normalizeStep(highlighterStep - 1);
  const right = normalizeStep(highlighterStep + 1);

  const targets: Array<{ slice: number; ring: RingType }> = [
    { slice: center, ring: 'major' },
    { slice: left, ring: 'major' },
    { slice: right, ring: 'major' },
    { slice: left, ring: 'minor' },
    { slice: center, ring: 'minor' },
    { slice: right, ring: 'minor' },
    { slice: center, ring: 'dim' },
  ];

  return targets
    .map(({ slice, ring }) => {
      const cell = getChordCell(slice, ring);
      const roman = getRomanNumeralForCell(slice, ring, overlayStep);
      return { cell, roman };
    })
    .sort((a, b) => getRomanDegree(a.roman) - getRomanDegree(b.roman));
}

export function getActiveKeyAndMode(overlayStep: number, highlighterStep: number) {
  const keySlice = normalizeStep(overlayStep);
  const keyMajor = CIRCLE_SLICES[keySlice].major;
  const keyName = keyMajor.secondary ? `${keyMajor.primary}/${keyMajor.secondary}` : keyMajor.primary;

  const modeOffset = normalizeStep(highlighterStep - overlayStep);
  const slot = OVERLAY_SLOTS[modeOffset];

  return {
    keySlice,
    keyName,
    keyColor: keyMajor.color,
    mode: slot.mode,
    modeSubtitle: slot.modeSubtitle ?? null,
    modeOffset,
  };
}

export interface PresetProgression {
  label: string;
  numerals: string[];
}

export const MODE_PRESETS: Record<ModeName, PresetProgression[]> = {
  Ionian: [
    { label: 'Pop Anthem', numerals: ['I', 'V', 'vi', 'IV'] },
    { label: '50s Progression', numerals: ['I', 'vi', 'IV', 'V'] },
    { label: 'Jazz Turnaround', numerals: ['ii', 'V', 'I', 'vi'] },
    { label: 'Classic Cadence', numerals: ['I', 'IV', 'V', 'I'] },
  ],
  Aeolian: [
    { label: 'Epic Minor', numerals: ['i', 'bVI', 'bIII', 'bVII'] },
    { label: 'Andalusian', numerals: ['i', 'bVII', 'bVI', 'v'] },
    { label: 'Minor Ballad', numerals: ['i', 'iv', 'v', 'i'] },
    { label: 'Cinematic Lift', numerals: ['bVI', 'bVII', 'i', 'i'] },
  ],
  Dorian: [
    { label: 'Dorian Groove', numerals: ['i', 'IV', 'i', 'IV'] },
    { label: 'Modal Rock', numerals: ['i', 'bIII', 'IV', 'i'] },
    { label: 'Soul Vamp', numerals: ['i', 'ii', 'bIII', 'IV'] },
  ],
  Mixolydian: [
    { label: 'Classic Rock', numerals: ['I', 'bVII', 'IV', 'I'] },
    { label: 'Driving Vamp', numerals: ['I', 'v', 'bVII', 'IV'] },
    { label: 'Folk Drone', numerals: ['I', 'bVII', 'ii', 'I'] },
  ],
  Lydian: [
    { label: 'Dreamy Float', numerals: ['I', 'II', 'I', 'II'] },
    { label: 'Wonder Lift', numerals: ['I', 'II', 'vii', 'I'] },
    { label: 'Bright Sky', numerals: ['I', 'V', 'II', 'iii'] },
  ],
  Phrygian: [
    { label: 'Phrygian Tension', numerals: ['i', 'bII', 'i', 'bII'] },
    { label: 'Dark Odyssey', numerals: ['i', 'bII', 'bVII', 'i'] },
  ],
  Locrian: [
    { label: 'Half-Dim Riff', numerals: ['i°', 'bII', 'bvii', 'i°'] },
  ],
};

export function findChordByRoman(
  roman: string,
  overlayStep: number
): ChordCell | null {
  for (const slot of OVERLAY_SLOTS) {
    for (const ring of ['major', 'minor', 'dim'] as RingType[]) {
      if (slot.numerals[ring] === roman) {
        const sliceIndex = normalizeStep(overlayStep + slot.offset);
        return getChordCell(sliceIndex, ring);
      }
    }
  }
  return null;
}
