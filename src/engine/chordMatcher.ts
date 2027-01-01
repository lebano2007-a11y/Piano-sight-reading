// Pure polyphonic chord & sustained-voice matcher for Wait Mode (README_v2 §4, PLAN_v2 #10).
import type { PracticeStep } from '../core/types';

export const DEFAULT_CHORD_WINDOW_MS = 120;
export const MIN_CHORD_WINDOW_MS = 80;
export const MAX_CHORD_WINDOW_MS = 300;

export type ChordEvaluation =
  | { kind: 'matched' }
  | { kind: 'mismatch'; missing: number[]; extra: number[] };

/**
 * Returns the set of MIDI notes from earlier steps whose sounding duration
 * overlaps `steps[currentIndex].beatOffset` (e.g. a left-hand half/whole chord
 * held while the right hand plays subsequent melody notes).
 */
export function computeSustainedExpectedMidis(
  steps: readonly PracticeStep[],
  currentIndex: number,
): Set<number> {
  const sustained = new Set<number>();
  const current = steps[currentIndex];
  if (!current) return sustained;

  const currentBeat = current.beatOffset;
  for (let i = 0; i < currentIndex; i++) {
    const prev = steps[i]!;
    if (prev.isRest) continue;

    if (prev.trebleMidi.length > 0) {
      const endBeat = prev.beatOffset + (prev.trebleDurationBeats ?? prev.durationBeats);
      if (endBeat > currentBeat) {
        for (const midi of prev.trebleMidi) sustained.add(midi);
      }
    }
    if (prev.bassMidi.length > 0) {
      const endBeat = prev.beatOffset + (prev.bassDurationBeats ?? prev.durationBeats);
      if (endBeat > currentBeat) {
        for (const midi of prev.bassMidi) sustained.add(midi);
      }
    }
  }
  return sustained;
}

function setsEqual(a: ReadonlySet<number>, b: ReadonlySet<number>): boolean {
  if (a.size !== b.size) return false;
  for (const val of a) {
    if (!b.has(val)) return false;
  }
  return true;
}

export interface EvaluateChordParams {
  targetMidis: ReadonlySet<number>;
  sustainedMidis: ReadonlySet<number>;
  previousTargetMidis: ReadonlySet<number>;
  activeNotes: ReadonlySet<number>;
  /** Fresh Note-On MIDI notes recorded since entering this step within CHORD_WINDOW_MS. */
  recentAttacks: ReadonlyMap<number, number>;
  nowMs: number;
  chordWindowMs: number;
}

/**
 * Evaluates whether the player's current physical keys + fresh attacks satisfy
 * a multi-note target step in Wait Mode without falsely penalising sustained
 * notes from earlier voices or brief legato overlap.
 */
export function evaluateChordAttempt({
  targetMidis,
  sustainedMidis,
  previousTargetMidis,
  activeNotes,
  recentAttacks,
  nowMs,
  chordWindowMs,
}: EvaluateChordParams): ChordEvaluation {
  const freshSet = new Set<number>();
  for (const [midi, ts] of recentAttacks.entries()) {
    if (nowMs - ts <= chordWindowMs) {
      freshSet.add(midi);
    }
  }

  // Repeated identical chord requires fresh attacks so holding from the previous step can't auto-pass.
  const isRepeatedChord = setsEqual(targetMidis, previousTargetMidis);

  const missing: number[] = [];
  for (const midi of targetMidis) {
    const present = isRepeatedChord ? freshSet.has(midi) : freshSet.has(midi) || activeNotes.has(midi);
    if (!present) {
      missing.push(midi);
    }
  }

  // Extra wrong notes:
  // 1) Any freshly attacked note on this step that is NOT in targetMidis
  // 2) Any held note in activeNotes not in targetMidis, not legitimately sustained, and not brief legato carryover
  const extraSet = new Set<number>();
  for (const midi of freshSet) {
    if (!targetMidis.has(midi)) {
      extraSet.add(midi);
    }
  }
  for (const midi of activeNotes) {
    if (!targetMidis.has(midi) && !sustainedMidis.has(midi) && !previousTargetMidis.has(midi)) {
      extraSet.add(midi);
    }
  }

  missing.sort((a, b) => a - b);
  const extra = Array.from(extraSet).sort((a, b) => a - b);

  if (missing.length === 0 && extra.length === 0 && freshSet.size > 0) {
    return { kind: 'matched' };
  }
  return { kind: 'mismatch', missing, extra };
}
