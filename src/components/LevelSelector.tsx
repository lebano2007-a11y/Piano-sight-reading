// Level selector (Levels 1–11), Wait/Flow mode switcher, clef selector,
// key signature selector, landmark/chord hint toggles, and chord window slider.
import { LEVELS } from '../core/curriculum';
import type { ClefChoice, KeySignatureChoice, LevelConfig, PracticeMode } from '../core/types';
import { MAX_CHORD_WINDOW_MS, MIN_CHORD_WINDOW_MS } from '../engine/chordMatcher';
import ModeToggle from './ModeToggle';

const CLEF_CHOICES: { value: ClefChoice; label: string }[] = [
  { value: 'treble', label: 'Khóa Sol' },
  { value: 'bass', label: 'Khóa Fa' },
  { value: 'random', label: 'Ngẫu nhiên' },
];

const KEY_CHOICES: { value: KeySignatureChoice; label: string }[] = [
  { value: 'G', label: 'Sol trưởng (1#)' },
  { value: 'F', label: 'Fa trưởng (1b)' },
  { value: 'random', label: 'Ngẫu nhiên' },
];

interface LevelSelectorProps {
  currentLevel: LevelConfig;
  practiceMode: PracticeMode;
  clefChoice: ClefChoice;
  keySignatureChoice: KeySignatureChoice;
  showLandmarkHint: boolean;
  showChordHint: boolean;
  chordWindowMs: number;
  showHandGuide: boolean;
  onSelectLevel: (levelId: string) => void;
  onChangePracticeMode: (mode: 'wait' | 'flow') => void;
  onChangeClef: (choice: ClefChoice) => void;
  onChangeKeySignature: (choice: KeySignatureChoice) => void;
  onToggleLandmarkHint: (enabled: boolean) => void;
  onToggleChordHint: (enabled: boolean) => void;
  onChangeChordWindowMs: (ms: number) => void;
  onToggleHandGuide: () => void;
}

export default function LevelSelector({
  currentLevel,
  practiceMode,
  clefChoice,
  keySignatureChoice,
  showLandmarkHint,
  showChordHint,
  chordWindowMs,
  showHandGuide,
  onSelectLevel,
  onChangePracticeMode,
  onChangeClef,
  onChangeKeySignature,
  onToggleLandmarkHint,
  onToggleChordHint,
  onChangeChordWindowMs,
  onToggleHandGuide,
}: LevelSelectorProps) {
  return (
    <section className="flex flex-col gap-2.5 rounded-xl border border-stone-200 bg-white p-3.5 shadow-sm sm:p-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="font-medium text-stone-700">Cấp độ</span>
          <select
            value={currentLevel.id}
            onChange={(e) => {
              onSelectLevel(e.target.value);
              e.currentTarget.blur();
            }}
            className="min-h-[44px] max-w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-medium text-stone-800"
          >
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {`Level ${l.number} – ${l.name}${l.requiresPolyphony ? ' [MIDI / Phím]' : ''}`}
              </option>
            ))}
          </select>
        </label>

        <ModeToggle
          mode={practiceMode}
          supportedModes={currentLevel.supportedModes}
          onChange={onChangePracticeMode}
        />

        {currentLevel.clefLayout === 'selectable' && (
          <div className="flex flex-wrap items-center gap-1 text-sm" role="radiogroup" aria-label="Chọn khóa nhạc">
            {CLEF_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={clefChoice === choice.value}
                onClick={(e) => {
                  onChangeClef(choice.value);
                  e.currentTarget.blur();
                }}
                className={`min-h-[44px] rounded-md border px-3 py-1.5 transition-colors ${
                  clefChoice === choice.value
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {choice.label}
              </button>
            ))}
          </div>
        )}

        {currentLevel.keySignatureMode === 'selectable_GF' && (
          <div className="flex flex-wrap items-center gap-1 text-sm" role="radiogroup" aria-label="Chọn hóa biểu giọng">
            {KEY_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={keySignatureChoice === choice.value}
                onClick={(e) => {
                  onChangeKeySignature(choice.value);
                  e.currentTarget.blur();
                }}
                className={`min-h-[44px] rounded-md border px-3 py-1.5 transition-colors ${
                  keySignatureChoice === choice.value
                    ? 'border-amber-600 bg-amber-600 text-white'
                    : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {choice.label}
              </button>
            ))}
          </div>
        )}

        {currentLevel.generation !== 'rhythm_only' && currentLevel.generation !== 'chords_bass' && (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 px-1 text-sm">
            <input
              type="checkbox"
              checked={showLandmarkHint}
              onChange={(e) => {
                onToggleLandmarkHint(e.target.checked);
                e.currentTarget.blur();
              }}
              className="h-5 w-5 accent-purple-500"
            />
            <span className="text-stone-700">Gợi ý Nốt mốc</span>
          </label>
        )}

        {currentLevel.requiresPolyphony && (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 px-1 text-sm">
            <input
              type="checkbox"
              checked={showChordHint}
              onChange={(e) => {
                onToggleChordHint(e.target.checked);
                e.currentTarget.blur();
              }}
              className="h-5 w-5 accent-indigo-600"
            />
            <span className="text-stone-700">Gợi ý tên hợp âm</span>
          </label>
        )}

        <button
          type="button"
          onClick={(e) => {
            onToggleHandGuide();
            e.currentTarget.blur();
          }}
          className="ml-auto min-h-[44px] rounded-md border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
        >
          {showHandGuide ? 'Ẩn vị trí đặt tay' : 'Xem vị trí đặt tay'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-stone-500">{currentLevel.description}</p>

        {currentLevel.requiresPolyphony && practiceMode === 'wait' && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
            <label className="flex items-center gap-2">
              <span className="font-medium">Cửa sổ gom hợp âm:</span>
              <input
                type="range"
                min={MIN_CHORD_WINDOW_MS}
                max={MAX_CHORD_WINDOW_MS}
                step={10}
                value={chordWindowMs}
                onChange={(e) => onChangeChordWindowMs(Number(e.target.value))}
                className="w-28 accent-indigo-600"
              />
              <span className="w-12 font-mono font-semibold text-indigo-700">{chordWindowMs}ms</span>
            </label>
            <span className="text-[11px] text-stone-400">
              (Mẹo laptop bị kẹt 4 phím: kéo lên 250–300ms rồi bấm rải nhanh tay trái + tay phải)
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
