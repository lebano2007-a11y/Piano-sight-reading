// Relative distance feedback for wrong notes so the player can adjust their
// fingers by feel without looking down at the keyboard (README §1.4, PLAN #10).
import { midiToNoteName, whiteOrdinal } from './musicTheory';

function notesLabel(midiNotes: readonly number[]): string {
  return midiNotes.map(midiToNoteName).join(' + ');
}

/**
 * Builds a Vietnamese guidance message explaining how far the played note is
 * from the expected note.
 */
export function buildWrongNoteMessage(played: readonly number[], expected: readonly number[]): string {
  const playedNote = played[0];
  const expectedNote = expected[0];

  if (played.length !== 1 || expected.length !== 1 || playedNote === undefined || expectedNote === undefined) {
    return `Vừa bấm: ${notesLabel(played)} — cần ${notesLabel(expected)}`;
  }

  const playedName = midiToNoteName(playedNote);
  const expectedName = midiToNoteName(expectedNote);
  const semitones = expectedNote - playedNote;

  // Same pitch class, wrong octave.
  if (semitones !== 0 && semitones % 12 === 0) {
    const octaves = Math.abs(semitones) / 12;
    const direction = semitones > 0 ? 'cao hơn' : 'thấp hơn';
    return `Vừa bấm: ${playedName} — đúng tên nốt, sai quãng tám (cần ${direction} ${octaves} quãng tám)`;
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
  return `Vừa bấm: ${playedName} — cần ${expectedName} (${direction} ${unit})`;
}
