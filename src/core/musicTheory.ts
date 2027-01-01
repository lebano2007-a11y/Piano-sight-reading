// Music theory helpers: MIDI <-> note names / VexFlow keys, diatonic scales, landmarks.
import type { KeySignature } from './types';

/** Lowest and highest MIDI notes supported across v1 & v2 exercises (C2..B5). */
export const MIN_EXERCISE_MIDI = 36;
export const MAX_EXERCISE_MIDI = 83;

/** The 5 landmark notes: C3, F3, C4, G4, C5. */
export const LANDMARK_MIDI: readonly number[] = [48, 53, 60, 67, 72];

const WHITE_PITCH_CLASSES: readonly number[] = [0, 2, 4, 5, 7, 9, 11];
const SHARP_NAMES: readonly string[] = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES: readonly string[] = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

function pitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function octaveOf(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

export function isWhiteKey(midi: number): boolean {
  return WHITE_PITCH_CLASSES.includes(pitchClass(midi));
}

export function isLandmark(midi: number): boolean {
  return LANDMARK_MIDI.includes(midi);
}

/** All white keys from C2 (36) to B5 (83), ascending. */
export const WHITE_KEYS_MIDI: readonly number[] = Array.from(
  { length: MAX_EXERCISE_MIDI - MIN_EXERCISE_MIDI + 1 },
  (_, i) => MIN_EXERCISE_MIDI + i,
).filter(isWhiteKey);

/** Diatonic scale MIDI notes in C2..B5 for each supported key signature. */
const SCALE_KEYS_BY_SIGNATURE: Readonly<Record<KeySignature, readonly number[]>> = {
  C: WHITE_KEYS_MIDI,
  // G major: F -> F# (+1 semitone)
  G: WHITE_KEYS_MIDI.map((midi) => (pitchClass(midi) === 5 ? midi + 1 : midi)),
  // F major: B -> Bb (-1 semitone)
  F: WHITE_KEYS_MIDI.map((midi) => (pitchClass(midi) === 11 ? midi - 1 : midi)),
};

export function scaleKeysForKey(keySignature: KeySignature): readonly number[] {
  return SCALE_KEYS_BY_SIGNATURE[keySignature];
}

/** Index of a MIDI note inside WHITE_KEYS_MIDI, or -1 if absent. */
export function whiteIndexOf(midi: number): number {
  return WHITE_KEYS_MIDI.indexOf(midi);
}

/** MIDI note at a given index of WHITE_KEYS_MIDI. Throws if out of range. */
export function whiteKeyAt(index: number): number {
  const midi = WHITE_KEYS_MIDI[index];
  if (midi === undefined) {
    throw new RangeError(`White key index out of range: ${index}`);
  }
  return midi;
}

/**
 * Global ordinal of a white key across the whole keyboard (C-1 = 0).
 * Returns null for black keys.
 */
export function whiteOrdinal(midi: number): number | null {
  const pcIndex = WHITE_PITCH_CLASSES.indexOf(pitchClass(midi));
  if (pcIndex < 0) return null;
  return Math.floor(midi / 12) * 7 + pcIndex;
}

/** Scientific pitch name respecting key signature (flats in F major, sharps otherwise). */
export function midiToNoteName(midi: number, keySignature: KeySignature = 'C'): string {
  const names = keySignature === 'F' ? FLAT_NAMES : SHARP_NAMES;
  const name = names[pitchClass(midi)] ?? '?';
  return `${name}${octaveOf(midi)}`;
}

/**
 * VexFlow key string respecting key signature so noteheads sit on the right
 * staff line/space (e.g. Bb4 -> "bb/4" on the B line, F#4 -> "f#/4" on the F space).
 */
export function midiToVexKey(midi: number, keySignature: KeySignature = 'C'): string {
  const names = keySignature === 'F' ? FLAT_NAMES : SHARP_NAMES;
  const name = (names[pitchClass(midi)] ?? 'C').toLowerCase();
  return `${name}/${octaveOf(midi)}`;
}

/** Inclusive list of the 5 diatonic keys of a frame starting at `startMidi` in `keySignature`. */
export function frameKeys(startMidi: number, keySignature: KeySignature = 'C'): number[] {
  const scale = scaleKeysForKey(keySignature);
  const startIdx = scale.indexOf(startMidi);
  if (startIdx < 0 || startIdx + 4 >= scale.length) {
    throw new RangeError(`Frame start ${startMidi} is not a valid 5-key frame in key ${keySignature}`);
  }
  return scale.slice(startIdx, startIdx + 5);
}

/** Vietnamese label describing a key signature. */
export function keySignatureLabel(keySignature: KeySignature): string {
  switch (keySignature) {
    case 'G':
      return 'Sol trưởng (1# – F#)';
    case 'F':
      return 'Fa trưởng (1b – Bb)';
    case 'C':
      return 'Đô trưởng';
  }
}
