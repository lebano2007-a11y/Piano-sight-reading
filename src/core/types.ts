// Shared data model for v1 (monophonic Wait Mode) and v2 (Rhythm, Flow Mode, Polyphonic Web MIDI).
// All internal pitch logic uses MIDI note numbers (60 = C4); conversion to VexFlow
// keys happens only in the rendering layer.

export type ClefMode =
  | 'treble'
  | 'bass'
  | 'grand_alternating'
  | 'grand_simultaneous'
  | 'rhythm_single';

export type StepStatus = 'hidden' | 'upcoming' | 'current' | 'correct' | 'wrong';

/** Musical key signature supported by the exercise generator and renderer. */
export type KeySignature = 'C' | 'G' | 'F';

/** User preference for key signatures (Level 11). */
export type KeySignatureChoice = 'G' | 'F' | 'random';

/** Supported time signatures in v2. */
export type TimeSignature = '4/4' | '3/4';

/** User preference for selectable time-signature levels (Level 7–8). */
export type TimeSignatureChoice = '4/4' | '3/4' | 'random';

/** Practice interaction mode. */
export type PracticeMode = 'wait' | 'flow' | 'rhythm_only';

/** Supported note and rest durations in VexFlow format. */
export type NoteDuration = 'w' | 'h' | 'q' | '8' | 'wr' | 'hr' | 'qr';

/** Flow / Rhythm-Only timing evaluation grade. */
export type TimingGrade = 'perfect' | 'early' | 'late' | 'miss';

/** Single notated symbol (note, chord, or rest) belonging to one hand in one measure. */
export interface NotationEvent {
  id: string;
  measureIndex: number;
  beatOffset: number; // Beats from start of exercise (0, 0.5, 1, 2...)
  duration: NoteDuration;
  durationBeats: number; // 4, 2, 1, or 0.5
  midiNotes: number[]; // Empty for rests; >= 2 for chords
  isRest: boolean;
  isLandmark: boolean;
  stepId?: string; // Links to PracticeStep for status/grade colour lookup
  chordSymbol?: string; // Optional chord label above measure (e.g. "C", "F/C", "G7")
}

/** Per-measure notation container supporting independent treble & bass durations. */
export interface ExerciseMeasure {
  measureIndex: number;
  trebleEvents: NotationEvent[];
  bassEvents: NotationEvent[];
  chordSymbol?: string;
}

export interface PracticeStep {
  id: string;
  beatOffset: number; // Chronological beat offset from start of exercise
  durationBeats: number; // Duration of this timeline slot in beats
  trebleMidi: number[]; // v1: at most 1 element; v2: right-hand chord
  bassMidi: number[]; // v1: at most 1 element; v2: left-hand chord
  trebleDurationBeats?: number; // Exact sounding length of treble attack
  bassDurationBeats?: number; // Exact sounding length of bass attack
  duration: NoteDuration; // Primary duration (kept for compatibility)
  isRest: boolean; // True when all voices are resting during this slot
  isLandmark: boolean; // True if note belongs to {48, 53, 60, 67, 72}
  status: StepStatus;
  timingGrade?: TimingGrade;
  timingDeltaMs?: number;
}

export interface Exercise {
  id: string;
  levelId: string;
  clefMode: ClefMode;
  timeSignature: TimeSignature;
  keySignature: KeySignature;
  practiceMode: PracticeMode;
  handPositionHint: string; // e.g. "Tay phải: Đặt 5 ngón từ C4 đến G4"
  steps: PracticeStep[];
  measures: ExerciseMeasure[];
  attemptCount: number; // 1 or 2 (max 2 attempts)
}

export interface NoteEvent {
  midiNotes: number[]; // v1 always has 1 element; polyphonic providers emit per-key attack/release
  timestamp: number;
  isNewAttack: boolean;
}

export interface InputProvider {
  readonly supportsPolyphony: boolean;
  start(deviceId?: string): Promise<void>;
  stop(): void;
  onNoteAttack(callback: (event: NoteEvent) => void): () => void;
  onNoteRelease?(callback: (event: NoteEvent) => void): () => void;
  getActiveNotes?(): ReadonlySet<number>;
}

// ---------------------------------------------------------------------------
// Curriculum types
// ---------------------------------------------------------------------------

/** Staff a single hand reads from. */
export type StaffClef = 'treble' | 'bass';

/** User preference for levels where the clef is selectable. */
export type ClefChoice = 'treble' | 'bass' | 'random';

/** Magnitude of a melodic step measured in diatonic scale degrees. */
export type IntervalMagnitude = 0 | 1 | 2 | 3 | 4;

/**
 * How the notes of a level are generated.
 * - `five_finger`: constrained random walk inside a 5-key diatonic frame.
 * - `landmark_jumps`: free jumps between landmark notes (Level 1).
 * - `rhythm_only`: single-line pure rhythm exercise (Level 7).
 */
export type GenerationMode =
  | 'five_finger'
  | 'landmark_jumps'
  | 'rhythm_only'
  | 'melodic_rhythm'
  | 'chords_bass'
  | 'two_hands_simultaneous';

/**
 * Clef layout of a level.
 * - `treble` / `bass`: fixed single staff.
 * - `selectable`: single staff chosen by the user (Sol / Fa / random).
 * - `grand_alternating`: grand staff, hands alternate every measure.
 * - `grand_simultaneous`: grand staff, both hands play together (Level 10).
 * - `rhythm_single`: single horizontal rhythm line (Level 7).
 */
export type LevelClefLayout =
  | 'treble'
  | 'bass'
  | 'selectable'
  | 'grand_alternating'
  | 'grand_simultaneous'
  | 'rhythm_single';

export type KeySignatureMode = 'fixed_C' | 'selectable_GF';

export interface LevelConfig {
  id: string;
  number: number;
  name: string; // Vietnamese display name
  description: string; // Vietnamese short description
  clefLayout: LevelClefLayout;
  generation: GenerationMode;
  keySignatureMode: KeySignatureMode;
  defaultMode: PracticeMode;
  supportedModes: readonly PracticeMode[];
  supportsTimeSignatureChoice?: boolean;
  requiresPolyphony?: boolean;
  allowedMagnitudes: readonly IntervalMagnitude[];
  /** Candidate 5-finger frames per staff (C major), identified by lowest MIDI note. */
  frameStarts: Readonly<Record<StaffClef, readonly number[]>>;
  /** Optional key-specific candidate 5-finger frames (used by Level 11). */
  keyFrameStarts?: Readonly<Partial<Record<KeySignature, Readonly<Record<StaffClef, readonly number[]>>>>>;
  /** Landmark pools per staff for `landmark_jumps` mode. */
  landmarkPools: Readonly<Record<StaffClef, readonly number[]>>;
  /** Landmarks shown to the user as anchors of the level (display only). */
  anchorLandmarks: readonly number[];
  landmarkHintDefault: boolean;
}

/** Lowest MIDI note of the 5-finger frame used by each hand in an exercise. */
export type HandFrames = Partial<Record<StaffClef, number>>;
