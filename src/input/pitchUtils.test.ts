import { describe, expect, it } from 'vitest';
import { computeRms, frequencyToMidi, OnsetDetector, StabilityBuffer } from './pitchUtils';

describe('computeRms', () => {
  it('returns 0 for empty or silent buffers', () => {
    expect(computeRms(new Float32Array(0))).toBe(0);
    expect(computeRms(new Float32Array([0, 0, 0, 0]))).toBe(0);
  });

  it('computes exact RMS for constant and alternating signals', () => {
    expect(computeRms(new Float32Array([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5);
    expect(computeRms(new Float32Array([0, 1, 0, -1]))).toBeCloseTo(Math.SQRT1_2);
  });
});

describe('frequencyToMidi', () => {
  it('maps standard piano pitches accurately', () => {
    expect(frequencyToMidi(440)).toBe(69); // A4
    expect(frequencyToMidi(261.63)).toBe(60); // C4
    expect(frequencyToMidi(130.81)).toBe(48); // C3
    expect(frequencyToMidi(523.25)).toBe(72); // C5
  });
});

describe('StabilityBuffer', () => {
  it('requires 3 consecutive identical MIDI frames before reporting stable', () => {
    const buf = new StabilityBuffer(3);
    expect(buf.push(60)).toBeNull();
    expect(buf.push(60)).toBeNull();
    expect(buf.push(60)).toBe(60);
    expect(buf.push(60)).toBe(60);
  });

  it('resets streak on pitch change or null', () => {
    const buf = new StabilityBuffer(3);
    expect(buf.push(60)).toBeNull();
    expect(buf.push(60)).toBeNull();
    expect(buf.push(62)).toBeNull();
    expect(buf.push(62)).toBeNull();
    expect(buf.push(null)).toBeNull();
    expect(buf.push(62)).toBeNull();
    expect(buf.push(62)).toBeNull();
    expect(buf.push(62)).toBe(62);
  });
});

describe('OnsetDetector', () => {
  it('triggers on pitch change and ignores sustained note decay', () => {
    const detector = new OnsetDetector({ noiseGate: 0.015, onsetRatio: 1.45, cooldownMs: 120 });

    // Initial note C4
    expect(detector.process(60, 0.08, 0)).toBe(true);
    // Sustaining & decaying C4: must not re-trigger
    expect(detector.process(60, 0.07, 16)).toBe(false);
    expect(detector.process(60, 0.06, 32)).toBe(false);
    expect(detector.process(60, 0.05, 160)).toBe(false);

    // Change to D4: triggers immediately
    expect(detector.process(62, 0.05, 180)).toBe(true);
  });

  it('re-triggers repeated note on RMS spike after cooldown using 100ms envelope', () => {
    const detector = new OnsetDetector({ noiseGate: 0.015, onsetRatio: 1.45, cooldownMs: 120 });

    expect(detector.process(60, 0.08, 0)).toBe(true);
    // Decay down to 0.03
    expect(detector.process(60, 0.05, 40)).toBe(false);
    expect(detector.process(60, 0.03, 90)).toBe(false);

    // Spike BEFORE cooldown (100ms < 120ms): ignored
    expect(detector.process(60, 0.06, 100)).toBe(false);

    // Decay again, then re-attack AFTER cooldown (160ms >= 120ms):
    // prevRms in last 100ms includes 0.03 -> 0.06 > 0.03 * 1.45 (0.0435) => trigger!
    expect(detector.process(60, 0.06, 160)).toBe(true);

    // Immediate next frame at same level does NOT double-trigger
    expect(detector.process(60, 0.062, 176)).toBe(false);
  });

  it('resets lastActiveMidi after 3 silent frames below noiseGate * 0.6', () => {
    const detector = new OnsetDetector({ noiseGate: 0.02, onsetRatio: 1.45, cooldownMs: 120 });
    // silence threshold = 0.02 * 0.6 = 0.012

    expect(detector.process(60, 0.08, 0)).toBe(true);
    expect(detector.getActiveMidi()).toBe(60);

    // 2 silent frames: still active
    expect(detector.process(null, 0.005, 20)).toBe(false);
    expect(detector.process(null, 0.005, 40)).toBe(false);
    expect(detector.getActiveMidi()).toBe(60);

    // 3rd silent frame: reset!
    expect(detector.process(null, 0.005, 60)).toBe(false);
    expect(detector.getActiveMidi()).toBeNull();

    // Playing same note gently now triggers even without a high ratio vs previous note
    expect(detector.process(60, 0.025, 80)).toBe(true);
  });
});
