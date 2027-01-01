// Exercise generator: landmark notes + Hannah Smith style 5-finger frames.
// See README §5 and PLAN.md decisions #1–#7.
import { LOOK_AHEAD, MAGNITUDE_WEIGHTS, STEPS_PER_EXERCISE } from './curriculum';
import { frameKeys, isLandmark, midiToNoteName, whiteIndexOf, whiteKeyAt } from './musicTheory';
import type {
  ClefChoice,
  Exercise,
  HandFrames,
  IntervalMagnitude,
  LevelConfig,
  PracticeStep,
  StaffClef,
  StepStatus,
} from './types';

/** Random source returning a float in [0, 1). Injectable for deterministic tests. */
export type Rng = () => number;

export interface GenerateOptions {
  /** Clef preference for `selectable` levels (Level 4–5). Defaults to treble. */
  clefChoice?: ClefChoice;
  /** Frames used by the previous exercise, to force a new frame when possible. */
  previousFrames?: HandFrames;
  rng?: Rng;
}

export interface GeneratedExercise {
  exercise: Exercise;
  /** Resolved staff for single-staff levels (undefined for grand staff levels). */
  clef: StaffClef | undefined;
  frames: HandFrames;
}

let exerciseCounter = 0;

function pickRandom<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) {
    throw new Error('Cannot pick from an empty list');
  }
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index] as T;
}

function pickWeighted<T>(items: readonly { value: T; weight: number }[], rng: Rng): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  if (items.length === 0 || total <= 0) {
    throw new Error('Cannot pick from an empty weighted list');
  }
  let threshold = rng() * total;
  for (const item of items) {
    threshold -= item.weight;
    if (threshold < 0) return item.value;
  }
  return (items[items.length - 1] as { value: T }).value;
}

/** Initial status by step index: 0 current, 1..LOOK_AHEAD upcoming, rest hidden. */
export function initialStatusFor(index: number): StepStatus {
  if (index === 0) return 'current';
  if (index <= LOOK_AHEAD) return 'upcoming';
  return 'hidden';
}

/**
 * Chooses a 5-finger frame among `candidates`, avoiding `previous` when another
 * option exists.
 */
export function chooseFrame(candidates: readonly number[], previous: number | undefined, rng: Rng): number {
  const fresh = candidates.filter((start) => start !== previous);
  return pickRandom(fresh.length > 0 ? fresh : candidates, rng);
}

/**
 * Constrained random walk inside a 5-white-key frame.
 * - Starts on a landmark inside the frame.
 * - Signed deltas allowed by `magnitudes`, never leaving the frame.
 * - A note is never repeated more than twice in a row.
 * - Weights per magnitude are split between directions, then renormalised.
 */
export function generateFiveFingerLine(
  frameStart: number,
  length: number,
  magnitudes: readonly IntervalMagnitude[],
  rng: Rng,
): number[] {
  const keys = frameKeys(frameStart);
  const landmarks = keys.filter(isLandmark);
  if (landmarks.length === 0) {
    throw new Error(`Frame starting at ${midiToNoteName(frameStart)} contains no landmark`);
  }
  const lowIdx = whiteIndexOf(frameStart);
  const highIdx = lowIdx + 4;

  const line: number[] = [pickRandom(landmarks, rng)];
  while (line.length < length) {
    const prev = line[line.length - 1] as number;
    const prevIdx = whiteIndexOf(prev);
    const repeatedTwice = line.length >= 2 && line[line.length - 2] === prev;

    const candidates: { value: number; weight: number }[] = [];
    for (const magnitude of magnitudes) {
      const baseWeight = MAGNITUDE_WEIGHTS[magnitude];
      if (magnitude === 0) {
        if (!repeatedTwice) candidates.push({ value: 0, weight: baseWeight });
        continue;
      }
      for (const delta of [magnitude, -magnitude]) {
        const nextIdx = prevIdx + delta;
        if (nextIdx >= lowIdx && nextIdx <= highIdx) {
          candidates.push({ value: delta, weight: baseWeight / 2 });
        }
      }
    }
    const delta = pickWeighted(candidates, rng);
    line.push(whiteKeyAt(prevIdx + delta));
  }
  return line;
}

function handPositionText(clef: StaffClef, frameStart: number): string {
  const keys = frameKeys(frameStart);
  const low = midiToNoteName(keys[0] as number);
  const high = midiToNoteName(keys[4] as number);
  const hand = clef === 'treble' ? 'Tay phải' : 'Tay trái';
  return `${hand}: Đặt 5 ngón từ ${low} đến ${high}`;
}

function resolveClef(level: LevelConfig, choice: ClefChoice, rng: Rng): StaffClef {
  switch (level.clefLayout) {
    case 'treble':
      return 'treble';
    case 'bass':
      return 'bass';
    case 'selectable':
      if (choice === 'random') return rng() < 0.5 ? 'treble' : 'bass';
      return choice;
    case 'grand_alternating':
      throw new Error('Grand staff levels have no single clef');
  }
}

function nextExerciseId(): string {
  exerciseCounter += 1;
  return `ex-${Date.now().toString(36)}-${exerciseCounter}`;
}

function buildSingleStaffSteps(exerciseId: string, clef: StaffClef, line: readonly number[]): PracticeStep[] {
  return line.map((midi, index) => ({
    id: `${exerciseId}-s${index}`,
    trebleMidi: clef === 'treble' ? [midi] : [],
    bassMidi: clef === 'bass' ? [midi] : [],
    duration: 'q',
    isLandmark: isLandmark(midi),
    status: initialStatusFor(index),
  }));
}

/** Generates a new exercise for the given level. */
export function generateExercise(level: LevelConfig, options: GenerateOptions = {}): GeneratedExercise {
  const rng = options.rng ?? Math.random;
  const exerciseId = nextExerciseId();

  if (level.clefLayout === 'grand_alternating') {
    // Level 1 and Level 6 are implemented in stage 3 (see PLAN.md).
    throw new Error(`Level ${level.number} (grand staff) is not implemented yet`);
  }

  const clef = resolveClef(level, options.clefChoice ?? 'treble', rng);
  const frameStart = chooseFrame(level.frameStarts[clef], options.previousFrames?.[clef], rng);
  const line = generateFiveFingerLine(frameStart, STEPS_PER_EXERCISE, level.allowedMagnitudes, rng);

  const exercise: Exercise = {
    id: exerciseId,
    levelId: level.id,
    clefMode: clef,
    handPositionHint: handPositionText(clef, frameStart),
    steps: buildSingleStaffSteps(exerciseId, clef, line),
    attemptCount: 1,
  };
  return { exercise, clef, frames: { [clef]: frameStart } };
}

/** Whether the generator currently supports a level (used by the UI in stage 1). */
export function isLevelSupported(level: LevelConfig): boolean {
  return level.clefLayout !== 'grand_alternating';
}
