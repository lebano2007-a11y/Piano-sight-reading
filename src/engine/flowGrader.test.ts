import { describe, expect, it } from 'vitest';
import type { PracticeStep } from '../core/types';
import {
  applyFlowNoteInput,
  computeFlowStats,
  finalizeFlowSteps,
  sweepFlowSteps,
  type PendingChordHit,
} from './flowGrader';

function makeRhythmSteps(): PracticeStep[] {
  // 60 BPM -> 1 beat = 1000ms
  // Beat 0: q (note), Beat 1: qr (rest), Beat 2: q (note), Beat 3: 8 + 8 (notes at 3.0 & 3.5)
  return [
    {
      id: 's0',
      beatOffset: 0,
      durationBeats: 1,
      trebleMidi: [60],
      bassMidi: [],
      duration: 'q',
      isRest: false,
      isLandmark: false,
      status: 'upcoming',
    },
    {
      id: 's1',
      beatOffset: 1,
      durationBeats: 1,
      trebleMidi: [],
      bassMidi: [],
      duration: 'qr',
      isRest: true,
      isLandmark: false,
      status: 'upcoming',
    },
    {
      id: 's2',
      beatOffset: 2,
      durationBeats: 1,
      trebleMidi: [60],
      bassMidi: [],
      duration: 'q',
      isRest: false,
      isLandmark: false,
      status: 'upcoming',
    },
    {
      id: 's3',
      beatOffset: 3,
      durationBeats: 0.5,
      trebleMidi: [60],
      bassMidi: [],
      duration: '8',
      isRest: false,
      isLandmark: false,
      status: 'upcoming',
    },
    {
      id: 's4',
      beatOffset: 3.5,
      durationBeats: 0.5,
      trebleMidi: [60],
      bassMidi: [],
      duration: '8',
      isRest: false,
      isLandmark: false,
      status: 'upcoming',
    },
  ];
}

describe('flowGrader', () => {
  const origin = 10_000;
  const bpm = 60; // 1 beat = 1000ms

  it('grades perfect, early and late hits accepting any pitch in rhythm_only mode', () => {
    let steps = makeRhythmSteps();

    // Beat 0 hit at +30ms with random MIDI 72 -> perfect
    let res = applyFlowNoteInput(steps, bpm, origin, [72], origin + 30, 'rhythm_only');
    steps = res.steps;
    expect(steps[0]?.timingGrade).toBe('perfect');
    expect(steps[0]?.timingDeltaMs).toBe(30);

    // Beat 2 hit at -110ms (1890ms, inside rest beat 1..2!) -> must match beat 2 as early, NOT violate rest s1!
    res = applyFlowNoteInput(steps, bpm, origin, [48], origin + 1890, 'rhythm_only');
    steps = res.steps;
    expect(steps[2]?.timingGrade).toBe('early');
    expect(steps[2]?.timingDeltaMs).toBe(-110);
    expect(steps[1]?.timingGrade).toBeUndefined();

    // Beat 3.0 hit at +100ms -> late
    res = applyFlowNoteInput(steps, bpm, origin, [64], origin + 3100, 'rhythm_only');
    steps = res.steps;
    expect(steps[3]?.timingGrade).toBe('late');
    expect(steps[3]?.timingDeltaMs).toBe(100);
  });

  it('penalizes a hit strictly inside a rest outside adjacent note windows', () => {
    const steps = makeRhythmSteps();
    // Beat 1.5 (1500ms) is 500ms away from beat 0 and 500ms away from beat 2 -> rest violation!
    const res = applyFlowNoteInput(steps, bpm, origin, [60], origin + 1500, 'rhythm_only');
    expect(res.changed).toBe(true);
    expect(res.feedback?.kind).toBe('rest_violation');
    expect(res.steps[1]?.timingGrade).toBe('miss');
    expect(res.steps[1]?.status).toBe('wrong');
  });

  it('sweeps missed notes after +160ms and marks clean rests', () => {
    const steps = makeRhythmSteps();
    const swept = sweepFlowSteps(steps, bpm, origin, origin + 2050);
    expect(swept.changed).toBe(true);
    expect(swept.steps[0]?.timingGrade).toBe('miss'); // beat 0 expired at 160ms
    expect(swept.steps[1]?.timingGrade).toBe('perfect'); // rest beat 1..2 ended cleanly at 2000ms
    expect(swept.steps[2]?.timingGrade).toBeUndefined(); // beat 2 still inside window (2050 < 2160)
  });

  it('computes weighted rhythm accuracy and timing bias accurately', () => {
    let steps = makeRhythmSteps();
    // s0: perfect (+20), s1: clean rest, s2: early (-100), s3: late (+110), s4: miss
    steps = applyFlowNoteInput(steps, bpm, origin, [60], origin + 20, 'rhythm_only').steps;
    steps = applyFlowNoteInput(steps, bpm, origin, [60], origin + 1900, 'rhythm_only').steps;
    steps = applyFlowNoteInput(steps, bpm, origin, [60], origin + 3110, 'rhythm_only').steps;
    steps = finalizeFlowSteps(steps);

    const stats = computeFlowStats(steps, 'rhythm_only');
    expect(stats.pitchAccuracy).toBeNull();
    expect(stats.perfectCount).toBe(1);
    expect(stats.earlyCount).toBe(1);
    expect(stats.lateCount).toBe(1);
    expect(stats.missCount).toBe(1);
    expect(stats.restCleanCount).toBe(1);
    expect(stats.restMissCount).toBe(0);
    // (1 perfect + 1 clean rest + 0.5 * 2 early/late) / 5 slots = 3 / 5 = 0.6
    expect(stats.rhythmAccuracy).toBeCloseTo(0.6);
    // mean delta of (+20, -100, +110) = +10ms
    expect(stats.meanTimingDeltaMs).toBe(10);
  });

  it('requires exact pitch in melodic flow mode and computes pitchAccuracy', () => {
    let steps: PracticeStep[] = [
      {
        id: 'm0',
        beatOffset: 0,
        durationBeats: 1,
        trebleMidi: [60], // C4
        bassMidi: [],
        duration: 'q',
        isRest: false,
        isLandmark: true,
        status: 'upcoming',
      },
      {
        id: 'm1',
        beatOffset: 1,
        durationBeats: 1,
        trebleMidi: [62], // D4
        bassMidi: [],
        duration: 'q',
        isRest: false,
        isLandmark: false,
        status: 'upcoming',
      },
      {
        id: 'm2',
        beatOffset: 2,
        durationBeats: 2,
        trebleMidi: [64], // E4
        bassMidi: [],
        duration: 'h',
        isRest: false,
        isLandmark: false,
        status: 'upcoming',
      },
    ];

    // m0: right pitch C4, perfect timing (+10ms)
    steps = applyFlowNoteInput(steps, bpm, origin, [60], origin + 10, 'flow').steps;
    // m1: WRONG pitch E4 instead of D4 even at 0ms -> miss!
    const wrongRes = applyFlowNoteInput(steps, bpm, origin, [64], origin + 1000, 'flow');
    steps = wrongRes.steps;
    expect(wrongRes.feedback?.kind).toBe('miss');
    expect(wrongRes.feedback?.played).toEqual([64]);
    expect(wrongRes.feedback?.expected).toEqual([62]);
    expect(steps[1]?.timingGrade).toBe('miss');
    // m2: right pitch E4, slightly late (+100ms)
    steps = applyFlowNoteInput(steps, bpm, origin, [64], origin + 2100, 'flow').steps;

    const stats = computeFlowStats(steps, 'flow');
    expect(stats.pitchAccuracy).toBeCloseTo(2 / 3);
    expect(stats.rhythmAccuracy).toBeCloseTo((1 + 0.5) / 3);
    expect(stats.meanTimingDeltaMs).toBe(55); // (10 + 100) / 2
  });

  it('accumulates chord Note-On attacks in Flow Mode and grades by mean delta', () => {
    let steps: PracticeStep[] = [
      {
        id: 'c0',
        beatOffset: 0,
        durationBeats: 2,
        trebleMidi: [64], // E4
        bassMidi: [48, 52, 55], // C3-E3-G3
        duration: 'h',
        isRest: false,
        isLandmark: false,
        status: 'upcoming',
      },
      {
        id: 'c1',
        beatOffset: 2,
        durationBeats: 2,
        trebleMidi: [],
        bassMidi: [47, 53, 55], // G7
        duration: 'h',
        isRest: false,
        isLandmark: false,
        status: 'upcoming',
      },
    ];
    const pending = new Map<string, PendingChordHit>();

    // Step c0: 4 notes arrive slightly rolled around beat 0: -20, 0, +10, +50 -> mean = +10ms (perfect!)
    let res = applyFlowNoteInput(steps, bpm, origin, [48], origin - 20, 'flow', pending);
    expect(res.changed).toBe(false);
    res = applyFlowNoteInput(steps, bpm, origin, [52], origin, 'flow', pending);
    expect(res.changed).toBe(false);
    res = applyFlowNoteInput(steps, bpm, origin, [55], origin + 10, 'flow', pending);
    expect(res.changed).toBe(false);
    res = applyFlowNoteInput(steps, bpm, origin, [64], origin + 50, 'flow', pending);
    steps = res.steps;
    expect(res.changed).toBe(true);
    expect(steps[0]?.timingGrade).toBe('perfect');
    expect(steps[0]?.timingDeltaMs).toBe(10);

    // Step c1: only 2 of 3 notes played before window expires -> swept as miss!
    res = applyFlowNoteInput(steps, bpm, origin, [47], origin + 2000, 'flow', pending);
    res = applyFlowNoteInput(steps, bpm, origin, [53], origin + 2020, 'flow', pending);
    expect(res.changed).toBe(false);
    const swept = sweepFlowSteps(steps, bpm, origin, origin + 2200, pending);
    expect(swept.changed).toBe(true);
    expect(swept.steps[1]?.timingGrade).toBe('miss');
  });
});
