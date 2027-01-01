// Shared data model for v1 (monophonic audio) and v2 (MIDI / polyphonic).
// All internal logic uses MIDI note numbers (60 = C4); conversion to VexFlow
// keys happens only in the rendering layer.

export type ClefMode = 'treble' | 'bass' | 'grand_alternating';
export type StepStatus = 'hidden' | 'upcoming' | 'current' | 'correct' | 'wrong';

/** Musical key signature supported by the exercise generator and renderer. */
export type KeySignature = 'C' | 'G' | 'F';

/** User preference for Level 7 key signatures. */
export type KeySignatureChoice = 'G' | 'F' | 'random';

export interface PracticeStep {
  id: string;
  trebleMidi: number[]; // v1: at most 1 element; v2: right-hand chord
  bassMidi: number[]; // v1: at most 1 element; v2: left-hand chord
  duration: 'q' | 'h'; // v1 uses quarter notes only
  isLandmark: boolean; // true if the note belongs to {48, 53, 60, 67, 72}
  status: StepStatus;
}

export interface Exercise {
  id: string;
  levelId: string;
  clefMode: ClefMode;
  keySignature: KeySignature;
  handPositionHint: string; // e.g. "Tay phải: Đặt 5 ngón từ C4 đến G4"
  steps: PracticeStep[];
  attemptCount: number; // 1 or 2 (max 2 attempts)
}

export interface NoteEvent {
  midiNotes: number[]; // v1 always has exactly 1 element
  timestamp: number;
  isNewAttack: boolean;
}

export interface InputProvider {
  start(deviceId?: string): Promise<void>;
  stop(): void;
  onNoteAttack(callback: (event: NoteEvent) => void): () => void;
}

// ---------------------------------------------------------------------------
// Curriculum types (supporting types, not part of the README core model)
// ---------------------------------------------------------------------------

/** Staff a single hand reads from. */
export type StaffClef = 'treble' | 'bass';

/** User preference for levels where the clef is selectable (Level 4–5, 7). */
export type ClefChoice = 'treble' | 'bass' | 'random';

/** Magnitude of a melodic step measured in diatonic scale degrees. */
export type IntervalMagnitude = 0 | 1 | 2;

/**
 * How the notes of a level are generated.
 * - `five_finger`: constrained random walk inside a 5-key diatonic frame.
 * - `landmark_jumps`: free jumps between landmark notes (Level 1).
 */
export type GenerationMode = 'five_finger' | 'landmark_jumps';

/**
 * Clef layout of a level.
 * - `treble` / `bass`: fixed single staff.
 * - `selectable`: single staff chosen by the user (Sol / Fa / random).
 * - `grand_alternating`: grand staff, hands alternate every measure.
 */
export type LevelClefLayout = 'treble' | 'bass' | 'selectable' | 'grand_alternating';

export type KeySignatureMode = 'fixed_C' | 'selectable_GF';

export interface LevelConfig {
  id: string;
  number: number;
  name: string; // Vietnamese display name
  description: string; // Vietnamese short description
  clefLayout: LevelClefLayout;
  generation: GenerationMode;
  keySignatureMode: KeySignatureMode;
  allowedMagnitudes: readonly IntervalMagnitude[];
  /** Candidate 5-finger frames per staff (C major), identified by lowest MIDI note. */
  frameStarts: Readonly<Record<StaffClef, readonly number[]>>;
  /** Optional key-specific candidate 5-finger frames (used by Level 7). */
  keyFrameStarts?: Readonly<Partial<Record<KeySignature, Readonly<Record<StaffClef, readonly number[]>>>>>;
  /** Landmark pools per staff for `landmark_jumps` mode. */
  landmarkPools: Readonly<Record<StaffClef, readonly number[]>>;
  /** Landmarks shown to the user as anchors of the level (display only). */
  anchorLandmarks: readonly number[];
  landmarkHintDefault: boolean;
}

/** Lowest MIDI note of the 5-finger frame used by each hand in an exercise. */
export type HandFrames = Partial<Record<StaffClef, number>>;
