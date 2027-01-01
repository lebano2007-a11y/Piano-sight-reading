import { describe, expect, it } from 'vitest';
import { buildWrongNoteMessage } from './feedback';

describe('buildWrongNoteMessage', () => {
  it('guides by white-key distance when both notes are white keys', () => {
    expect(buildWrongNoteMessage([64], [65])).toBe('Vừa bấm: E4 — cần F4 (lên 1 phím trắng)');
    expect(buildWrongNoteMessage([67], [64])).toBe('Vừa bấm: G4 — cần E4 (xuống 2 phím trắng)');
  });

  it('guides by semitones when a black key is pressed', () => {
    expect(buildWrongNoteMessage([66], [67])).toBe('Vừa bấm: F#4 — cần G4 (lên nửa cung)');
    expect(buildWrongNoteMessage([61], [60])).toBe('Vừa bấm: C#4 — cần C4 (xuống nửa cung)');
    expect(buildWrongNoteMessage([61], [64])).toBe('Vừa bấm: C#4 — cần E4 (lên 3 nửa cung)');
  });

  it('explains octave errors clearly', () => {
    expect(buildWrongNoteMessage([72], [60])).toBe(
      'Vừa bấm: C5 — đúng tên nốt, sai quãng tám (cần thấp hơn 1 quãng tám)',
    );
    expect(buildWrongNoteMessage([48], [72])).toBe(
      'Vừa bấm: C3 — đúng tên nốt, sai quãng tám (cần cao hơn 2 quãng tám)',
    );
  });
});
