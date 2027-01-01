import { describe, expect, it } from 'vitest';
import type { Exercise, NoteEvent } from '../core/types';
import { initialStatusFor } from '../core/exerciseGenerator';
import {
  computeStats,
  initialPracticeState,
  practiceReducer,
  type PracticeAction,
  type PracticeState,
} from './usePracticeEngine';

const MELODY = [60, 62, 64, 65, 67, 65, 64, 62, 60, 62, 64, 64, 62, 60, 62, 60];

function makeExercise(): Exercise {
  return {
    id: 'ex-test',
    levelId: 'level-2',
    clefMode: 'treble',
    timeSignature: '4/4',
    keySignature: 'C',
    practiceMode: 'wait',
    handPositionHint: '',
    attemptCount: 1,
    measures: [],
    steps: MELODY.map((midi, i) => ({
      id: `s${i}`,
      beatOffset: i,
      durationBeats: 1,
      trebleMidi: [midi],
      bassMidi: [],
      duration: 'q',
      isRest: false,
      isLandmark: midi === 60 || midi === 67,
      status: initialStatusFor(i),
    })),
  };
}

function note(midi: number, timestamp: number): PracticeAction {
  const event: NoteEvent = { midiNotes: [midi], timestamp, isNewAttack: true };
  return { type: 'NOTE_INPUT', event };
}

function run(actions: PracticeAction[], start: PracticeState = initialPracticeState): PracticeState {
  return actions.reduce(practiceReducer, start);
}

const loaded = () => run([{ type: 'LOAD_EXERCISE', exercise: makeExercise() }]);
const statuses = (s: PracticeState) => s.exercise?.steps.map((step) => step.status) ?? [];

describe('practiceReducer', () => {
  it('advances on a correct note and reveals index i+4', () => {
    const s = run([note(60, 1000)], loaded());
    expect(s.currentIndex).toBe(1);
    expect(statuses(s).slice(0, 6)).toEqual(['correct', 'current', 'upcoming', 'upcoming', 'upcoming', 'hidden']);
    expect(s.feedback).toEqual({ kind: 'correct', played: [60], stepIndex: 0 });
  });

  it('marks wrong, stays on the step and counts a mistake', () => {
    const s = run([note(64, 1000)], loaded());
    expect(s.currentIndex).toBe(0);
    expect(statuses(s)[0]).toBe('wrong');
    expect(s.mistakes[0]).toBe(1);
    expect(s.wrongToken).toBe(1);
    expect(s.feedback).toEqual({ kind: 'wrong', played: [64], expected: [60], stepIndex: 0 });
  });

  it('clears the wrong flash only for the latest token', () => {
    const wrongTwice = run([note(64, 1), note(65, 2)], loaded());
    expect(statuses(run([{ type: 'CLEAR_WRONG', token: 1 }], wrongTwice))[0]).toBe('wrong');
    expect(statuses(run([{ type: 'CLEAR_WRONG', token: 2 }], wrongTwice))[0]).toBe('current');
  });

  it('accepts a correct note while the wrong flash is active', () => {
    const s = run([note(64, 1), note(60, 2)], loaded());
    expect(statuses(s)[0]).toBe('correct');
    expect(s.currentIndex).toBe(1);
  });

  it('finishes after the last note and ignores further input', () => {
    const allCorrect = MELODY.map((midi, i) => note(midi, 1000 + i * 500));
    const s = run(allCorrect, loaded());
    expect(s.phase).toBe('finished');
    expect(statuses(s).every((st) => st === 'correct')).toBe(true);
    expect(run([note(99, 99999)], s)).toBe(s);
  });

  it('computes accuracy on first-try notes and seconds per note', () => {
    const actions = [note(64, 900), ...MELODY.map((midi, i) => note(midi, 1000 + i * 500))];
    const stats = computeStats(run(actions, loaded()));
    expect(stats.firstTryCorrect).toBe(15);
    expect(stats.accuracy).toBeCloseTo(15 / 16);
    expect(stats.totalMistakes).toBe(1);
    expect(stats.secondsPerNote).toBeCloseTo(0.5);
  });

  it('allows a single restart (attempt 2) after finishing', () => {
    const finished = run(
      MELODY.map((midi, i) => note(midi, i)),
      loaded(),
    );
    const second = run([{ type: 'RESTART_ATTEMPT' }], finished);
    expect(second.exercise?.attemptCount).toBe(2);
    expect(second.phase).toBe('playing');
    expect(statuses(second)[0]).toBe('current');
    const finishedTwice = run(
      MELODY.map((midi, i) => note(midi, i)),
      second,
    );
    expect(run([{ type: 'RESTART_ATTEMPT' }], finishedTwice)).toBe(finishedTwice);
  });
});
