// Exercise generator: landmark notes, Hannah Smith 5-finger frames, and
// Paul Harris rhythm-only patterns, producing both timeline `steps` and
// per-measure `measures` for VexFlow 4 rendering.
import { C_MAJOR_CHORDS, FOUR_MEASURE_PROGRESSIONS, type ChordId } from './chords';
import { BEATS_PER_MEASURE, LOOK_AHEAD, MAGNITUDE_WEIGHTS, STEPS_PER_EXERCISE } from './curriculum';
import {
  frameKeys,
  isLandmark,
  keySignatureLabel,
  midiToNoteName,
  scaleKeysForKey,
} from './musicTheory';
import { DURATION_BEATS, generateRhythmMeasures, isRestDuration } from './rhythmPatterns';
import type {
  ClefChoice,
  Exercise,
  ExerciseMeasure,
  HandFrames,
  IntervalMagnitude,
  KeySignature,
  KeySignatureChoice,
  LevelConfig,
  NotationEvent,
  PracticeMode,
  PracticeStep,
  StaffClef,
  StepStatus,
  TimeSignature,
  TimeSignatureChoice,
} from './types';

/** Random source returning a float in [0, 1). Injectable for deterministic tests. */
export type Rng = () => number;

export interface GenerateOptions {
  /** Clef preference for `selectable` levels (Level 4–5, 8, 11). Defaults to treble. */
  clefChoice?: ClefChoice;
  /** Key signature preference for `selectable_GF` levels (Level 11). Defaults to random. */
  keySignatureChoice?: KeySignatureChoice;
  /** Time signature preference for `supportsTimeSignatureChoice` levels (Level 7–8). */
  timeSignatureChoice?: TimeSignatureChoice;
  /** Practice mode override (wait / flow / rhythm_only). Defaults to level.defaultMode. */
  practiceMode?: PracticeMode;
  /** Frames used by the previous exercise, to force a new frame when possible. */
  previousFrames?: HandFrames;
  rng?: Rng;
}

export interface GeneratedExercise {
  exercise: Exercise;
  /** Resolved staff for single-staff levels (undefined for grand staff / rhythm_single). */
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

/**
 * Initial status by step index:
 * - Wait Mode: 0 current, 1..LOOK_AHEAD upcoming, rest hidden.
 * - Flow / Rhythm-Only Mode: all notes visible (`upcoming`) from the start (PLAN_v2 #7).
 */
export function initialStatusFor(index: number, practiceMode: PracticeMode = 'wait'): StepStatus {
  if (practiceMode !== 'wait') return 'upcoming';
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
    default:
      throw new Error(`Level ${level.number} has no single clef`);
  }
}

function resolveKeySignature(level: LevelConfig, choice: KeySignatureChoice, rng: Rng): KeySignature {
  if (level.keySignatureMode === 'fixed_C') return 'C';
  if (choice === 'random') return rng() < 0.5 ? 'G' : 'F';
  return choice;
}

function resolveTimeSignature(level: LevelConfig, choice: TimeSignatureChoice | undefined, rng: Rng): TimeSignature {
  if (!level.supportsTimeSignatureChoice) return '4/4';
  const effective = choice ?? '4/4';
  if (effective === 'random') return rng() < 0.5 ? '4/4' : '3/4';
  return effective;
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

function buildSingleStaffQuarter(
  exerciseId: string,
  clef: StaffClef,
  line: readonly number[],
  practiceMode: PracticeMode,
): { steps: PracticeStep[]; measures: ExerciseMeasure[] } {
  const steps: PracticeStep[] = line.map((midi, index) => ({
    id: `${exerciseId}-s${index}`,
    beatOffset: index,
    durationBeats: 1,
    trebleMidi: clef === 'treble' ? [midi] : [],
    bassMidi: clef === 'bass' ? [midi] : [],
    trebleDurationBeats: clef === 'treble' ? 1 : undefined,
    bassDurationBeats: clef === 'bass' ? 1 : undefined,
    duration: 'q',
    isRest: false,
    isLandmark: isLandmark(midi),
    status: initialStatusFor(index, practiceMode),
  }));

  const measures: ExerciseMeasure[] = [];
  for (let m = 0; m < 4; m++) {
    const slice = steps.slice(m * BEATS_PER_MEASURE, (m + 1) * BEATS_PER_MEASURE);
    const events: NotationEvent[] = slice.map((step) => ({
      id: `${step.id}-n`,
      measureIndex: m,
      beatOffset: step.beatOffset,
      duration: 'q',
      durationBeats: 1,
      midiNotes: clef === 'treble' ? step.trebleMidi : step.bassMidi,
      isRest: false,
      isLandmark: step.isLandmark,
      stepId: step.id,
    }));
    measures.push({
      measureIndex: m,
      trebleEvents: clef === 'treble' ? events : [],
      bassEvents: clef === 'bass' ? events : [],
    });
  }

  return { steps, measures };
}

/**
 * Interleaves two 8-note lines by measure (4 beats each):
 * Measure 0 & 2 -> treble (right hand), Measure 1 & 3 -> bass (left hand).
 */
function buildGrandAlternating(
  exerciseId: string,
  trebleLine: readonly number[],
  bassLine: readonly number[],
  practiceMode: PracticeMode,
): { steps: PracticeStep[]; measures: ExerciseMeasure[] } {
  const steps: PracticeStep[] = [];
  let trebleCursor = 0;
  let bassCursor = 0;

  for (let i = 0; i < STEPS_PER_EXERCISE; i++) {
    const measure = Math.floor(i / BEATS_PER_MEASURE);
    const isTrebleMeasure = measure % 2 === 0;
    const midi = isTrebleMeasure ? (trebleLine[trebleCursor++] as number) : (bassLine[bassCursor++] as number);

    steps.push({
      id: `${exerciseId}-s${i}`,
      beatOffset: i,
      durationBeats: 1,
      trebleMidi: isTrebleMeasure ? [midi] : [],
      bassMidi: isTrebleMeasure ? [] : [midi],
      trebleDurationBeats: isTrebleMeasure ? 1 : undefined,
      bassDurationBeats: isTrebleMeasure ? undefined : 1,
      duration: 'q',
      isRest: false,
      isLandmark: isLandmark(midi),
      status: initialStatusFor(i, practiceMode),
    });
  }

  const measures: ExerciseMeasure[] = [];
  for (let m = 0; m < 4; m++) {
    const slice = steps.slice(m * BEATS_PER_MEASURE, (m + 1) * BEATS_PER_MEASURE);
    const isTrebleMeasure = m % 2 === 0;
    const activeEvents: NotationEvent[] = slice.map((step) => ({
      id: `${step.id}-n`,
      measureIndex: m,
      beatOffset: step.beatOffset,
      duration: 'q',
      durationBeats: 1,
      midiNotes: isTrebleMeasure ? step.trebleMidi : step.bassMidi,
      isRest: false,
      isLandmark: step.isLandmark,
      stepId: step.id,
    }));
    const wholeRest: NotationEvent = {
      id: `${exerciseId}-m${m}-wr`,
      measureIndex: m,
      beatOffset: m * BEATS_PER_MEASURE,
      duration: 'wr',
      durationBeats: BEATS_PER_MEASURE,
      midiNotes: [],
      isRest: true,
      isLandmark: false,
    };
    measures.push({
      measureIndex: m,
      trebleEvents: isTrebleMeasure ? activeEvents : [wholeRest],
      bassEvents: isTrebleMeasure ? [wholeRest] : activeEvents,
    });
  }

  return { steps, measures };
}

/** Builds a 4-measure pure rhythm exercise (Level 7 Paul Harris). */
function buildRhythmOnly(
  exerciseId: string,
  timeSignature: TimeSignature,
  rng: Rng,
): { steps: PracticeStep[]; measures: ExerciseMeasure[] } {
  const measureDurations = generateRhythmMeasures(timeSignature, 'rhythm_only', rng, 4);
  const steps: PracticeStep[] = [];
  const measures: ExerciseMeasure[] = [];

  let beatCursor = 0;
  let stepIdx = 0;

  measureDurations.forEach((durations, measureIndex) => {
    const trebleEvents: NotationEvent[] = [];
    for (const duration of durations) {
      const durationBeats = DURATION_BEATS[duration];
      const isRest = isRestDuration(duration);
      const stepId = `${exerciseId}-s${stepIdx}`;

      steps.push({
        id: stepId,
        beatOffset: beatCursor,
        durationBeats,
        trebleMidi: isRest ? [] : [60],
        bassMidi: [],
        trebleDurationBeats: isRest ? undefined : durationBeats,
        duration,
        isRest,
        isLandmark: false,
        status: 'upcoming',
      });

      trebleEvents.push({
        id: `${stepId}-n`,
        measureIndex,
        beatOffset: beatCursor,
        duration,
        durationBeats,
        midiNotes: isRest ? [] : [60],
        isRest,
        isLandmark: false,
        stepId,
      });

      beatCursor += durationBeats;
      stepIdx += 1;
    }

    measures.push({
      measureIndex,
      trebleEvents,
      bassEvents: [],
    });
  });

  return { steps, measures };
}

/** Builds a 4-measure melodic rhythm exercise (Level 8: 5-finger pitches + q/h/qr in 4/4 or 3/4). */
function buildMelodicRhythm(
  exerciseId: string,
  clef: StaffClef,
  frameStart: number,
  timeSignature: TimeSignature,
  magnitudes: readonly IntervalMagnitude[],
  keySignature: KeySignature,
  practiceMode: PracticeMode,
  rng: Rng,
): { steps: PracticeStep[]; measures: ExerciseMeasure[] } {
  const measureDurations = generateRhythmMeasures(timeSignature, 'melodic', rng, 4);
  const soundingCount = measureDurations.flat().filter((d) => !isRestDuration(d)).length;
  const pitches = generateFiveFingerLine(frameStart, soundingCount, magnitudes, rng, keySignature);

  const steps: PracticeStep[] = [];
  const measures: ExerciseMeasure[] = [];

  let beatCursor = 0;
  let stepIdx = 0;
  let pitchCursor = 0;
  let playableIdx = 0;

  measureDurations.forEach((durations, measureIndex) => {
    const events: NotationEvent[] = [];

    for (const duration of durations) {
      const durationBeats = DURATION_BEATS[duration];
      const isRest = isRestDuration(duration);
      const stepId = `${exerciseId}-s${stepIdx}`;
      const midi = isRest ? null : (pitches[pitchCursor++] as number);
      const status: StepStatus = isRest ? 'upcoming' : initialStatusFor(playableIdx++, practiceMode);

      steps.push({
        id: stepId,
        beatOffset: beatCursor,
        durationBeats,
        trebleMidi: !isRest && clef === 'treble' && midi !== null ? [midi] : [],
        bassMidi: !isRest && clef === 'bass' && midi !== null ? [midi] : [],
        trebleDurationBeats: !isRest && clef === 'treble' ? durationBeats : undefined,
        bassDurationBeats: !isRest && clef === 'bass' ? durationBeats : undefined,
        duration,
        isRest,
        isLandmark: midi !== null && isLandmark(midi),
        status,
      });

      events.push({
        id: `${stepId}-n`,
        measureIndex,
        beatOffset: beatCursor,
        duration,
        durationBeats,
        midiNotes: midi !== null ? [midi] : [],
        isRest,
        isLandmark: midi !== null && isLandmark(midi),
        stepId,
      });

      beatCursor += durationBeats;
      stepIdx += 1;
    }

    measures.push({
      measureIndex,
      trebleEvents: clef === 'treble' ? events : [],
      bassEvents: clef === 'bass' ? events : [],
    });
  });

  return { steps, measures };
}

const LEVEL_10_TREBLE_PATTERNS: readonly (readonly ('q' | 'h')[])[] = [
  ['q', 'q', 'q', 'q'],
  ['h', 'q', 'q'],
  ['q', 'q', 'h'],
  ['h', 'h'],
];

/** Builds a 4-measure left-hand block-chord exercise (Level 9: C, F/C, G7 in w & h). */
function buildBassChords(
  exerciseId: string,
  practiceMode: PracticeMode,
  rng: Rng,
): { steps: PracticeStep[]; measures: ExerciseMeasure[] } {
  const progression = pickRandom(FOUR_MEASURE_PROGRESSIONS, rng);
  const steps: PracticeStep[] = [];
  const measures: ExerciseMeasure[] = [];

  let beatCursor = 0;
  let stepIdx = 0;

  progression.forEach((primaryChordId, measureIndex) => {
    const useTwoHalves = measureIndex < 3 && rng() < 0.6;
    const bassEvents: NotationEvent[] = [];

    if (useTwoHalves) {
      const nextChordId: ChordId =
        rng() < 0.55
          ? primaryChordId
          : pickRandom(
              (['C', 'F/C', 'G7'] as const).filter((id) => id !== primaryChordId),
              rng,
            );
      for (const chordId of [primaryChordId, nextChordId]) {
        const chord = C_MAJOR_CHORDS[chordId];
        const stepId = `${exerciseId}-s${stepIdx}`;
        steps.push({
          id: stepId,
          beatOffset: beatCursor,
          durationBeats: 2,
          trebleMidi: [],
          bassMidi: [...chord.midis],
          bassDurationBeats: 2,
          duration: 'h',
          isRest: false,
          isLandmark: false,
          status: initialStatusFor(stepIdx, practiceMode),
        });
        bassEvents.push({
          id: `${stepId}-b`,
          measureIndex,
          beatOffset: beatCursor,
          duration: 'h',
          durationBeats: 2,
          midiNotes: [...chord.midis],
          isRest: false,
          isLandmark: false,
          stepId,
          chordSymbol: chord.symbol,
        });
        beatCursor += 2;
        stepIdx += 1;
      }
    } else {
      const chord = C_MAJOR_CHORDS[primaryChordId];
      const stepId = `${exerciseId}-s${stepIdx}`;
      steps.push({
        id: stepId,
        beatOffset: beatCursor,
        durationBeats: 4,
        trebleMidi: [],
        bassMidi: [...chord.midis],
        bassDurationBeats: 4,
        duration: 'w',
        isRest: false,
        isLandmark: false,
        status: initialStatusFor(stepIdx, practiceMode),
      });
      bassEvents.push({
        id: `${stepId}-b`,
        measureIndex,
        beatOffset: beatCursor,
        duration: 'w',
        durationBeats: 4,
        midiNotes: [...chord.midis],
        isRest: false,
        isLandmark: false,
        stepId,
        chordSymbol: chord.symbol,
      });
      beatCursor += 4;
      stepIdx += 1;
    }

    measures.push({
      measureIndex,
      trebleEvents: [],
      bassEvents,
      chordSymbol: C_MAJOR_CHORDS[primaryChordId].symbol,
    });
  });

  return { steps, measures };
}

/**
 * Picks a right-hand note inside C4–G4 stepping by 0/±1/±2 from `prevMidi`
 * (without 3 consecutive repeats).
 */
function nextTrebleMelodyNote(prevMidi: number, prevPrevMidi: number | undefined, rng: Rng): number {
  const keys = frameKeys(60, 'C'); // C4, D4, E4, F4, G4
  const prevIdx = keys.indexOf(prevMidi);
  const repeatedTwice = prevPrevMidi !== undefined && prevPrevMidi === prevMidi;

  const candidates: { value: number; weight: number }[] = [];
  for (const magnitude of [0, 1, 2] as const) {
    const baseWeight = MAGNITUDE_WEIGHTS[magnitude];
    if (magnitude === 0) {
      if (!repeatedTwice) candidates.push({ value: prevIdx, weight: baseWeight });
      continue;
    }
    for (const delta of [magnitude, -magnitude]) {
      const nextIdx = prevIdx + delta;
      if (nextIdx >= 0 && nextIdx < keys.length) {
        candidates.push({ value: nextIdx, weight: baseWeight / 2 });
      }
    }
  }
  const chosenIdx = pickWeighted(candidates, rng);
  return keys[chosenIdx] as number;
}

/**
 * Builds a 4-measure Grand Staff simultaneous 2-hand exercise (Level 10):
 * - Left hand: block chords (w or h+h) on bass staff.
 * - Right hand: C4–G4 5-finger melody (q & h) aligned harmonically on strong beats.
 * - Chronological `steps` merge attacks sharing the same `beatOffset`, preserving
 *   each hand's exact sounding length (`trebleDurationBeats`, `bassDurationBeats`).
 */
function buildTwoHandsSimultaneous(
  exerciseId: string,
  practiceMode: PracticeMode,
  rng: Rng,
): { steps: PracticeStep[]; measures: ExerciseMeasure[] } {
  const progression = pickRandom(FOUR_MEASURE_PROGRESSIONS, rng);
  const measures: ExerciseMeasure[] = [];

  // Raw per-hand events keyed by beatOffset for chronological timeline merging.
  interface RawEvent {
    event: NotationEvent;
    hand: 'treble' | 'bass';
  }
  const rawByBeat = new Map<number, RawEvent[]>();
  const registerRaw = (hand: 'treble' | 'bass', event: NotationEvent) => {
    const list = rawByBeat.get(event.beatOffset) ?? [];
    list.push({ hand, event });
    rawByBeat.set(event.beatOffset, list);
  };

  let prevTreble: number | undefined;
  let prevPrevTreble: number | undefined;

  progression.forEach((primaryChordId, measureIndex) => {
    const measureStartBeat = measureIndex * BEATS_PER_MEASURE;
    const bassEvents: NotationEvent[] = [];
    const trebleEvents: NotationEvent[] = [];

    // Left hand: whole note chord (4 beats) or two half-note chords (2 + 2 beats).
    const useTwoHalves = measureIndex < 3 && rng() < 0.5;
    const secondChordId: ChordId = useTwoHalves
      ? rng() < 0.5
        ? primaryChordId
        : pickRandom(
            (['C', 'F/C', 'G7'] as const).filter((id) => id !== primaryChordId),
            rng,
          )
      : primaryChordId;

    if (useTwoHalves) {
      [primaryChordId, secondChordId].forEach((chordId, idx) => {
        const chord = C_MAJOR_CHORDS[chordId];
        const beatOffset = measureStartBeat + idx * 2;
        const ev: NotationEvent = {
          id: `${exerciseId}-m${measureIndex}-b${idx}`,
          measureIndex,
          beatOffset,
          duration: 'h',
          durationBeats: 2,
          midiNotes: [...chord.midis],
          isRest: false,
          isLandmark: false,
          chordSymbol: chord.symbol,
        };
        bassEvents.push(ev);
        registerRaw('bass', ev);
      });
    } else {
      const chord = C_MAJOR_CHORDS[primaryChordId];
      const ev: NotationEvent = {
        id: `${exerciseId}-m${measureIndex}-b0`,
        measureIndex,
        beatOffset: measureStartBeat,
        duration: 'w',
        durationBeats: 4,
        midiNotes: [...chord.midis],
        isRest: false,
        isLandmark: false,
        chordSymbol: chord.symbol,
      };
      bassEvents.push(ev);
      registerRaw('bass', ev);
    }

    // Right hand: C4–G4 quarter/half pattern; beat 0 (and beat 2 on chord change) uses a chord tone.
    const pattern =
      measureIndex === 3
        ? pickRandom([['q', 'q', 'h'], ['h', 'h']] as const, rng)
        : pickRandom(LEVEL_10_TREBLE_PATTERNS, rng);

    let localBeat = 0;
    pattern.forEach((duration, idx) => {
      const durationBeats = DURATION_BEATS[duration];
      const beatOffset = measureStartBeat + localBeat;
      const activeChordId = localBeat < 2 ? primaryChordId : secondChordId;
      const activeChord = C_MAJOR_CHORDS[activeChordId];

      let midi: number;
      if (localBeat === 0 || (useTwoHalves && localBeat === 2)) {
        // Choose a chord tone close to previous treble note if possible.
        const tones = activeChord.compatibleTrebleMidis;
        const nonTriple =
          prevTreble !== undefined && prevPrevTreble === prevTreble
            ? tones.filter((t) => t !== prevTreble)
            : tones;
        midi = pickRandom(nonTriple.length > 0 ? nonTriple : tones, rng);
      } else {
        midi = nextTrebleMelodyNote(prevTreble ?? 60, prevPrevTreble, rng);
      }

      prevPrevTreble = prevTreble;
      prevTreble = midi;

      const ev: NotationEvent = {
        id: `${exerciseId}-m${measureIndex}-t${idx}`,
        measureIndex,
        beatOffset,
        duration,
        durationBeats,
        midiNotes: [midi],
        isRest: false,
        isLandmark: isLandmark(midi),
      };
      trebleEvents.push(ev);
      registerRaw('treble', ev);

      localBeat += durationBeats;
    });

    measures.push({
      measureIndex,
      trebleEvents,
      bassEvents,
      chordSymbol: C_MAJOR_CHORDS[primaryChordId].symbol,
    });
  });

  // Merge chronological beat offsets into ordered PracticeSteps and wire `stepId` back to events.
  const sortedBeats = Array.from(rawByBeat.keys()).sort((a, b) => a - b);
  const steps: PracticeStep[] = sortedBeats.map((beatOffset, idx) => {
    const items = rawByBeat.get(beatOffset) ?? [];
    const trebleItem = items.find((x) => x.hand === 'treble')?.event;
    const bassItem = items.find((x) => x.hand === 'bass')?.event;
    const stepId = `${exerciseId}-s${idx}`;

    if (trebleItem) trebleItem.stepId = stepId;
    if (bassItem) bassItem.stepId = stepId;

    const nextBeat = sortedBeats[idx + 1] ?? BEATS_PER_MEASURE * 4;
    const stepSpan = Math.max(0.5, nextBeat - beatOffset);

    return {
      id: stepId,
      beatOffset,
      durationBeats: stepSpan,
      trebleMidi: trebleItem ? [...trebleItem.midiNotes] : [],
      bassMidi: bassItem ? [...bassItem.midiNotes] : [],
      trebleDurationBeats: trebleItem?.durationBeats,
      bassDurationBeats: bassItem?.durationBeats,
      duration: trebleItem?.duration ?? bassItem?.duration ?? 'q',
      isRest: false,
      isLandmark: Boolean(trebleItem?.isLandmark),
      status: initialStatusFor(idx, practiceMode),
    };
  });

  return { steps, measures };
}

/** Generates a new exercise for the given level. */
export function generateExercise(level: LevelConfig, options: GenerateOptions = {}): GeneratedExercise {
  const rng = options.rng ?? Math.random;
  const exerciseId = nextExerciseId();
  const keySignature = resolveKeySignature(level, options.keySignatureChoice ?? 'random', rng);
  const timeSignature = resolveTimeSignature(level, options.timeSignatureChoice, rng);
  const practiceMode = options.practiceMode ?? level.defaultMode;

  if (level.generation === 'chords_bass') {
    const { steps, measures } = buildBassChords(exerciseId, practiceMode, rng);
    const exercise: Exercise = {
      id: exerciseId,
      levelId: level.id,
      clefMode: 'bass',
      timeSignature: '4/4',
      keySignature: 'C',
      practiceMode,
      handPositionHint: 'Tay trái: 3 hợp âm khối cơ bản — C (C3-E3-G3), F/C (C3-F3-A3), G7 (B2-F3-G3)',
      steps,
      measures,
      attemptCount: 1,
    };
    return { exercise, clef: 'bass', frames: {} };
  }

  if (level.generation === 'two_hands_simultaneous') {
    const { steps, measures } = buildTwoHandsSimultaneous(exerciseId, practiceMode, rng);
    const exercise: Exercise = {
      id: exerciseId,
      levelId: level.id,
      clefMode: 'grand_simultaneous',
      timeSignature: '4/4',
      keySignature: 'C',
      practiceMode,
      handPositionHint: 'Tay trái: Hợp âm khối (C / F/C / G7) · Tay phải: Đặt 5 ngón từ C4 đến G4',
      steps,
      measures,
      attemptCount: 1,
    };
    return { exercise, clef: undefined, frames: { treble: 60 } };
  }

  if (level.generation === 'rhythm_only') {
    const { steps, measures } = buildRhythmOnly(exerciseId, timeSignature, rng);
    const exercise: Exercise = {
      id: exerciseId,
      levelId: level.id,
      clefMode: 'rhythm_single',
      timeSignature,
      keySignature: 'C',
      practiceMode: 'rhythm_only',
      handPositionHint: `Nhịp ${timeSignature} · Gõ bất kỳ phím đàn nào (hoặc phím Space) theo tiếng đếm nhịp. Giữ im lặng ở dấu lặng.`,
      steps,
      measures,
      attemptCount: 1,
    };
    return { exercise, clef: undefined, frames: {} };
  }

  if (level.generation === 'melodic_rhythm') {
    const clef = resolveClef(level, options.clefChoice ?? 'treble', rng);
    const candidates = frameCandidatesFor(level, clef, keySignature);
    const frameStart = chooseFrame(candidates, options.previousFrames?.[clef], rng);
    const { steps, measures } = buildMelodicRhythm(
      exerciseId,
      clef,
      frameStart,
      timeSignature,
      level.allowedMagnitudes,
      keySignature,
      practiceMode,
      rng,
    );
    const exercise: Exercise = {
      id: exerciseId,
      levelId: level.id,
      clefMode: clef,
      timeSignature,
      keySignature,
      practiceMode,
      handPositionHint: `Nhịp ${timeSignature} · ${handPositionText(clef, frameStart, keySignature)}`,
      steps,
      measures,
      attemptCount: 1,
    };
    return { exercise, clef, frames: { [clef]: frameStart } };
  }

  if (level.clefLayout === 'grand_alternating') {
    const stepsPerHand = STEPS_PER_EXERCISE / 2;

    if (level.generation === 'landmark_jumps') {
      const trebleLine = generateLandmarkLine(level.landmarkPools.treble, stepsPerHand, rng);
      const bassLine = generateLandmarkLine(level.landmarkPools.bass, stepsPerHand, rng);
      const { steps, measures } = buildGrandAlternating(exerciseId, trebleLine, bassLine, practiceMode);
      const exercise: Exercise = {
        id: exerciseId,
        levelId: level.id,
        clefMode: 'grand_alternating',
        timeSignature,
        keySignature,
        practiceMode,
        handPositionHint: 'Hai tay luân phiên 5 Nốt mốc: Tay trái (C3, F3, C4) · Tay phải (C4, G4, C5)',
        steps,
        measures,
        attemptCount: 1,
      };
      return { exercise, clef: undefined, frames: {} };
    }

    const trebleFrame = chooseFrame(level.frameStarts.treble, options.previousFrames?.treble, rng);
    const bassFrame = chooseFrame(level.frameStarts.bass, options.previousFrames?.bass, rng);
    const trebleLine = generateFiveFingerLine(trebleFrame, stepsPerHand, level.allowedMagnitudes, rng, keySignature);
    const bassLine = generateFiveFingerLine(bassFrame, stepsPerHand, level.allowedMagnitudes, rng, keySignature);
    const { steps, measures } = buildGrandAlternating(exerciseId, trebleLine, bassLine, practiceMode);

    const exercise: Exercise = {
      id: exerciseId,
      levelId: level.id,
      clefMode: 'grand_alternating',
      timeSignature,
      keySignature,
      practiceMode,
      handPositionHint: `Tay phải: ${frameRangeText(trebleFrame, keySignature)} · Tay trái: ${frameRangeText(bassFrame, keySignature)}`,
      steps,
      measures,
      attemptCount: 1,
    };
    return { exercise, clef: undefined, frames: { treble: trebleFrame, bass: bassFrame } };
  }

  const clef = resolveClef(level, options.clefChoice ?? 'treble', rng);
  const candidates = frameCandidatesFor(level, clef, keySignature);
  const frameStart = chooseFrame(candidates, options.previousFrames?.[clef], rng);
  const line = generateFiveFingerLine(frameStart, STEPS_PER_EXERCISE, level.allowedMagnitudes, rng, keySignature);
  const { steps, measures } = buildSingleStaffQuarter(exerciseId, clef, line, practiceMode);

  const exercise: Exercise = {
    id: exerciseId,
    levelId: level.id,
    clefMode: clef,
    timeSignature,
    keySignature,
    practiceMode,
    handPositionHint: handPositionText(clef, frameStart, keySignature),
    steps,
    measures,
    attemptCount: 1,
  };
  return { exercise, clef, frames: { [clef]: frameStart } };
}

/** All configured levels are supported. */
export function isLevelSupported(_level: LevelConfig): boolean {
  return true;
}
