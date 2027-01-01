import { describe, expect, it } from 'vitest';
import {
  LANDMARK_MIDI,
  WHITE_KEYS_MIDI,
  frameKeys,
  isLandmark,
  isWhiteKey,
  midiToNoteName,
  midiToVexKey,
  whiteIndexOf,
  whiteOrdinal,
} from './musicTheory';

describe('musicTheory', () => {
  it('lists the 28 white keys from C2 to B5', () => {
    expect(WHITE_KEYS_MIDI).toHaveLength(28);
    expect(WHITE_KEYS_MIDI[0]).toBe(36);
    expect(WHITE_KEYS_MIDI[6]).toBe(47); // B2
    expect(WHITE_KEYS_MIDI[7]).toBe(48); // C3
    expect(WHITE_KEYS_MIDI[27]).toBe(83); // B5
    expect(WHITE_KEYS_MIDI.every(isWhiteKey)).toBe(true);
  });

  it('recognises the 5 landmarks', () => {
    expect(LANDMARK_MIDI).toEqual([48, 53, 60, 67, 72]);
    expect(isLandmark(60)).toBe(true);
    expect(isLandmark(62)).toBe(false);
  });

  it('converts MIDI to note names and VexFlow keys including B2', () => {
    expect(midiToNoteName(47)).toBe('B2');
    expect(midiToVexKey(47)).toBe('b/2');
    expect(midiToNoteName(60)).toBe('C4');
    expect(midiToNoteName(61)).toBe('C#4');
    expect(midiToNoteName(48)).toBe('C3');
    expect(midiToNoteName(83)).toBe('B5');
    expect(midiToVexKey(60)).toBe('c/4');
    expect(midiToVexKey(66)).toBe('f#/4');
    expect(midiToVexKey(53)).toBe('f/3');
  });

  it('computes white key indices and ordinals', () => {
    expect(whiteIndexOf(36)).toBe(0);
    expect(whiteIndexOf(47)).toBe(6);
    expect(whiteIndexOf(48)).toBe(7);
    expect(whiteIndexOf(60)).toBe(14);
    expect(whiteIndexOf(61)).toBe(-1);
    expect(whiteOrdinal(61)).toBeNull();
    expect((whiteOrdinal(65) ?? 0) - (whiteOrdinal(64) ?? 0)).toBe(1); // E4 -> F4
    expect((whiteOrdinal(72) ?? 0) - (whiteOrdinal(60) ?? 0)).toBe(7); // one octave
  });

  it('builds 5-key frames across C, G and F major', () => {
    expect(frameKeys(60)).toEqual([60, 62, 64, 65, 67]);
    expect(frameKeys(53)).toEqual([53, 55, 57, 59, 60]);
    expect(frameKeys(60, 'G')).toEqual([60, 62, 64, 66, 67]); // C4 D4 E4 F#4 G4
    expect(frameKeys(65, 'F')).toEqual([65, 67, 69, 70, 72]); // F4 G4 A4 Bb4 C5
    expect(midiToNoteName(70, 'F')).toBe('Bb4');
    expect(midiToVexKey(70, 'F')).toBe('bb/4');
    expect(midiToNoteName(66, 'G')).toBe('F#4');
    expect(midiToVexKey(66, 'G')).toBe('f#/4');
    expect(() => frameKeys(61)).toThrow();
  });
});
