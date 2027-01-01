// Flow Mode & Rhythm-Only Mode practice hook backed by Web Audio MetronomeEngine,
// supporting the optional 30-second pre-play scan countdown ("30 giây quét bài").
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MetronomeEngine } from '../audio/MetronomeEngine';
import { totalExerciseBeats } from '../audio/metronomeMath';
import type { Exercise, InputProvider, PracticeStep } from '../core/types';
import { MAX_ATTEMPTS } from './usePracticeEngine';
import {
  applyFlowNoteInput,
  computeFlowStats,
  finalizeFlowSteps,
  sweepFlowSteps,
  type FlowFeedback,
  type FlowStats,
  type PendingChordHit,
} from './flowGrader';

export const SCAN_DURATION_SEC = 30;

export type FlowPhase = 'idle' | 'ready' | 'scanning' | 'count_in' | 'playing' | 'finished';

export interface UseFlowEngineOptions {
  provider: InputProvider | null;
  active: boolean;
  bpm: number;
  latencyOffsetMs: number;
  scanEnabled: boolean;
}

export interface FlowEngine {
  exercise: Exercise | null;
  phase: FlowPhase;
  countInBeat: number | null;
  scanRemainingSec: number | null;
  feedback: FlowFeedback | null;
  stats: FlowStats;
  loadExercise: (exercise: Exercise) => void;
  start: () => void;
  skipScan: () => void;
  stop: () => void;
  restartAttempt: () => void;
  /** Returns current fractional beat from Audio Clock (called at 60fps by PlayheadOverlay). */
  getCurrentBeat: () => number;
}

function resetExerciseSteps(exercise: Exercise): Exercise {
  return {
    ...exercise,
    steps: exercise.steps.map((s) => ({
      ...s,
      status: 'upcoming',
      timingGrade: undefined,
      timingDeltaMs: undefined,
    })),
  };
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function useFlowEngine({
  provider,
  active,
  bpm,
  latencyOffsetMs,
  scanEnabled,
}: UseFlowEngineOptions): FlowEngine {
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [phase, setPhase] = useState<FlowPhase>('idle');
  const [countInBeat, setCountInBeat] = useState<number | null>(null);
  const [scanRemainingSec, setScanRemainingSec] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<FlowFeedback | null>(null);

  const metronomeRef = useRef<MetronomeEngine | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const exerciseRef = useRef<Exercise | null>(null);
  const phaseRef = useRef<FlowPhase>('idle');
  const bpmRef = useRef(bpm);
  const latencyRef = useRef(latencyOffsetMs);
  const scanEnabledRef = useRef(scanEnabled);
  const activeRef = useRef(active);
  const stepsRef = useRef<PracticeStep[]>([]);
  const pendingChordsRef = useRef<Map<string, PendingChordHit>>(new Map());

  exerciseRef.current = exercise;
  phaseRef.current = phase;
  bpmRef.current = bpm;
  latencyRef.current = latencyOffsetMs;
  scanEnabledRef.current = scanEnabled;
  activeRef.current = active;
  stepsRef.current = exercise?.steps ?? [];

  if (!metronomeRef.current) {
    metronomeRef.current = new MetronomeEngine();
  }

  const clearScanTimer = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    setScanRemainingSec(null);
  }, []);

  // Dispose audio context and timers on unmount.
  useEffect(() => {
    const engine = metronomeRef.current;
    return () => {
      if (scanTimerRef.current !== null) {
        window.clearInterval(scanTimerRef.current);
        scanTimerRef.current = null;
      }
      engine?.dispose();
    };
  }, []);

  const stop = useCallback(() => {
    clearScanTimer();
    metronomeRef.current?.stop();
    pendingChordsRef.current.clear();
    setCountInBeat(null);
    setFeedback(null);
    setExercise((prev) => (prev ? resetExerciseSteps(prev) : null));
    setPhase((prev) => (prev === 'idle' ? 'idle' : 'ready'));
  }, [clearScanTimer]);

  // Stop metronome & scan countdown immediately if deactivated (e.g. switched to Wait Mode).
  useEffect(() => {
    if (!active) {
      clearScanTimer();
      metronomeRef.current?.stop();
      setCountInBeat(null);
      if (phaseRef.current === 'scanning' || phaseRef.current === 'count_in' || phaseRef.current === 'playing') {
        setPhase('ready');
      }
    }
  }, [active, clearScanTimer]);

  // If user toggles off "30 giây quét bài" while currently scanning, drop back to ready.
  useEffect(() => {
    if (!scanEnabled && phaseRef.current === 'scanning') {
      clearScanTimer();
      setPhase('ready');
    }
  }, [scanEnabled, clearScanTimer]);

  const start = useCallback(() => {
    clearScanTimer();
    const current = exerciseRef.current;
    const metronome = metronomeRef.current;
    if (!current || !metronome) return;

    const fresh = resetExerciseSteps(current);
    setExercise(fresh);
    stepsRef.current = fresh.steps;
    pendingChordsRef.current.clear();
    setFeedback(null);
    setPhase('count_in');
    phaseRef.current = 'count_in';

    void metronome.start({
      bpm: bpmRef.current,
      timeSignature: fresh.timeSignature,
      measures: fresh.measures.length || 4,
      onBeat: (_beatIndex, isCountIn, displayBeat) => {
        if (isCountIn) {
          setCountInBeat(displayBeat);
        } else {
          setCountInBeat(null);
        }
      },
      onPlayStart: () => {
        setCountInBeat(null);
        setPhase('playing');
        phaseRef.current = 'playing';
      },
      onComplete: () => {
        setCountInBeat(null);
        setExercise((prev) => (prev ? { ...prev, steps: finalizeFlowSteps(prev.steps) } : null));
        setPhase('finished');
        phaseRef.current = 'finished';
      },
    });
  }, [clearScanTimer]);

  const startScanCountdown = useCallback(() => {
    clearScanTimer();
    let remaining = SCAN_DURATION_SEC;
    setScanRemainingSec(remaining);
    setPhase('scanning');
    phaseRef.current = 'scanning';

    scanTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearScanTimer();
        start();
      } else {
        setScanRemainingSec(remaining);
      }
    }, 1000);
  }, [clearScanTimer, start]);

  const skipScan = useCallback(() => {
    start();
  }, [start]);

  const loadExercise = useCallback(
    (nextExercise: Exercise) => {
      clearScanTimer();
      metronomeRef.current?.stop();
      const fresh = resetExerciseSteps(nextExercise);
      setExercise(fresh);
      exerciseRef.current = fresh;
      stepsRef.current = fresh.steps;
      setCountInBeat(null);
      setFeedback(null);

      if (scanEnabledRef.current && activeRef.current) {
        startScanCountdown();
      } else {
        setPhase('ready');
        phaseRef.current = 'ready';
      }
    },
    [clearScanTimer, startScanCountdown],
  );

  const restartAttempt = useCallback(() => {
    const current = exerciseRef.current;
    if (!current || phaseRef.current !== 'finished' || current.attemptCount >= MAX_ATTEMPTS) return;
    clearScanTimer();
    const nextAttempt = resetExerciseSteps({ ...current, attemptCount: current.attemptCount + 1 });
    setExercise(nextAttempt);
    exerciseRef.current = nextAttempt;
    stepsRef.current = nextAttempt.steps;
    setPhase('ready');
    phaseRef.current = 'ready';
    setCountInBeat(null);
    setFeedback(null);
  }, [clearScanTimer]);

  const handleNoteAttack = useCallback((midiNotes: readonly number[], timestamp: number) => {
    const current = exerciseRef.current;
    const metronome = metronomeRef.current;
    if (!current || !metronome || !metronome.isRunning()) return;
    if (phaseRef.current !== 'playing' && phaseRef.current !== 'count_in') return;

    const originMs = metronome.getOriginPerfMs();
    const adjustedMs = timestamp + latencyRef.current;
    const res = applyFlowNoteInput(
      stepsRef.current,
      bpmRef.current,
      originMs,
      midiNotes,
      adjustedMs,
      current.practiceMode,
      pendingChordsRef.current,
    );

    if (res.changed) {
      stepsRef.current = res.steps;
      setExercise((prev) => (prev ? { ...prev, steps: res.steps } : null));
    }
    if (res.feedback) {
      setFeedback(res.feedback);
    }
  }, []);

  useEffect(() => {
    if (!active || !provider) return undefined;
    return provider.onNoteAttack((event) => {
      handleNoteAttack(event.midiNotes, event.timestamp);
    });
  }, [active, provider, handleNoteAttack]);

  // Allow Space bar as an ergonomic rhythm tapper in Level 7 Rhythm-Only Mode.
  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return;
      if (isEditableTarget(event.target)) return;
      const current = exerciseRef.current;
      if (!current || current.practiceMode !== 'rhythm_only') return;
      if (phaseRef.current !== 'playing' && phaseRef.current !== 'count_in') return;
      event.preventDefault();
      handleNoteAttack([60], performance.now());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, handleNoteAttack]);

  useEffect(() => {
    if (!active || phase !== 'playing') return undefined;
    const timer = window.setInterval(() => {
      const metronome = metronomeRef.current;
      if (!metronome || !metronome.isRunning()) return;
      const originMs = metronome.getOriginPerfMs();
      const res = sweepFlowSteps(
        stepsRef.current,
        bpmRef.current,
        originMs,
        performance.now(),
        pendingChordsRef.current,
      );
      if (res.changed) {
        stepsRef.current = res.steps;
        setExercise((prev) => (prev ? { ...prev, steps: res.steps } : null));
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [active, phase]);

  const getCurrentBeat = useCallback(() => {
    const metronome = metronomeRef.current;
    const current = exerciseRef.current;
    if (!metronome || !current || !metronome.isRunning()) return 0;
    const total = totalExerciseBeats(current.timeSignature, current.measures.length || 4);
    const beat = metronome.getCurrentBeat();
    return Math.min(total, beat);
  }, []);

  const stats = useMemo(
    () => computeFlowStats(exercise?.steps ?? [], exercise?.practiceMode ?? 'rhythm_only'),
    [exercise],
  );

  return {
    exercise,
    phase,
    countInBeat,
    scanRemainingSec,
    feedback,
    stats,
    loadExercise,
    start,
    skipScan,
    stop,
    restartAttempt,
    getCurrentBeat,
  };
}
