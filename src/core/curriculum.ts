// Level configuration for v1 (Levels 1–6) + Level 7 (G major / F major key signatures).
import type { LevelConfig } from './types';

// MIDI shortcuts for readability.
const C3 = 48;
const D3 = 50;
const E3 = 52;
const F3 = 53;
const Fs3 = 54;
const C4 = 60;
const D4 = 62;
const E4 = 64;
const F4 = 65;
const Fs4 = 66;
const G4 = 67;
const A4 = 69;
const B4 = 71;
const C5 = 72;

/** Number of steps per exercise (4 measures of 4/4 quarter notes). */
export const STEPS_PER_EXERCISE = 16;
export const BEATS_PER_MEASURE = 4;
/** Number of upcoming notes visible after the current one. */
export const LOOK_AHEAD = 3;

/** Base weights per interval magnitude (renormalised after filtering). */
export const MAGNITUDE_WEIGHTS: Readonly<Record<0 | 1 | 2, number>> = {
  0: 0.1, // repeated note
  1: 0.65, // second
  2: 0.25, // third
};

const TREBLE_FRAMES_ALL: readonly number[] = [C4, D4, E4, F4, G4, A4, B4, C5];
const BASS_FRAMES_ALL: readonly number[] = [C3, D3, E3, F3];

export const LEVELS: readonly LevelConfig[] = [
  {
    id: 'level-1',
    number: 1,
    name: 'Định vị 5 Nốt mốc',
    description: 'Nhảy giữa 5 nốt mốc trên khuông đôi, hai tay luân phiên theo ô nhịp.',
    clefLayout: 'grand_alternating',
    generation: 'landmark_jumps',
    keySignatureMode: 'fixed_C',
    allowedMagnitudes: [],
    frameStarts: { treble: [], bass: [] },
    landmarkPools: { treble: [C4, G4, C5], bass: [C3, F3, C4] },
    anchorLandmarks: [C3, F3, C4, G4, C5],
    landmarkHintDefault: true,
  },
  {
    id: 'level-2',
    number: 2,
    name: 'Bước liền kề tay phải',
    description: 'Khóa Sol, khung 5 ngón C4–G4, lặp nốt và quãng 2.',
    clefLayout: 'treble',
    generation: 'five_finger',
    keySignatureMode: 'fixed_C',
    allowedMagnitudes: [0, 1],
    frameStarts: { treble: [C4], bass: [] },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [C4, G4],
    landmarkHintDefault: false,
  },
  {
    id: 'level-3',
    number: 3,
    name: 'Bước liền kề tay trái',
    description: 'Khóa Fa, khung 5 ngón F3–C4, lặp nốt và quãng 2.',
    clefLayout: 'bass',
    generation: 'five_finger',
    keySignatureMode: 'fixed_C',
    allowedMagnitudes: [0, 1],
    frameStarts: { treble: [], bass: [F3] },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [F3, C4],
    landmarkHintDefault: false,
  },
  {
    id: 'level-4',
    number: 4,
    name: 'Nhảy cách (Quãng 3)',
    description: 'Khóa Sol (C4–G4) hoặc khóa Fa (C3–G3), thêm quãng 3.',
    clefLayout: 'selectable',
    generation: 'five_finger',
    keySignatureMode: 'fixed_C',
    allowedMagnitudes: [0, 1, 2],
    frameStarts: { treble: [C4], bass: [C3] },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [C3, F3, C4, G4],
    landmarkHintDefault: false,
  },
  {
    id: 'level-5',
    number: 5,
    name: 'Dịch chuyển 5 ngón (Hannah Smith)',
    description: 'Tự động đổi khung 5 ngón mới sau mỗi bài.',
    clefLayout: 'selectable',
    generation: 'five_finger',
    keySignatureMode: 'fixed_C',
    allowedMagnitudes: [0, 1, 2],
    frameStarts: { treble: TREBLE_FRAMES_ALL, bass: BASS_FRAMES_ALL },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [C3, F3, C4, G4, C5],
    landmarkHintDefault: false,
  },
  {
    id: 'level-6',
    number: 6,
    name: 'Đối đáp 2 tay',
    description: 'Khuông đôi, tay phải ô 1 & 3, tay trái ô 2 & 4.',
    clefLayout: 'grand_alternating',
    generation: 'five_finger',
    keySignatureMode: 'fixed_C',
    allowedMagnitudes: [0, 1, 2],
    frameStarts: { treble: TREBLE_FRAMES_ALL, bass: BASS_FRAMES_ALL },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [C3, F3, C4, G4, C5],
    landmarkHintDefault: false,
  },
  {
    id: 'level-7',
    number: 7,
    name: 'Hóa biểu giọng (Sol & Fa trưởng)',
    description: 'Luyện nhớ hóa biểu Sol trưởng (F#) và Fa trưởng (Bb) trong khung 5 ngón có chứa phím đen.',
    clefLayout: 'selectable',
    generation: 'five_finger',
    keySignatureMode: 'selectable_GF',
    allowedMagnitudes: [0, 1, 2],
    frameStarts: { treble: [], bass: [] },
    keyFrameStarts: {
      G: {
        treble: [C4, D4, E4, Fs4],
        bass: [C3, D3, E3, Fs3],
      },
      F: {
        treble: [F4, G4, A4],
        bass: [E3, F3],
      },
    },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [C3, F3, C4, G4, C5],
    landmarkHintDefault: false,
  },
];

export function getLevel(levelId: string): LevelConfig {
  const level = LEVELS.find((l) => l.id === levelId);
  if (!level) {
    throw new Error(`Unknown level: ${levelId}`);
  }
  return level;
}
