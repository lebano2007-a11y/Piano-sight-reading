// Music theory helpers: MIDI <-> note names / VexFlow keys, white keys, landmarks.

/** Lowest and highest MIDI notes used by v1 exercises (C3..B5). */
export const MIN_EXERCISE_MIDI = 48;
export const MAX_EXERCISE_MIDI = 83;

/** The 5 landmark notes: C3, F3, C4, G4, C5. */
export const LANDMARK_MIDI: readonly number[] = [48, 53, 60, 67, 72];

const WHITE_PITCH_CLASSES: readonly number[] = [0, 2, 4, 5, 7, 9, 11];
const SHARP_NAMES: readonly string[] = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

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

/** All white keys from C3 (48) to B5 (83), ascending. */
export const WHITE_KEYS_MIDI: readonly number[] = Array.from(
  { length: MAX_EXERCISE_MIDI - MIN_EXERCISE_MIDI + 1 },
  (_, i) => MIN_EXERCISE_MIDI + i,
).filter(isWhiteKey);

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

/** Scientific pitch name using sharps, e.g. 60 -> "C4", 61 -> "C#4". */
export function midiToNoteName(midi: number): string {
  const name = SHARP_NAMES[pitchClass(midi)] ?? '?';
  return `${name}${octaveOf(midi)}`;
}

/** VexFlow key string, e.g. 60 -> "c/4", 61 -> "c#/4". */
export function midiToVexKey(midi: number): string {
  const name = (SHARP_NAMES[pitchClass(midi)] ?? 'C').toLowerCase();
  return `${name}/${octaveOf(midi)}`;
}

/** Inclusive list of the 5 white keys of a frame starting at `startMidi`. */
export function frameKeys(startMidi: number): number[] {
  const startIdx = whiteIndexOf(startMidi);
  if (startIdx < 0) {
    throw new RangeError(`Frame start must be a white key in range: ${startMidi}`);
  }
  return [0, 1, 2, 3, 4].map((offset) => whiteKeyAt(startIdx + offset));
}
