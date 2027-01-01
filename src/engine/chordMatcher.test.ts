import { describe, expect, it } from 'vitest';
import type { PracticeStep } from '../core/types';
import { computeSustainedExpectedMidis, evaluateChordAttempt } from './chordMatcher';

describe('computeSustainedExpectedMidis', () => {
  it('tracks left-hand half-note chords still sustaining during right-hand quarter steps', () => {
    const steps: PracticeStep[] = [
      {
        id: 's0',
        beatOffset: 0,
        durationBeats: 1,
        trebleMidi: [64], // E4 (q)
        bassMidi: [48, 52, 55], // C3-E3-G3 (h = 2 beats)
        trebleDurationBeats: 1,
        bassDurationBeats: 2,
        duration: 'q',
        isRest: false,
        isLandmark: false,
        status: 'correct',
      },
      {
        id: 's1',
        beatOffset: 1,
        durationBeats: 1,
        trebleMidi: [65], // F4 (q)
        bassMidi: [],
        trebleDurationBeats: 1,
        duration: 'q',
        isRest: false,
        isLandmark: false,
        status: 'current',
      },
      {
        id: 's2',
        beatOffset: 2,
        durationBeats: 2,
        trebleMidi: [67], // G4 (h)
        bassMidi: [48, 53, 57], // F/C (h)
        trebleDurationBeats: 2,
        bassDurationBeats: 2,
        duration: 'h',
        isRest: false,
        isLandmark: true,
        status: 'upcoming',
      },
    ];

    // At beat 1, bass chord (0..2) is still sustaining, treble E4 (0..1) ended.
    expect(Array.from(computeSustainedExpectedMidis(steps, 1)).sort((a, b) => a - b)).toEqual([48, 52, 55]);
    // At beat 2, both previous attacks have ended.
    expect(computeSustainedExpectedMidis(steps, 2).size).toBe(0);
  });
});

describe('evaluateChordAttempt', () => {
  const cChord = new Set([48, 52, 55]);

  it('matches immediately when all chord tones are rolled within CHORD_WINDOW_MS', () => {
    const recent = new Map<number, number>([
      [48, 1000],
      [52, 1030],
      [55, 1060],
    ]);
    const res = evaluateChordAttempt({
      targetMidis: cChord,
      sustainedMidis: new Set(),
      previousTargetMidis: new Set(),
      activeNotes: new Set([48, 52, 55]),
      recentAttacks: recent,
      nowMs: 1060,
      chordWindowMs: 120,
    });
    expect(res).toEqual({ kind: 'matched' });
  });

  it('reports missing and extra notes accurately', () => {
    const recent = new Map<number, number>([
      [48, 1000],
      [52, 1020],
      [53, 1040], // wrong F3 instead of G3 (55)
    ]);
    const res = evaluateChordAttempt({
      targetMidis: cChord,
      sustainedMidis: new Set(),
      previousTargetMidis: new Set(),
      activeNotes: new Set([48, 52, 53]),
      recentAttacks: recent,
      nowMs: 1100,
      chordWindowMs: 120,
    });
    expect(res).toEqual({ kind: 'mismatch', missing: [55], extra: [53] });
  });

  it('does not penalise legitimately sustained notes from earlier voices', () => {
    const target = new Set([64, 67]);
    const sustained = new Set([48, 52, 55]);
    const res = evaluateChordAttempt({
      targetMidis: target,
      sustainedMidis: sustained,
      previousTargetMidis: new Set(),
      activeNotes: new Set([48, 52, 55, 64, 67]),
      recentAttacks: new Map([
        [64, 2000],
        [67, 2020],
      ]),
      nowMs: 2020,
      chordWindowMs: 120,
    });
    expect(res).toEqual({ kind: 'matched' });
  });

  it('requires fresh Note-On attacks for a repeated identical chord', () => {
    // Still holding C3-E3-G3 from previous step with no fresh attacks -> must NOT match!
    const res = evaluateChordAttempt({
      targetMidis: cChord,
      sustainedMidis: new Set(),
      previousTargetMidis: cChord,
      activeNotes: new Set([48, 52, 55]),
      recentAttacks: new Map([[48, 3000]]), // only re-struck C3, not E3/G3
      nowMs: 3050,
      chordWindowMs: 120,
    });
    expect(res).toEqual({ kind: 'mismatch', missing: [52, 55], extra: [] });
  });

  it('allows rolling 4-note 2-hand chord even if early keys are lifted to avoid laptop 3-key ghosting', () => {
    const fourNotes = new Set([48, 52, 55, 64]);
    // LH chord rolled at t=0..20ms then released so laptop accepts RH key at t=180ms within 250ms window
    const recent = new Map<number, number>([
      [48, 1000],
      [52, 1010],
      [55, 1020],
      [64, 1180],
    ]);
    const res = evaluateChordAttempt({
      targetMidis: fourNotes,
      sustainedMidis: new Set(),
      previousTargetMidis: new Set(),
      activeNotes: new Set([64]),
      recentAttacks: recent,
      nowMs: 1180,
      chordWindowMs: 250,
    });
    expect(res).toEqual({ kind: 'matched' });
  });
});
