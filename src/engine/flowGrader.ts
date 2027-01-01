// Pure grading engine for Flow Mode and Rhythm-Only Mode (single notes, chords,
// 2 hands simultaneously, and rest violations — README_v2 §3.3–3.4 & §4).
import { TOLERANCE_WINDOW_MS, beatToOffsetMs, gradeTimingDelta } from '../audio/metronomeMath';
import type { PracticeMode, PracticeStep, TimingGrade } from '../core/types';
import { expectedNotes } from './usePracticeEngine';

export interface FlowFeedback {
  kind: 'perfect' | 'early' | 'late' | 'miss' | 'rest_violation';
  deltaMs?: number;
  played?: number[];
  expected?: number[];
}

export interface FlowStats {
  totalNotes: number;
  totalRests: number;
  perfectCount: number;
  earlyCount: number;
  lateCount: number;
  missCount: number;
  restCleanCount: number;
  restMissCount: number;
  /** 0..1 pitch accuracy (null in rhythm_only mode where any key is accepted). */
  pitchAccuracy: number | null;
  /** 0..1 weighted rhythm accuracy: (perfect + restClean + 0.5*(early+late)) / totalSlots. */
  rhythmAccuracy: number;
  /** Average timing bias in ms across matched notes (< 0 early, > 0 late). */
  meanTimingDeltaMs: number | null;
}

/** Tracks per-note Note-On arrivals inside ±160ms for multi-note chord steps in Flow Mode. */
export interface PendingChordHit {
  /** Expected MIDI -> signed deltaMs on arrival. */
  hits: Map<number, number>;
  hasWrongNote: boolean;
}

export interface FlowInputResult {
  steps: PracticeStep[];
  changed: boolean;
  feedback: FlowFeedback | null;
}

function stepExpectedMs(step: PracticeStep, bpm: number, originTimeMs: number): number {
  return originTimeMs + beatToOffsetMs(step.beatOffset, bpm);
}

/**
 * Evaluates a note attack in Flow / Rhythm-Only Mode.
 * - Single-note steps & Rhythm-Only grade immediately within ±160ms.
 * - Multi-note chord / 2-hand steps accumulate all target Note-On events inside
 *   ±160ms and compute the chord's delta as the mean across constituent notes (PLAN_v2 #11).
 * - Only marks a rest as `miss` if the input does NOT fall inside any playable
 *   step's ±160ms window (PLAN_v2 #14).
 */
export function applyFlowNoteInput(
  steps: readonly PracticeStep[],
  bpm: number,
  originTimeMs: number,
  playedMidis: readonly number[],
  adjustedInputTimeMs: number,
  practiceMode: PracticeMode,
  pendingChords?: Map<string, PendingChordHit>,
): FlowInputResult {
  let bestIndex = -1;
  let bestAbsDelta = Infinity;
  let bestDelta = 0;

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    if (step.isRest || step.timingGrade !== undefined) continue;
    const delta = adjustedInputTimeMs - stepExpectedMs(step, bpm, originTimeMs);
    const absDelta = Math.abs(delta);
    if (absDelta <= TOLERANCE_WINDOW_MS && absDelta < bestAbsDelta) {
      bestAbsDelta = absDelta;
      bestDelta = delta;
      bestIndex = i;
    }
  }

  if (bestIndex >= 0) {
    const target = steps[bestIndex]!;
    const expected = expectedNotes(target);

    // Multi-note chord / simultaneous 2-hand step in Flow Mode:
    if (practiceMode === 'flow' && expected.length >= 2) {
      const expectedSet = new Set(expected);
      const store = pendingChords ?? new Map<string, PendingChordHit>();
      const entry = store.get(target.id) ?? { hits: new Map<number, number>(), hasWrongNote: false };

      for (const midi of playedMidis) {
        if (expectedSet.has(midi)) {
          if (!entry.hits.has(midi)) {
            entry.hits.set(midi, bestDelta);
          }
        } else {
          entry.hasWrongNote = true;
        }
      }
      store.set(target.id, entry);

      if (entry.hasWrongNote) {
        store.delete(target.id);
        const roundedDelta = Math.round(bestDelta);
        const nextSteps = steps.map((s, idx) =>
          idx === bestIndex
            ? { ...s, status: 'wrong' as const, timingGrade: 'miss' as const, timingDeltaMs: roundedDelta }
            : s,
        );
        return {
          steps: nextSteps,
          changed: true,
          feedback: { kind: 'miss', deltaMs: roundedDelta, played: [...playedMidis], expected },
        };
      }

      if (expected.every((m) => entry.hits.has(m))) {
        let sumDelta = 0;
        for (const m of expected) {
          sumDelta += entry.hits.get(m) ?? 0;
        }
        const meanDelta = sumDelta / expected.length;
        const roundedDelta = Math.round(meanDelta);
        const grade: TimingGrade = gradeTimingDelta(meanDelta);
        store.delete(target.id);

        const nextSteps = steps.map((s, idx) =>
          idx === bestIndex
            ? {
                ...s,
                status: grade === 'miss' ? ('wrong' as const) : ('correct' as const),
                timingGrade: grade,
                timingDeltaMs: roundedDelta,
              }
            : s,
        );
        return {
          steps: nextSteps,
          changed: true,
          feedback: { kind: grade, deltaMs: roundedDelta, played: expected, expected },
        };
      }

      // Partial chord received so far inside ±160ms: wait for remaining chord notes.
      return { steps: [...steps], changed: false, feedback: null };
    }

    // Single-note step or Rhythm-Only mode:
    const pitchOk =
      practiceMode === 'rhythm_only' ||
      (playedMidis.length === 1 && expected.length === 1 && playedMidis[0] === expected[0]);

    const roundedDelta = Math.round(bestDelta);
    const grade: TimingGrade = pitchOk ? gradeTimingDelta(bestDelta) : 'miss';
    const nextSteps = steps.map((s, idx) =>
      idx === bestIndex
        ? {
            ...s,
            status: grade === 'miss' ? ('wrong' as const) : ('correct' as const),
            timingGrade: grade,
            timingDeltaMs: roundedDelta,
          }
        : s,
    );

    return {
      steps: nextSteps,
      changed: true,
      feedback: {
        kind: grade,
        deltaMs: roundedDelta,
        played: [...playedMidis],
        expected,
      },
    };
  }

  // Do not falsely penalise a rest if input falls inside ANY playable step's ±160ms window.
  const nearAnyPlayable = steps.some((step) => {
    if (step.isRest) return false;
    const delta = adjustedInputTimeMs - stepExpectedMs(step, bpm, originTimeMs);
    return Math.abs(delta) <= TOLERANCE_WINDOW_MS;
  });

  if (nearAnyPlayable) {
    return { steps: [...steps], changed: false, feedback: null };
  }

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]!;
    if (!step.isRest || step.timingGrade === 'miss') continue;
    const startMs = stepExpectedMs(step, bpm, originTimeMs);
    const endMs = originTimeMs + beatToOffsetMs(step.beatOffset + step.durationBeats, bpm);
    if (adjustedInputTimeMs >= startMs && adjustedInputTimeMs <= endMs) {
      const nextSteps = steps.map((s, idx) =>
        idx === i ? { ...s, status: 'wrong' as const, timingGrade: 'miss' as const } : s,
      );
      return {
        steps: nextSteps,
        changed: true,
        feedback: { kind: 'rest_violation', played: [...playedMidis] },
      };
    }
  }

  return { steps: [...steps], changed: false, feedback: null };
}

/**
 * Sweeps past ungraded steps whose timing window has expired:
 * - Playable steps (including incomplete chords) past `expectedTime + 160ms` become `miss`.
 * - Unviolated rest steps past their end time become `perfect`.
 */
export function sweepFlowSteps(
  steps: readonly PracticeStep[],
  bpm: number,
  originTimeMs: number,
  nowMs: number,
  pendingChords?: Map<string, PendingChordHit>,
): { steps: PracticeStep[]; changed: boolean } {
  let changed = false;
  const nextSteps = steps.map((step) => {
    if (step.timingGrade !== undefined) return step;

    if (step.isRest) {
      const endMs = originTimeMs + beatToOffsetMs(step.beatOffset + step.durationBeats, bpm);
      if (nowMs > endMs) {
        changed = true;
        return { ...step, timingGrade: 'perfect' as const };
      }
      return step;
    }

    const expectedMs = stepExpectedMs(step, bpm, originTimeMs);
    if (nowMs > expectedMs + TOLERANCE_WINDOW_MS) {
      changed = true;
      pendingChords?.delete(step.id);
      return { ...step, status: 'wrong' as const, timingGrade: 'miss' as const };
    }
    return step;
  });

  return { steps: changed ? nextSteps : [...steps], changed };
}

/** Finalizes any still-ungraded steps when the exercise finishes. */
export function finalizeFlowSteps(steps: readonly PracticeStep[]): PracticeStep[] {
  return steps.map((step) => {
    if (step.timingGrade !== undefined) return step;
    if (step.isRest) {
      return { ...step, timingGrade: 'perfect' as const };
    }
    return { ...step, status: 'wrong' as const, timingGrade: 'miss' as const };
  });
}

/** Computes pitch accuracy, weighted rhythm accuracy, and mean timing bias (PLAN_v2 #15). */
export function computeFlowStats(steps: readonly PracticeStep[], practiceMode: PracticeMode): FlowStats {
  let totalNotes = 0;
  let totalRests = 0;
  let perfectCount = 0;
  let earlyCount = 0;
  let lateCount = 0;
  let missCount = 0;
  let restCleanCount = 0;
  let restMissCount = 0;

  let deltaSum = 0;
  let deltaCount = 0;

  for (const step of steps) {
    if (step.isRest) {
      totalRests += 1;
      if (step.timingGrade === 'miss') {
        restMissCount += 1;
      } else {
        restCleanCount += 1;
      }
      continue;
    }

    totalNotes += 1;
    switch (step.timingGrade) {
      case 'perfect':
        perfectCount += 1;
        break;
      case 'early':
        earlyCount += 1;
        break;
      case 'late':
        lateCount += 1;
        break;
      default:
        missCount += 1;
        break;
    }

    if (
      step.timingDeltaMs !== undefined &&
      (step.timingGrade === 'perfect' || step.timingGrade === 'early' || step.timingGrade === 'late')
    ) {
      deltaSum += step.timingDeltaMs;
      deltaCount += 1;
    }
  }

  const totalSlots = totalNotes + totalRests;
  const matchedPitch = perfectCount + earlyCount + lateCount;
  const pitchAccuracy =
    practiceMode === 'rhythm_only' ? null : totalNotes > 0 ? matchedPitch / totalNotes : 1;
  const rhythmScore = perfectCount + restCleanCount + (earlyCount + lateCount) * 0.5;
  const rhythmAccuracy = totalSlots > 0 ? rhythmScore / totalSlots : 1;
  const meanTimingDeltaMs = deltaCount > 0 ? Math.round(deltaSum / deltaCount) : null;

  return {
    totalNotes,
    totalRests,
    perfectCount,
    earlyCount,
    lateCount,
    missCount,
    restCleanCount,
    restMissCount,
    pitchAccuracy,
    rhythmAccuracy,
    meanTimingDeltaMs,
  };
}
