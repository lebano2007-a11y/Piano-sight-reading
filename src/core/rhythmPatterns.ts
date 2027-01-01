// Curated beginner-friendly rhythm measure templates for 4/4 and 3/4 time.
// Eighth notes always appear in on-beat pairs (`8 + 8` = 1 beat) so VexFlow beams
// stay clean and learners are never hit with awkward off-beat syncopation.
import type { NoteDuration, TimeSignature } from './types';

export const DURATION_BEATS: Readonly<Record<NoteDuration, number>> = {
  w: 4,
  h: 2,
  q: 1,
  '8': 0.5,
  wr: 4,
  hr: 2,
  qr: 1,
};

export function isRestDuration(duration: NoteDuration): boolean {
  return duration === 'wr' || duration === 'hr' || duration === 'qr';
}

export function sumPatternBeats(pattern: readonly NoteDuration[]): number {
  return pattern.reduce((sum, d) => sum + DURATION_BEATS[d], 0);
}

/** Rhythm-only measure patterns (Level 7: quarters, halves, paired eighths, rests, ending whole). */
export const RHYTHM_ONLY_PATTERNS_4_4: readonly (readonly NoteDuration[])[] = [
  ['q', 'q', 'q', 'q'],
  ['h', 'q', 'q'],
  ['q', 'q', 'h'],
  ['h', 'h'],
  ['q', '8', '8', 'q', 'q'],
  ['q', 'q', '8', '8', 'q'],
  ['8', '8', 'q', 'h'],
  ['h', '8', '8', 'q'],
  ['8', '8', 'q', '8', '8', 'q'],
  ['q', 'qr', 'q', 'q'],
  ['q', 'q', 'qr', 'q'],
  ['h', 'qr', 'q'],
  ['q', 'qr', '8', '8', 'q'],
  ['8', '8', 'qr', 'h'],
  ['h', 'hr'],
];

/** Ending measure patterns for 4/4 (includes whole note for natural cadence). */
export const RHYTHM_ONLY_ENDING_4_4: readonly (readonly NoteDuration[])[] = [
  ['h', 'h'],
  ['q', 'q', 'h'],
  ['8', '8', 'q', 'h'],
  ['w'],
];

export const RHYTHM_ONLY_PATTERNS_3_4: readonly (readonly NoteDuration[])[] = [
  ['q', 'q', 'q'],
  ['h', 'q'],
  ['q', 'h'],
  ['q', '8', '8', 'q'],
  ['8', '8', 'q', 'q'],
  ['q', 'q', '8', '8'],
  ['8', '8', 'h'],
  ['q', 'qr', 'q'],
  ['h', 'qr'],
  ['8', '8', 'qr', 'q'],
];

export const RHYTHM_ONLY_ENDING_3_4: readonly (readonly NoteDuration[])[] = [
  ['q', 'h'],
  ['h', 'qr'],
  ['8', '8', 'h'],
];

/** Melodic rhythm patterns for Level 8 (quarters, halves, quarter rests — no eighth notes). */
export const MELODIC_RHYTHM_PATTERNS_4_4: readonly (readonly NoteDuration[])[] = [
  ['q', 'q', 'q', 'q'],
  ['h', 'q', 'q'],
  ['q', 'q', 'h'],
  ['h', 'h'],
  ['q', 'qr', 'q', 'q'],
  ['q', 'q', 'qr', 'q'],
  ['h', 'qr', 'q'],
];

export const MELODIC_RHYTHM_PATTERNS_3_4: readonly (readonly NoteDuration[])[] = [
  ['q', 'q', 'q'],
  ['h', 'q'],
  ['q', 'h'],
  ['q', 'qr', 'q'],
  ['h', 'qr'],
];

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index] as T;
}

/**
 * Generates 4 varied measure rhythm patterns for a given time signature.
 * - Measure 0 always begins with a sounding note (never a rest on beat 1).
 * - Avoids repeating the exact same pattern in adjacent measures.
 * - Guarantees at least one interesting figure (eighth pair or rest) in rhythm_only mode.
 */
export function generateRhythmMeasures(
  timeSignature: TimeSignature,
  kind: 'rhythm_only' | 'melodic',
  rng: () => number,
  measureCount = 4,
): NoteDuration[][] {
  const bodyPool =
    kind === 'rhythm_only'
      ? timeSignature === '4/4'
        ? RHYTHM_ONLY_PATTERNS_4_4
        : RHYTHM_ONLY_PATTERNS_3_4
      : timeSignature === '4/4'
        ? MELODIC_RHYTHM_PATTERNS_4_4
        : MELODIC_RHYTHM_PATTERNS_3_4;

  const endingPool =
    kind === 'rhythm_only'
      ? timeSignature === '4/4'
        ? RHYTHM_ONLY_ENDING_4_4
        : RHYTHM_ONLY_ENDING_3_4
      : bodyPool;

  const measures: NoteDuration[][] = [];
  let prevKey = '';

  for (let m = 0; m < measureCount; m++) {
    const isLast = m === measureCount - 1;
    let pool = isLast ? endingPool : bodyPool;
    if (m === 0) {
      pool = pool.filter((p) => !isRestDuration(p[0] as NoteDuration));
    }
    const nonRepeating = pool.filter((p) => p.join(',') !== prevKey);
    const chosen = pickRandom(nonRepeating.length > 0 ? nonRepeating : pool, rng);
    measures.push([...chosen]);
    prevKey = chosen.join(',');
  }

  // Ensure rhythm exercises include variety (eighths/rests in rhythm_only, halves/rests in melodic).
  if (kind === 'rhythm_only') {
    const hasEighthOrRest = measures.some((m) => m.some((d) => d === '8' || isRestDuration(d)));
    if (!hasEighthOrRest && measureCount >= 2) {
      const richPool = bodyPool.filter((p) => p.some((d) => d === '8' || isRestDuration(d)));
      if (richPool.length > 0) {
        measures[1] = [...pickRandom(richPool, rng)];
      }
    }
  } else if (kind === 'melodic') {
    const hasHalfOrRest = measures.some((m) => m.some((d) => d === 'h' || isRestDuration(d)));
    if (!hasHalfOrRest && measureCount >= 2) {
      const richPool = bodyPool.filter((p) => p.some((d) => d === 'h' || isRestDuration(d)));
      if (richPool.length > 0) {
        measures[1] = [...pickRandom(richPool, rng)];
      }
    }
  }

  return measures;
}
