// Exercise generator: landmark notes + Hannah Smith style 5-finger frames
// across C major (Levels 1–6) and G / F major key signatures (Level 7).
import { BEATS_PER_MEASURE, LOOK_AHEAD, MAGNITUDE_WEIGHTS, STEPS_PER_EXERCISE } from './curriculum';
import {
  frameKeys,
  isLandmark,
  keySignatureLabel,
  midiToNoteName,
  scaleKeysForKey,
} from './musicTheory';
import type {
  ClefChoice,
  Exercise,
  HandFrames,
  IntervalMagnitude,
  KeySignature,
  KeySignatureChoice,
  LevelConfig,
  PracticeStep,
  StaffClef,
  StepStatus,
} from './types';

/** Random source returning a float in [0, 1). Injectable for deterministic tests. */
export type Rng = () => number;

export interface GenerateOptions {
  /** Clef preference for `selectable` levels (Level 4–5, 7). Defaults to treble. */
  clefChoice?: ClefChoice;
  /** Key signature preference for `selectable_GF` levels (Level 7). Defaults to random. */
  keySignatureChoice?: KeySignatureChoice;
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
 * Constrained random walk inside a 5-key diatonic frame.
 * - Starts on a landmark inside the frame (or on F#3 when in G major bass frames
 *   whose F-clef line is sharpened to F#3).
 * - Signed deltas allowed by `magnitudes`, never leaving the frame.
 * - A note is never repeated more than twice in a row.
 * - Weights per magnitude are split between directions, then renormalised.
 */
export function generateFiveFingerLine(
  frameStart: number,
  length: number,
  magnitudes: readonly IntervalMagnitude[],
  rng: Rng,
  keySignature: KeySignature = 'C',
): number[] {
  const scale = scaleKeysForKey(keySignature);
  const keys = frameKeys(frameStart, keySignature);
  const landmarks = keys.filter(isLandmark);
  const anchorCandidates =
    landmarks.length > 0
      ? landmarks
      : keySignature === 'G' && keys.includes(54)
        ? [54] // F#3 sits on the F-clef landmark line in G major
        : [keys[0] as number];

  const lowIdx = scale.indexOf(frameStart);
  const highIdx = lowIdx + 4;

  const line: number[] = [pickRandom(anchorCandidates, rng)];
  while (line.length < length) {
    const prev = line[line.length - 1] as number;
    const prevIdx = scale.indexOf(prev);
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
    line.push(scale[prevIdx + delta] as number);
  }
  return line;
}

/**
 * Generates a landmark-only line for Level 1 (free jumps inside a staff's
 * landmark pool, never repeating the same note more than twice in a row).
 */
export function generateLandmarkLine(pool: readonly number[], length: number, rng: Rng): number[] {
  if (pool.length === 0) {
    throw new Error('Landmark pool cannot be empty');
  }
  const line: number[] = [];
  while (line.length < length) {
    const prev = line[line.length - 1];
    const repeatedTwice = line.length >= 2 && line[line.length - 2] === prev;
    const allowed = repeatedTwice ? pool.filter((n) => n !== prev) : pool;
    line.push(pickRandom(allowed.length > 0 ? allowed : pool, rng));
  }
  return line;
}

function frameRangeText(frameStart: number, keySignature: KeySignature = 'C'): string {
  const keys = frameKeys(frameStart, keySignature);
  const low = midiToNoteName(keys[0] as number, keySignature);
  const high = midiToNoteName(keys[4] as number, keySignature);
  return `${low}–${high}`;
}

function handPositionText(clef: StaffClef, frameStart: number, keySignature: KeySignature = 'C'): string {
  const keys = frameKeys(frameStart, keySignature);
  const low = midiToNoteName(keys[0] as number, keySignature);
  const high = midiToNoteName(keys[4] as number, keySignature);
  const hand = clef === 'treble' ? 'Tay phải' : 'Tay trái';
  if (keySignature !== 'C') {
    return `${keySignatureLabel(keySignature)} · ${hand}: Đặt 5 ngón từ ${low} đến ${high}`;
  }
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

function resolveKeySignature(level: LevelConfig, choice: KeySignatureChoice, rng: Rng): KeySignature {
  if (level.keySignatureMode === 'fixed_C') return 'C';
  if (choice === 'random') return rng() < 0.5 ? 'G' : 'F';
  return choice;
}

function frameCandidatesFor(level: LevelConfig, clef: StaffClef, keySignature: KeySignature): readonly number[] {
  const keySpecific = level.keyFrameStarts?.[keySignature]?.[clef];
  if (keySpecific && keySpecific.length > 0) {
    return keySpecific;
  }
  return level.frameStarts[clef];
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

/**
 * Interleaves two 8-note lines by measure (4 beats each):
 * Measure 0 & 2 -> treble (right hand), Measure 1 & 3 -> bass (left hand).
 */
function buildGrandAlternatingSteps(
  exerciseId: string,
  trebleLine: readonly number[],
  bassLine: readonly number[],
): PracticeStep[] {
  const steps: PracticeStep[] = [];
  let trebleCursor = 0;
  let bassCursor = 0;

  for (let i = 0; i < STEPS_PER_EXERCISE; i++) {
    const measure = Math.floor(i / BEATS_PER_MEASURE);
    const isTrebleMeasure = measure % 2 === 0;
    const midi = isTrebleMeasure ? (trebleLine[trebleCursor++] as number) : (bassLine[bassCursor++] as number);

    steps.push({
      id: `${exerciseId}-s${i}`,
      trebleMidi: isTrebleMeasure ? [midi] : [],
      bassMidi: isTrebleMeasure ? [] : [midi],
      duration: 'q',
      isLandmark: isLandmark(midi),
      status: initialStatusFor(i),
    });
  }
  return steps;
}

/** Generates a new exercise for the given level. */
export function generateExercise(level: LevelConfig, options: GenerateOptions = {}): GeneratedExercise {
  const rng = options.rng ?? Math.random;
  const exerciseId = nextExerciseId();
  const keySignature = resolveKeySignature(level, options.keySignatureChoice ?? 'random', rng);

  if (level.clefLayout === 'grand_alternating') {
    const stepsPerHand = STEPS_PER_EXERCISE / 2;

    if (level.generation === 'landmark_jumps') {
      const trebleLine = generateLandmarkLine(level.landmarkPools.treble, stepsPerHand, rng);
      const bassLine = generateLandmarkLine(level.landmarkPools.bass, stepsPerHand, rng);
      const exercise: Exercise = {
        id: exerciseId,
        levelId: level.id,
        clefMode: 'grand_alternating',
        keySignature,
        handPositionHint: 'Hai tay luân phiên 5 Nốt mốc: Tay trái (C3, F3, C4) · Tay phải (C4, G4, C5)',
        steps: buildGrandAlternatingSteps(exerciseId, trebleLine, bassLine),
        attemptCount: 1,
      };
      return { exercise, clef: undefined, frames: {} };
    }

    const trebleFrame = chooseFrame(level.frameStarts.treble, options.previousFrames?.treble, rng);
    const bassFrame = chooseFrame(level.frameStarts.bass, options.previousFrames?.bass, rng);
    const trebleLine = generateFiveFingerLine(trebleFrame, stepsPerHand, level.allowedMagnitudes, rng, keySignature);
    const bassLine = generateFiveFingerLine(bassFrame, stepsPerHand, level.allowedMagnitudes, rng, keySignature);

    const exercise: Exercise = {
      id: exerciseId,
      levelId: level.id,
      clefMode: 'grand_alternating',
      keySignature,
      handPositionHint: `Tay phải: ${frameRangeText(trebleFrame, keySignature)} · Tay trái: ${frameRangeText(bassFrame, keySignature)}`,
      steps: buildGrandAlternatingSteps(exerciseId, trebleLine, bassLine),
      attemptCount: 1,
    };
    return { exercise, clef: undefined, frames: { treble: trebleFrame, bass: bassFrame } };
  }

  const clef = resolveClef(level, options.clefChoice ?? 'treble', rng);
  const candidates = frameCandidatesFor(level, clef, keySignature);
  const frameStart = chooseFrame(candidates, options.previousFrames?.[clef], rng);
  const line = generateFiveFingerLine(frameStart, STEPS_PER_EXERCISE, level.allowedMagnitudes, rng, keySignature);

  const exercise: Exercise = {
    id: exerciseId,
    levelId: level.id,
    clefMode: clef,
    keySignature,
    handPositionHint: handPositionText(clef, frameStart, keySignature),
    steps: buildSingleStaffSteps(exerciseId, clef, line),
    attemptCount: 1,
  };
  return { exercise, clef, frames: { [clef]: frameStart } };
}

/** All configured levels are supported. */
export function isLevelSupported(_level: LevelConfig): boolean {
  return true;
}
