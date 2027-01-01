// Beginner C-major left-hand block chord definitions for Level 9 & Level 10
// (README_v2 §5, PLAN_v2 decisions #2–#3).

export type ChordId = 'C' | 'F/C' | 'G7';

export interface BlockChord {
  id: ChordId;
  symbol: string;
  /** Ascending MIDI note numbers for the left hand. */
  midis: readonly number[];
  /** Standard left-hand fingering from lowest to highest note. */
  fingers: readonly [number, number, number];
  /** Note names for concise display. */
  noteNames: string;
  /** Mock keyboard shortcut hint for laptop testing. */
  mockKeysHint: string;
  /** Right-hand chord tones inside C4–G4 (60..67) for pleasant strong-beat harmony in Level 10. */
  compatibleTrebleMidis: readonly number[];
}

export const C_MAJOR_CHORDS: Readonly<Record<ChordId, BlockChord>> = {
  C: {
    id: 'C',
    symbol: 'C',
    midis: [48, 52, 55], // C3, E3, G3
    fingers: [5, 3, 1],
    noteNames: 'C3 – E3 – G3',
    mockKeysHint: 'Z + C + B',
    compatibleTrebleMidis: [60, 64, 67], // C4, E4, G4
  },
  'F/C': {
    id: 'F/C',
    symbol: 'F/C',
    midis: [48, 53, 57], // C3, F3, A3
    fingers: [5, 2, 1],
    noteNames: 'C3 – F3 – A3',
    mockKeysHint: 'Z + V + N',
    compatibleTrebleMidis: [60, 65], // C4, F4
  },
  G7: {
    id: 'G7',
    symbol: 'G7',
    midis: [47, 53, 55], // B2, F3, G3 (reduced G7 voicing)
    fingers: [5, 2, 1],
    noteNames: 'B2 – F3 – G3',
    mockKeysHint: '` + V + B',
    compatibleTrebleMidis: [62, 65, 67], // D4, F4, G4
  },
};

export const C_MAJOR_CHORD_LIST: readonly BlockChord[] = [
  C_MAJOR_CHORDS.C,
  C_MAJOR_CHORDS['F/C'],
  C_MAJOR_CHORDS.G7,
];

/** Musical 4-measure chord progressions (1 chord per measure or split into 2 half-note chords). */
export const FOUR_MEASURE_PROGRESSIONS: readonly (readonly [ChordId, ChordId, ChordId, ChordId])[] = [
  ['C', 'F/C', 'G7', 'C'],
  ['C', 'G7', 'C', 'F/C'],
  ['C', 'F/C', 'C', 'G7'],
  ['C', 'G7', 'F/C', 'C'],
  ['C', 'F/C', 'G7', 'G7'],
  ['C', 'C', 'F/C', 'G7'],
];
