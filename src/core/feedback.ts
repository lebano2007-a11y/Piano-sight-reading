// Relative distance feedback for wrong notes so the player can adjust their
// fingers by feel without looking down at the keyboard (README §1.4, PLAN #10).
import { midiToNoteName, whiteOrdinal } from './musicTheory';
import type { KeySignature } from './types';

function notesLabel(midiNotes: readonly number[], keySignature: KeySignature): string {
  return midiNotes.map((m) => midiToNoteName(m, keySignature)).join(' + ');
}

function isForgottenKeySignature(played: number, expected: number, keySignature: KeySignature): boolean {
  if (keySignature === 'G') {
    // Expected F# (pc 6), played natural F (pc 5) in same octave
    return expected - played === 1 && expected % 12 === 6;
  }
  if (keySignature === 'F') {
    // Expected Bb (pc 10), played natural B (pc 11) in same octave
    return played - expected === 1 && expected % 12 === 10;
  }
  return false;
}

/**
 * Builds a Vietnamese guidance message explaining how far the played note is
 * from the expected note, respecting the active key signature.
 */
export function buildWrongNoteMessage(
  played: readonly number[],
  expected: readonly number[],
  keySignature: KeySignature = 'C',
): string {
  const playedNote = played[0];
  const expectedNote = expected[0];

  if (played.length !== 1 || expected.length !== 1 || playedNote === undefined || expectedNote === undefined) {
    return `Vừa bấm: ${notesLabel(played, keySignature)} — cần ${notesLabel(expected, keySignature)}`;
  }

  const playedName = midiToNoteName(playedNote, keySignature);
  const expectedName = midiToNoteName(expectedNote, keySignature);
  const semitones = expectedNote - playedNote;

  // Same pitch class, wrong octave.
  if (semitones !== 0 && semitones % 12 === 0) {
    const octaves = Math.abs(semitones) / 12;
    const direction = semitones > 0 ? 'cao hơn' : 'thấp hơn';
    return `Vừa bấm: ${playedName} — cần ${expectedName} (đúng tên nốt, ${direction} ${octaves} quãng tám)`;
  }

  const playedOrd = whiteOrdinal(playedNote);
  const expectedOrd = whiteOrdinal(expectedNote);

  // Both notes are white keys -> express distance in white keys.
  if (playedOrd !== null && expectedOrd !== null) {
    const diff = expectedOrd - playedOrd;
    const direction = diff > 0 ? 'lên' : 'xuống';
    const count = Math.abs(diff);
    return `Vừa bấm: ${playedName} — cần ${expectedName} (${direction} ${count} phím trắng)`;
  }

  // At least one note is a black key -> express distance in semitones.
  const direction = semitones > 0 ? 'lên' : 'xuống';
  const count = Math.abs(semitones);
  const unit = count === 1 ? 'nửa cung' : `${count} nửa cung`;
  const keyHint = isForgottenKeySignature(playedNote, expectedNote, keySignature) ? ' — chú ý hóa biểu!' : '';
  return `Vừa bấm: ${playedName} — cần ${expectedName} (${direction} ${unit}${keyHint})`;
}

/**
 * Builds a concise Vietnamese chord feedback message in Wait Mode,
 * e.g. "Thiếu G3", "Dư F3", or "Thiếu G3 · Dư F3".
 */
export function buildChordMismatchMessage(
  missing: readonly number[],
  extra: readonly number[],
  keySignature: KeySignature = 'C',
): string {
  const parts: string[] = [];
  if (missing.length > 0) {
    parts.push(`Thiếu ${missing.map((m) => midiToNoteName(m, keySignature)).join(', ')}`);
  }
  if (extra.length > 0) {
    parts.push(`Dư ${extra.map((m) => midiToNoteName(m, keySignature)).join(', ')}`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Hợp âm chưa khớp — hãy bấm lại đều cả các nốt.';
}
