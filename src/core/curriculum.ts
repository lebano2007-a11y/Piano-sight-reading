// Complete v2 Level configuration: Levels 1–11 (README_v2 §5, PLAN_v2 #1–#4).
import type { IntervalMagnitude, LevelConfig } from './types';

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

/** Default number of steps for v1 quarter-note 4/4 exercises. */
export const STEPS_PER_EXERCISE = 16;
export const BEATS_PER_MEASURE = 4;
/** Number of upcoming notes visible after the current one in Wait Mode. */
export const LOOK_AHEAD = 3;

/** Base weights per interval magnitude (renormalised after filtering). */
export const MAGNITUDE_WEIGHTS: Readonly<Record<IntervalMagnitude, number>> = {
  0: 0.08, // repeated note
  1: 0.42, // second
  2: 0.24, // third
  3: 0.16, // fourth (Level 11)
  4: 0.1, // fifth (Level 11)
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
    defaultMode: 'wait',
    supportedModes: ['wait', 'flow'],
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
    defaultMode: 'wait',
    supportedModes: ['wait', 'flow'],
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
    defaultMode: 'wait',
    supportedModes: ['wait', 'flow'],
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
    defaultMode: 'wait',
    supportedModes: ['wait', 'flow'],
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
    defaultMode: 'wait',
    supportedModes: ['wait', 'flow'],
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
    defaultMode: 'wait',
    supportedModes: ['wait', 'flow'],
    allowedMagnitudes: [0, 1, 2],
    frameStarts: { treble: TREBLE_FRAMES_ALL, bass: BASS_FRAMES_ALL },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [C3, F3, C4, G4, C5],
    landmarkHintDefault: false,
  },
  {
    id: 'level-7',
    number: 7,
    name: 'Luyện nhịp thuần (Paul Harris)',
    description: 'Khuông 1 dòng, nhịp 4/4 & 3/4, phối nốt đen, trắng, cặp móc đơn và dấu lặng.',
    clefLayout: 'rhythm_single',
    generation: 'rhythm_only',
    keySignatureMode: 'fixed_C',
    defaultMode: 'rhythm_only',
    supportedModes: ['rhythm_only'],
    supportsTimeSignatureChoice: true,
    allowedMagnitudes: [],
    frameStarts: { treble: [], bass: [] },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [],
    landmarkHintDefault: false,
  },
  {
    id: 'level-8',
    number: 8,
    name: 'Giai điệu giữ nhịp',
    description: 'Khóa Sol hoặc Fa, khung 5 ngón dịch chuyển, nhịp 4/4 & 3/4 kết hợp nốt trắng và dấu lặng.',
    clefLayout: 'selectable',
    generation: 'melodic_rhythm',
    keySignatureMode: 'fixed_C',
    defaultMode: 'flow',
    supportedModes: ['flow', 'wait'],
    supportsTimeSignatureChoice: true,
    allowedMagnitudes: [0, 1, 2],
    frameStarts: { treble: TREBLE_FRAMES_ALL, bass: BASS_FRAMES_ALL },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [C3, F3, C4, G4, C5],
    landmarkHintDefault: false,
  },
  {
    id: 'level-9',
    number: 9,
    name: 'Dáng hợp âm tay trái',
    description: 'Khóa Fa: luyện 3 hợp âm khối Đô trưởng (C, F/C, G7 rút gọn) dạng nốt tròn & nốt trắng. Cần Web MIDI hoặc bàn phím giả lập.',
    clefLayout: 'bass',
    generation: 'chords_bass',
    keySignatureMode: 'fixed_C',
    defaultMode: 'wait',
    supportedModes: ['wait', 'flow'],
    requiresPolyphony: true,
    allowedMagnitudes: [],
    frameStarts: { treble: [], bass: [] },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [C3, F3],
    landmarkHintDefault: false,
  },
  {
    id: 'level-10',
    number: 10,
    name: 'Ghép 2 tay đồng thời',
    description: 'Khuông đôi: tay trái giữ hợp âm khối (nốt tròn/trắng), tay phải đánh giai điệu 5 ngón C4–G4 (nốt đen/trắng). Cần Web MIDI hoặc bàn phím giả lập.',
    clefLayout: 'grand_simultaneous',
    generation: 'two_hands_simultaneous',
    keySignatureMode: 'fixed_C',
    defaultMode: 'wait',
    supportedModes: ['wait', 'flow'],
    requiresPolyphony: true,
    allowedMagnitudes: [0, 1, 2],
    frameStarts: { treble: [C4], bass: [] },
    landmarkPools: { treble: [], bass: [] },
    anchorLandmarks: [C3, F3, C4, G4],
    landmarkHintDefault: false,
  },
  {
    id: 'level-11',
    number: 11,
    name: 'Quãng 4–5 & Dấu hóa (G / F trưởng)',
    description: 'Mở rộng bước nhảy lên quãng 4 và quãng 5 trong khung 5 ngón, chọn hóa biểu Sol trưởng (F#) hoặc Fa trưởng (Bb).',
    clefLayout: 'selectable',
    generation: 'five_finger',
    keySignatureMode: 'selectable_GF',
    defaultMode: 'wait',
    supportedModes: ['wait', 'flow'],
    allowedMagnitudes: [0, 1, 2, 3, 4],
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
