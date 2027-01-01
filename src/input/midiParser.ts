// Pure MIDI channel voice message parser.
// Distinguishes Note On (0x90..0x9F, velocity > 0) and Note Off (0x80..0x8F OR
// 0x90..0x9F with velocity === 0, common on Roland/Yamaha pianos).
// Deliberately ignores Control Change (e.g. CC 64 Sustain Pedal) and system messages.

export type ParsedMidiMessage =
  | { type: 'note_on'; midi: number; velocity: number; channel: number }
  | { type: 'note_off'; midi: number; velocity: number; channel: number };

export function parseMidiMessage(data: ArrayLike<number> | null | undefined): ParsedMidiMessage | null {
  if (!data || data.length < 3) return null;

  const status = data[0] ?? 0;
  const note = data[1] ?? 0;
  const velocity = data[2] ?? 0;

  if (note < 0 || note > 127 || velocity < 0 || velocity > 127) {
    return null;
  }

  const command = status & 0xf0;
  const channel = status & 0x0f;

  if (command === 0x90) {
    if (velocity > 0) {
      return { type: 'note_on', midi: note, velocity, channel };
    }
    return { type: 'note_off', midi: note, velocity: 0, channel };
  }

  if (command === 0x80) {
    return { type: 'note_off', midi: note, velocity, channel };
  }

  // Ignore CC (0xB0 including CC 64 sustain pedal), pitch bend, clock, active sensing, etc.
  return null;
}
