// Pure rhythm & timing math shared by MetronomeEngine and flowGrader.
import type { TimeSignature, TimingGrade } from '../core/types';

export const MIN_BPM = 40;
export const MAX_BPM = 120;
export const DEFAULT_BPM = 55;

/** Timing tolerance windows specified in README_v2.md §3.3. */
export const PERFECT_WINDOW_MS = 75;
export const TOLERANCE_WINDOW_MS = 160;

/** Default latency compensation for Audio (Mic/Line-in) in Flow Mode (PLAN_v2 #14). */
export const DEFAULT_AUDIO_LATENCY_OFFSET_MS = -50;
export const MIN_AUDIO_LATENCY_OFFSET_MS = -150;
export const MAX_AUDIO_LATENCY_OFFSET_MS = 50;

export function beatsPerMeasureFor(timeSignature: TimeSignature): number {
  return timeSignature === '3/4' ? 3 : 4;
}

export function totalExerciseBeats(timeSignature: TimeSignature, measureCount = 4): number {
  return beatsPerMeasureFor(timeSignature) * measureCount;
}

export function beatDurationMs(bpm: number): number {
  return 60000 / bpm;
}

export function beatToOffsetMs(beatOffset: number, bpm: number): number {
  return beatOffset * beatDurationMs(bpm);
}

export function msToBeat(elapsedMs: number, bpm: number): number {
  return elapsedMs / beatDurationMs(bpm);
}

/**
 * Classifies timing delta (`actualTimeMs - expectedTimeMs`) into
 * `perfect` (<= 75ms), `early` (-160..-75ms), `late` (75..160ms), or `miss`.
 */
export function gradeTimingDelta(deltaMs: number): TimingGrade {
  const abs = Math.abs(deltaMs);
  if (abs <= PERFECT_WINDOW_MS) return 'perfect';
  if (abs <= TOLERANCE_WINDOW_MS) return deltaMs < 0 ? 'early' : 'late';
  return 'miss';
}
