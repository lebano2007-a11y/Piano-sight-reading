// Practice engine: Wait Mode state machine with look-ahead, rest skipping,
// polyphonic chord matching (CHORD_WINDOW_MS + sustainedExpectedMidis), scoring,
// and the 2-attempt rule.
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { LOOK_AHEAD } from '../core/curriculum';
import type { Exercise, InputProvider, NoteEvent, PracticeStep, StepStatus } from '../core/types';
import {
  DEFAULT_CHORD_WINDOW_MS,
  computeSustainedExpectedMidis,
  evaluateChordAttempt,
} from './chordMatcher';

/** Duration of the red "wrong" flash before the note returns to `current`. */
export const WRONG_FLASH_MS = 400;
export const MAX_ATTEMPTS = 2;

export type PracticePhase = 'idle' | 'playing' | 'finished';

export type PracticeFeedback =
  | { kind: 'wrong'; played: number[]; expected: number[]; stepIndex: number }
  | { kind: 'chord_wrong'; missing: number[]; extra: number[]; stepIndex: number }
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
  | { type: 'CHORD_MATCH'; played: number[]; timestamp: number }
  | { type: 'CHORD_MISMATCH'; missing: number[]; extra: number[] }
  | { type: 'CLEAR_WRONG'; token: number }
  | { type: 'RESTART_ATTEMPT' };

export interface PracticeStats {
  totalSteps: number;
  completedSteps: number;
  firstTryCorrect: number;
  totalMistakes: number;
  /** 0..1, share of playable steps played correctly on the first try. */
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

/** Set equality between played and expected notes. */
export function matchesStep(step: PracticeStep, played: readonly number[]): boolean {
  const expected = new Set(expectedNotes(step));
  const actual = new Set(played);
  if (expected.size !== actual.size) return false;
  for (const midi of expected) {
    if (!actual.has(midi)) return false;
  }
  return true;
}

function findNextPlayableIndex(steps: readonly PracticeStep[], fromIndex: number): number {
  for (let i = fromIndex; i < steps.length; i++) {
    if (!steps[i]?.isRest) return i;
  }
  return -1;
}

function findPrevPlayableIndex(steps: readonly PracticeStep[], beforeIndex: number): number {
  for (let i = beforeIndex - 1; i >= 0; i--) {
    if (!steps[i]?.isRest) return i;
  }
  return -1;
}

function withStatuses(steps: PracticeStep[], currentIndex: number): PracticeStep[] {
  let playableAhead = 0;
  return steps.map((step, index) => {
    let status: StepStatus;
    if (step.isRest) {
      status = 'upcoming';
    } else if (currentIndex < 0 || index < currentIndex) {
      status = 'correct';
    } else if (index === currentIndex) {
      status = 'current';
    } else {
      playableAhead += 1;
      status = playableAhead <= LOOK_AHEAD ? 'upcoming' : 'hidden';
    }
    if (step.status === status && step.timingGrade === undefined && step.timingDeltaMs === undefined) {
      return step;
    }
    return { ...step, status, timingGrade: undefined, timingDeltaMs: undefined };
  });
}

function freshAttemptState(exercise: Exercise): PracticeState {
  const firstPlayable = findNextPlayableIndex(exercise.steps, 0);
  const steps = withStatuses(exercise.steps, firstPlayable);
  return {
    exercise: { ...exercise, steps },
    phase: firstPlayable >= 0 ? 'playing' : 'finished',
    currentIndex: Math.max(0, firstPlayable),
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

function advanceCorrectStep(state: PracticeState, played: number[], timestamp: number): PracticeState {
  const { exercise, currentIndex: index } = state;
  if (!exercise) return state;

  const nextPlayable = findNextPlayableIndex(exercise.steps, index + 1);
  const correctTimes = state.correctTimes.map((t, i) => (i === index ? timestamp : t));
  const finished = nextPlayable < 0;
  return {
    ...state,
    exercise: { ...exercise, steps: withStatuses(exercise.steps, nextPlayable) },
    phase: finished ? 'finished' : 'playing',
    currentIndex: finished ? index : nextPlayable,
    correctTimes,
    feedback: { kind: 'correct', played, stepIndex: index },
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

    case 'CHORD_MATCH': {
      if (!state.exercise || state.phase !== 'playing') return state;
      return advanceCorrectStep(state, action.played, action.timestamp);
    }

    case 'CHORD_MISMATCH': {
      const { exercise } = state;
      if (!exercise || state.phase !== 'playing') return state;
      const index = state.currentIndex;
      const mistakes = state.mistakes.map((count, i) => (i === index ? count + 1 : count));
      return {
        ...state,
        exercise: setStepStatus(exercise, index, 'wrong'),
        mistakes,
        feedback: {
          kind: 'chord_wrong',
          missing: action.missing,
          extra: action.extra,
          stepIndex: index,
        },
        wrongToken: state.wrongToken + 1,
      };
    }

    case 'NOTE_INPUT': {
      const { exercise } = state;
      if (!exercise || state.phase !== 'playing') return state;
      const index = state.currentIndex;
      const step = exercise.steps[index];
      if (!step || step.isRest) return state;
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

      return advanceCorrectStep(state, played, action.event.timestamp);
    }
  }
}

export function computeStats(state: PracticeState): PracticeStats {
  const steps = state.exercise?.steps ?? [];
  const totalSteps = steps.filter((s) => !s.isRest).length;
  const times = state.correctTimes.filter((t): t is number => t !== null);
  const completedSteps = times.length;
  const firstTryCorrect = state.mistakes.filter(
    (count, i) => !steps[i]?.isRest && count === 0 && state.correctTimes[i] !== null,
  ).length;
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

export interface PracticeEngineOptions {
  chordWindowMs?: number;
}

export interface PracticeEngine {
  state: PracticeState;
  stats: PracticeStats;
  loadExercise: (exercise: Exercise) => void;
  restartAttempt: () => void;
}

/**
 * Binds the Wait Mode reducer to an InputProvider.
 * - Single-note steps evaluate instantaneously on `onNoteAttack`.
 * - Multi-note steps (chords / 2 hands) accumulate attacks inside `chordWindowMs`
 *   combined with `activeNotes` and `sustainedExpectedMidis`.
 */
export function usePracticeEngine(
  provider: InputProvider | null,
  options: PracticeEngineOptions = {},
): PracticeEngine {
  const [state, dispatch] = useReducer(practiceReducer, initialPracticeState);

  const stateRef = useRef(state);
  stateRef.current = state;

  const chordWindowRef = useRef(options.chordWindowMs ?? DEFAULT_CHORD_WINDOW_MS);
  chordWindowRef.current = options.chordWindowMs ?? DEFAULT_CHORD_WINDOW_MS;

  const recentAttacksRef = useRef<Map<number, number>>(new Map());
  const chordWindowStartRef = useRef<number | null>(null);
  const chordTimerRef = useRef<number | null>(null);

  const clearChordPending = useCallback(() => {
    recentAttacksRef.current.clear();
    chordWindowStartRef.current = null;
    if (chordTimerRef.current !== null) {
      window.clearTimeout(chordTimerRef.current);
      chordTimerRef.current = null;
    }
  }, []);

  // Reset chord accumulator whenever step, exercise, or phase changes.
  useEffect(() => {
    clearChordPending();
  }, [state.exercise?.id, state.currentIndex, state.phase, clearChordPending]);

  useEffect(() => {
    return () => clearChordPending();
  }, [clearChordPending]);

  useEffect(() => {
    if (!provider) return undefined;

    const evaluateCurrentChord = (nowMs: number) => {
      const current = stateRef.current;
      const exercise = current.exercise;
      if (!exercise || current.phase !== 'playing') return null;
      const step = exercise.steps[current.currentIndex];
      if (!step) return null;

      const targetList = expectedNotes(step);
      const targetMidis = new Set(targetList);
      const sustainedMidis = computeSustainedExpectedMidis(exercise.steps, current.currentIndex);
      const prevIdx = findPrevPlayableIndex(exercise.steps, current.currentIndex);
      const previousTargetMidis = new Set(prevIdx >= 0 ? expectedNotes(exercise.steps[prevIdx]!) : []);
      const activeNotes = provider.getActiveNotes?.() ?? new Set<number>();

      const evaluation = evaluateChordAttempt({
        targetMidis,
        sustainedMidis,
        previousTargetMidis,
        activeNotes,
        recentAttacks: recentAttacksRef.current,
        nowMs,
        chordWindowMs: chordWindowRef.current,
      });

      if (evaluation.kind === 'matched') {
        clearChordPending();
        dispatch({ type: 'CHORD_MATCH', played: targetList, timestamp: nowMs });
      }
      return evaluation;
    };

    const unsubAttack = provider.onNoteAttack((event) => {
      const current = stateRef.current;
      const exercise = current.exercise;
      if (!exercise || current.phase !== 'playing') return;
      const step = exercise.steps[current.currentIndex];
      if (!step || step.isRest) return;

      const targetList = expectedNotes(step);
      if (targetList.length <= 1) {
        dispatch({ type: 'NOTE_INPUT', event });
        return;
      }

      // Polyphonic / chord step: accumulate attacks inside CHORD_WINDOW_MS.
      if (chordWindowStartRef.current === null) {
        chordWindowStartRef.current = event.timestamp;
      }
      for (const midi of event.midiNotes) {
        recentAttacksRef.current.set(midi, event.timestamp);
      }

      const evaluation = evaluateCurrentChord(event.timestamp);
      if (evaluation?.kind === 'matched') return;

      if (chordTimerRef.current === null) {
        const startedAt = chordWindowStartRef.current;
        const windowMs = chordWindowRef.current;
        chordTimerRef.current = window.setTimeout(() => {
          chordTimerRef.current = null;
          // Cap evaluation timestamp to `startedAt + windowMs` so Windows setTimeout jitter
          // (~10–15ms late wake-up) never falsely expires the earliest key pressed at t = 0.
          const evalNow = Math.min(performance.now(), startedAt + windowMs);
          const finalEval = evaluateCurrentChord(evalNow);
          if (finalEval && finalEval.kind === 'mismatch') {
            recentAttacksRef.current.clear();
            chordWindowStartRef.current = null;
            dispatch({
              type: 'CHORD_MISMATCH',
              missing: finalEval.missing,
              extra: finalEval.extra,
            });
          }
        }, windowMs);
      }
    });

    // If a player releases an accidental extra key before CHORD_WINDOW_MS expires, re-check immediately.
    const unsubRelease = provider.onNoteRelease?.(() => {
      if (chordTimerRef.current !== null) {
        evaluateCurrentChord(performance.now());
      }
    });

    return () => {
      unsubAttack();
      unsubRelease?.();
      clearChordPending();
    };
  }, [provider, clearChordPending]);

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
