// Practice engine: Wait Mode state machine with look-ahead, scoring and the
// 2-attempt rule. The pure reducer is exported for unit testing; the hook wires
// it to an InputProvider and to timers.
import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { LOOK_AHEAD } from '../core/curriculum';
import { initialStatusFor } from '../core/exerciseGenerator';
import type { Exercise, InputProvider, NoteEvent, PracticeStep, StepStatus } from '../core/types';

/** Duration of the red "wrong" flash before the note returns to `current`. */
export const WRONG_FLASH_MS = 400;
export const MAX_ATTEMPTS = 2;

export type PracticePhase = 'idle' | 'playing' | 'finished';

export type PracticeFeedback =
  | { kind: 'wrong'; played: number[]; expected: number[]; stepIndex: number }
  | { kind: 'correct'; played: number[]; stepIndex: number };

export interface PracticeState {
  exercise: Exercise | null;
  phase: PracticePhase;
  currentIndex: number;
  /** Number of wrong inputs per step for the current attempt. */
  mistakes: number[];
  /** Timestamp (ms) of the correct input per step, null while not played. */
  correctTimes: (number | null)[];
  feedback: PracticeFeedback | null;
  /** Incremented on each wrong input; used to schedule the flash reset. */
  wrongToken: number;
}

export type PracticeAction =
  | { type: 'LOAD_EXERCISE'; exercise: Exercise }
  | { type: 'NOTE_INPUT'; event: NoteEvent }
  | { type: 'CLEAR_WRONG'; token: number }
  | { type: 'RESTART_ATTEMPT' };

export interface PracticeStats {
  totalSteps: number;
  completedSteps: number;
  firstTryCorrect: number;
  totalMistakes: number;
  /** 0..1, share of steps played correctly on the first try. */
  accuracy: number;
  /** Average seconds per note between the first and last correct note. */
  secondsPerNote: number | null;
}

export const initialPracticeState: PracticeState = {
  exercise: null,
  phase: 'idle',
  currentIndex: 0,
  mistakes: [],
  correctTimes: [],
  feedback: null,
  wrongToken: 0,
};

/** Notes expected by a step (both staves); v2 chords are handled as sets. */
export function expectedNotes(step: PracticeStep): number[] {
  return [...step.trebleMidi, ...step.bassMidi];
}

/** Set equality between played and expected notes (v1: single-note compare). */
export function matchesStep(step: PracticeStep, played: readonly number[]): boolean {
  const expected = new Set(expectedNotes(step));
  const actual = new Set(played);
  if (expected.size !== actual.size) return false;
  for (const midi of expected) {
    if (!actual.has(midi)) return false;
  }
  return true;
}

/** Status of a non-played step given the current cursor position. */
function statusAfterCursor(index: number, currentIndex: number): StepStatus {
  if (index === currentIndex) return 'current';
  return index <= currentIndex + LOOK_AHEAD ? 'upcoming' : 'hidden';
}

function withStatuses(steps: PracticeStep[], currentIndex: number): PracticeStep[] {
  return steps.map((step, index) => {
    const status: StepStatus = index < currentIndex ? 'correct' : statusAfterCursor(index, currentIndex);
    return step.status === status ? step : { ...step, status };
  });
}

function freshAttemptState(exercise: Exercise): PracticeState {
  const steps = exercise.steps.map((step, index) => ({ ...step, status: initialStatusFor(index) }));
  return {
    exercise: { ...exercise, steps },
    phase: steps.length > 0 ? 'playing' : 'finished',
    currentIndex: 0,
    mistakes: steps.map(() => 0),
    correctTimes: steps.map(() => null),
    feedback: null,
    wrongToken: 0,
  };
}

function setStepStatus(exercise: Exercise, index: number, status: StepStatus): Exercise {
  return {
    ...exercise,
    steps: exercise.steps.map((step, i) => (i === index && step.status !== status ? { ...step, status } : step)),
  };
}

export function practiceReducer(state: PracticeState, action: PracticeAction): PracticeState {
  switch (action.type) {
    case 'LOAD_EXERCISE':
      return freshAttemptState(action.exercise);

    case 'RESTART_ATTEMPT': {
      const { exercise } = state;
      if (!exercise || state.phase !== 'finished' || exercise.attemptCount >= MAX_ATTEMPTS) return state;
      return freshAttemptState({ ...exercise, attemptCount: exercise.attemptCount + 1 });
    }

    case 'CLEAR_WRONG': {
      const { exercise } = state;
      if (!exercise || state.phase !== 'playing' || action.token !== state.wrongToken) return state;
      const step = exercise.steps[state.currentIndex];
      if (!step || step.status !== 'wrong') return state;
      return { ...state, exercise: setStepStatus(exercise, state.currentIndex, 'current') };
    }

    case 'NOTE_INPUT': {
      const { exercise } = state;
      if (!exercise || state.phase !== 'playing') return state;
      const index = state.currentIndex;
      const step = exercise.steps[index];
      if (!step) return state;
      const played = action.event.midiNotes;

      if (!matchesStep(step, played)) {
        const mistakes = state.mistakes.map((count, i) => (i === index ? count + 1 : count));
        return {
          ...state,
          exercise: setStepStatus(exercise, index, 'wrong'),
          mistakes,
          feedback: { kind: 'wrong', played, expected: expectedNotes(step), stepIndex: index },
          wrongToken: state.wrongToken + 1,
        };
      }

      const nextIndex = index + 1;
      const correctTimes = state.correctTimes.map((t, i) => (i === index ? action.event.timestamp : t));
      const finished = nextIndex >= exercise.steps.length;
      return {
        ...state,
        exercise: { ...exercise, steps: withStatuses(exercise.steps, nextIndex) },
        phase: finished ? 'finished' : 'playing',
        currentIndex: finished ? index : nextIndex,
        correctTimes,
        feedback: { kind: 'correct', played, stepIndex: index },
      };
    }
  }
}

export function computeStats(state: PracticeState): PracticeStats {
  const totalSteps = state.exercise?.steps.length ?? 0;
  const times = state.correctTimes.filter((t): t is number => t !== null);
  const completedSteps = times.length;
  const firstTryCorrect = state.mistakes.filter((count, i) => count === 0 && state.correctTimes[i] !== null).length;
  const totalMistakes = state.mistakes.reduce((sum, count) => sum + count, 0);
  const first = times[0];
  const last = times[times.length - 1];
  const secondsPerNote =
    first !== undefined && last !== undefined && times.length >= 2 ? (last - first) / (times.length - 1) / 1000 : null;
  return {
    totalSteps,
    completedSteps,
    firstTryCorrect,
    totalMistakes,
    accuracy: totalSteps > 0 ? firstTryCorrect / totalSteps : 0,
    secondsPerNote,
  };
}

export interface PracticeEngine {
  state: PracticeState;
  stats: PracticeStats;
  loadExercise: (exercise: Exercise) => void;
  restartAttempt: () => void;
}

/**
 * Binds the reducer to an input provider. The provider lifecycle (start/stop)
 * is owned by the caller; the engine only subscribes to note attacks.
 */
export function usePracticeEngine(provider: InputProvider | null): PracticeEngine {
  const [state, dispatch] = useReducer(practiceReducer, initialPracticeState);

  useEffect(() => {
    if (!provider) return undefined;
    return provider.onNoteAttack((event) => dispatch({ type: 'NOTE_INPUT', event }));
  }, [provider]);

  // Revert a wrong flash back to `current` after WRONG_FLASH_MS. A newer wrong
  // input (new token) or a new exercise cancels the pending timer.
  const { wrongToken } = state;
  useEffect(() => {
    if (wrongToken === 0) return undefined;
    const timer = window.setTimeout(() => dispatch({ type: 'CLEAR_WRONG', token: wrongToken }), WRONG_FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [wrongToken, state.exercise?.id]);

  const loadExercise = useCallback((exercise: Exercise) => dispatch({ type: 'LOAD_EXERCISE', exercise }), []);
  const restartAttempt = useCallback(() => dispatch({ type: 'RESTART_ATTEMPT' }), []);
  const stats = useMemo(() => computeStats(state), [state]);

  return { state, stats, loadExercise, restartAttempt };
}
