import { describe, expect, it } from 'vitest';
import { parseMidiMessage } from './midiParser';

describe('parseMidiMessage', () => {
  it('parses Note On across MIDI channels (0x90..0x9F, velocity > 0)', () => {
    expect(parseMidiMessage(new Uint8Array([0x90, 60, 100]))).toEqual({
      type: 'note_on',
      midi: 60,
      velocity: 100,
      channel: 0,
    });
    expect(parseMidiMessage(new Uint8Array([0x95, 47, 1]))).toEqual({
      type: 'note_on',
      midi: 47,
      velocity: 1,
      channel: 5,
    });
  });

  it('parses standard Note Off (0x80..0x8F)', () => {
    expect(parseMidiMessage(new Uint8Array([0x80, 60, 64]))).toEqual({
      type: 'note_off',
      midi: 60,
      velocity: 64,
      channel: 0,
    });
    expect(parseMidiMessage(new Uint8Array([0x8f, 72, 0]))).toEqual({
      type: 'note_off',
      midi: 72,
      velocity: 0,
      channel: 15,
    });
  });

  it('treats Note On with velocity 0 as Note Off (Roland/Yamaha keyboards)', () => {
    expect(parseMidiMessage(new Uint8Array([0x90, 60, 0]))).toEqual({
      type: 'note_off',
      midi: 60,
      velocity: 0,
      channel: 0,
    });
    expect(parseMidiMessage(new Uint8Array([0x92, 48, 0]))).toEqual({
      type: 'note_off',
      midi: 48,
      velocity: 0,
      channel: 2,
    });
  });

  it('ignores Sustain Pedal (CC 64), other CC, active sensing and short packets', () => {
    expect(parseMidiMessage(new Uint8Array([0xb0, 64, 127]))).toBeNull(); // sustain down
    expect(parseMidiMessage(new Uint8Array([0xb0, 64, 0]))).toBeNull(); // sustain up
    expect(parseMidiMessage(new Uint8Array([0xe0, 0, 64]))).toBeNull(); // pitch bend
    expect(parseMidiMessage(new Uint8Array([0xfe]))).toBeNull(); // active sensing
    expect(parseMidiMessage(new Uint8Array([0xf8]))).toBeNull(); // timing clock
    expect(parseMidiMessage(null)).toBeNull();
  });
});
