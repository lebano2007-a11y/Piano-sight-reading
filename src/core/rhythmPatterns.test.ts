import { describe, expect, it } from 'vitest';
import {
  MELODIC_RHYTHM_PATTERNS_3_4,
  MELODIC_RHYTHM_PATTERNS_4_4,
  RHYTHM_ONLY_ENDING_3_4,
  RHYTHM_ONLY_ENDING_4_4,
  RHYTHM_ONLY_PATTERNS_3_4,
  RHYTHM_ONLY_PATTERNS_4_4,
  generateRhythmMeasures,
  isRestDuration,
  sumPatternBeats,
} from './rhythmPatterns';

function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('rhythmPatterns', () => {
  it('sums to exact measure beats for every 4/4 and 3/4 template', () => {
    for (const p of [...RHYTHM_ONLY_PATTERNS_4_4, ...RHYTHM_ONLY_ENDING_4_4, ...MELODIC_RHYTHM_PATTERNS_4_4]) {
      expect(sumPatternBeats(p)).toBe(4);
    }
    for (const p of [...RHYTHM_ONLY_PATTERNS_3_4, ...RHYTHM_ONLY_ENDING_3_4, ...MELODIC_RHYTHM_PATTERNS_3_4]) {
      expect(sumPatternBeats(p)).toBe(3);
    }
  });

  it('always pairs eighth notes on-beat (never stray single eighth notes)', () => {
    const all = [
      ...RHYTHM_ONLY_PATTERNS_4_4,
      ...RHYTHM_ONLY_ENDING_4_4,
      ...RHYTHM_ONLY_PATTERNS_3_4,
      ...RHYTHM_ONLY_ENDING_3_4,
    ];
    for (const pattern of all) {
      let beat = 0;
      for (let i = 0; i < pattern.length; i++) {
        if (pattern[i] === '8') {
          expect(Number.isInteger(beat)).toBe(true);
          expect(pattern[i + 1]).toBe('8');
          i += 1;
          beat += 1;
        } else {
          beat += pattern[i] === 'w' ? 4 : pattern[i] === 'h' || pattern[i] === 'hr' ? 2 : 1;
        }
      }
    }
  });

  it('generates 4 varied measures starting with a sounding note', () => {
    for (const ts of ['4/4', '3/4'] as const) {
      const expectedBeats = ts === '4/4' ? 4 : 3;
      for (let seed = 1; seed <= 50; seed++) {
        const measures = generateRhythmMeasures(ts, 'rhythm_only', seededRng(seed));
        expect(measures).toHaveLength(4);
        expect(isRestDuration(measures[0]?.[0] ?? 'qr')).toBe(false);
        for (const m of measures) {
          expect(sumPatternBeats(m)).toBe(expectedBeats);
        }
      }
    }
  });
});
