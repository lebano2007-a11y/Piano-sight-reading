// Application shell (Stage 2): integrates real-time PitchAudioInput alongside
// MockKeyboardInput, with source toggle and AudioSetupBar calibration UI.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AudioSetupBar from './components/AudioSetupBar';
import InputSourceToggle, { type InputSource } from './components/InputSourceToggle';
import KeyboardMapHint from './components/KeyboardMapHint';
import StaffCanvas from './components/StaffCanvas';
import { LEVELS, getLevel } from './core/curriculum';
import { generateExercise, isLevelSupported } from './core/exerciseGenerator';
import { midiToNoteName } from './core/musicTheory';
import type { ClefChoice, HandFrames, StaffClef } from './core/types';
import { usePracticeEngine, type PracticeFeedback } from './engine/usePracticeEngine';
import { MockKeyboardInput } from './input/MockKeyboardInput';
import { PitchAudioInput, type AudioInputDevice } from './input/PitchAudioInput';
import { DEFAULT_AUDIO_PARAMS, type PitchAudioParams } from './input/pitchUtils';

const CLEF_CHOICES: { value: ClefChoice; label: string }[] = [
  { value: 'treble', label: 'Khóa Sol' },
  { value: 'bass', label: 'Khóa Fa' },
  { value: 'random', label: 'Ngẫu nhiên' },
];

function notesLabel(midiNotes: readonly number[]): string {
  return midiNotes.map(midiToNoteName).join(' + ');
}

function formatAudioError(err: unknown): string {
  if (err instanceof DOMException) {
    switch (err.name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
        return 'Bạn đã từ chối quyền truy cập micro. Hãy cấp quyền trong thanh địa chỉ trình duyệt rồi thử lại.';
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return 'Không tìm thấy micro hoặc thiết bị âm thanh đầu vào nào.';
      case 'NotReadableError':
        return 'Không thể mở thiết bị âm thanh (có thể đang được ứng dụng khác sử dụng).';
      case 'OverconstrainedError':
        return 'Thiết bị đã chọn không còn khả dụng. Hãy chọn lại thiết bị khác.';
      default:
        return `Lỗi âm thanh (${err.name}): ${err.message}`;
    }
  }
  if (err instanceof Error) return err.message;
  return 'Không thể khởi động micro. Vui lòng thử lại.';
}

function FeedbackLine({ feedback }: { feedback: PracticeFeedback | null }) {
  if (!feedback) {
    return <p className="text-stone-500">Đánh nốt đang tô xanh dương để bắt đầu.</p>;
  }
  if (feedback.kind === 'wrong') {
    return (
      <p className="font-medium text-red-600">
        Vừa bấm: {notesLabel(feedback.played)} — cần {notesLabel(feedback.expected)}
      </p>
    );
  }
  return <p className="font-medium text-green-600">Chính xác!</p>;
}

export default function App() {
  const [levelId, setLevelId] = useState('level-2');
  const [clefChoice, setClefChoice] = useState<ClefChoice>('treble');
  const [showLandmarkHint, setShowLandmarkHint] = useState(() => getLevel('level-2').landmarkHintDefault);
  const [inputSource, setInputSource] = useState<InputSource>('mock');
  const [audioRunning, setAudioRunning] = useState(false);
  const [audioStarting, setAudioStarting] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioDevices, setAudioDevices] = useState<AudioInputDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [audioParams, setAudioParams] = useState<PitchAudioParams>({ ...DEFAULT_AUDIO_PARAMS });

  const previousFrames = useRef<HandFrames>({});
  const level = getLevel(levelId);

  const mockInput = useMemo(() => new MockKeyboardInput(), []);
  const audioInput = useMemo(() => new PitchAudioInput(), []);
  const activeProvider = inputSource === 'mock' ? mockInput : audioInput;

  // Manage provider lifecycle when switching input sources.
  useEffect(() => {
    if (inputSource === 'mock') {
      audioInput.stop();
      setAudioRunning(false);
      setAudioStarting(false);
      setAudioError(null);
      void mockInput.start();
      return () => mockInput.stop();
    }
    mockInput.stop();
    return undefined;
  }, [inputSource, mockInput, audioInput]);

  // Ensure audio stream is released on unmount.
  useEffect(() => {
    return () => audioInput.stop();
  }, [audioInput]);

  const refreshAudioDevices = useCallback(async () => {
    try {
      const list = await PitchAudioInput.listInputDevices();
      setAudioDevices(list);
    } catch {
      // Ignore enumeration errors before permission is granted.
    }
  }, []);

  // Refresh device list when entering audio mode and whenever hardware changes.
  useEffect(() => {
    if (inputSource !== 'audio') return undefined;
    void refreshAudioDevices();

    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return undefined;
    const handleDeviceChange = () => {
      void refreshAudioDevices();
    };
    mediaDevices.addEventListener('devicechange', handleDeviceChange);
    return () => mediaDevices.removeEventListener('devicechange', handleDeviceChange);
  }, [inputSource, refreshAudioDevices]);

  const startAudio = useCallback(
    async (deviceId: string) => {
      setAudioStarting(true);
      setAudioError(null);
      try {
        await audioInput.start(deviceId || undefined);
        setAudioRunning(true);
        // Re-enumerate after permission is granted so full device labels appear.
        await refreshAudioDevices();
      } catch (err) {
        audioInput.stop();
        setAudioRunning(false);
        setAudioError(formatAudioError(err));
      } finally {
        setAudioStarting(false);
      }
    },
    [audioInput, refreshAudioDevices],
  );

  const handleToggleMic = useCallback(() => {
    if (audioRunning) {
      audioInput.stop();
      setAudioRunning(false);
      setAudioError(null);
    } else {
      void startAudio(selectedDeviceId);
    }
  }, [audioRunning, audioInput, startAudio, selectedDeviceId]);

  const handleSelectDevice = useCallback(
    (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      if (audioRunning) {
        void startAudio(deviceId);
      }
    },
    [audioRunning, startAudio],
  );

  const handleAudioParamsChange = useCallback(
    (partial: Partial<PitchAudioParams>) => {
      setAudioParams((prev) => {
        const next = { ...prev, ...partial };
        audioInput.setParams(next);
        return next;
      });
    },
    [audioInput],
  );

  const engine = usePracticeEngine(activeProvider);
  const { state, stats, loadExercise } = engine;
  const exercise = state.exercise;

  const newExercise = useCallback(() => {
    const generated = generateExercise(getLevel(levelId), {
      clefChoice,
      previousFrames: previousFrames.current,
    });
    previousFrames.current = { ...previousFrames.current, ...generated.frames };
    loadExercise(generated.exercise);
  }, [levelId, clefChoice, loadExercise]);

  useEffect(() => {
    newExercise();
  }, [newExercise]);

  const handleLevelChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const next = getLevel(event.target.value);
    setLevelId(next.id);
    setShowLandmarkHint(next.landmarkHintDefault);
    previousFrames.current = {};
    event.currentTarget.blur();
  };

  const staffClef: StaffClef | null =
    exercise && (exercise.clefMode === 'treble' || exercise.clefMode === 'bass') ? exercise.clefMode : null;

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-800">Luyện đọc thị tấu Piano</h1>
          <p className="text-sm text-stone-500">
            {inputSource === 'mock'
              ? 'Nguồn vào: Bàn phím máy tính (giả lập)'
              : 'Nguồn vào: Micro / Line-in (thời gian thực)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <InputSourceToggle source={inputSource} onChange={setInputSource} />
          <button
            type="button"
            onClick={(e) => {
              newExercise();
              e.currentTarget.blur();
            }}
            className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700"
          >
            Bài mới
          </button>
        </div>
      </header>

      <section className="flex flex-wrap items-center gap-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <label className="flex items-center gap-2 text-sm">
          <span className="font-medium text-stone-700">Cấp độ</span>
          <select
            value={levelId}
            onChange={handleLevelChange}
            className="rounded-md border border-stone-300 bg-white px-2 py-1.5"
          >
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id} disabled={!isLevelSupported(l)}>
                {`Level ${l.number} – ${l.name}${isLevelSupported(l) ? '' : ' (sắp có)'}`}
              </option>
            ))}
          </select>
        </label>

        {level.clefLayout === 'selectable' && (
          <div className="flex items-center gap-1 text-sm" role="radiogroup" aria-label="Chọn khóa nhạc">
            {CLEF_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={clefChoice === choice.value}
                onClick={(e) => {
                  setClefChoice(choice.value);
                  e.currentTarget.blur();
                }}
                className={`rounded-md border px-3 py-1.5 ${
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

        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showLandmarkHint}
            onChange={(e) => {
              setShowLandmarkHint(e.target.checked);
              e.currentTarget.blur();
            }}
            className="h-4 w-4 accent-purple-500"
          />
          <span className="text-stone-700">Gợi ý Nốt mốc</span>
        </label>

        <p className="w-full text-xs text-stone-500">{level.description}</p>
      </section>

      <main className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-paper p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium text-stone-700">{exercise?.handPositionHint}</span>
          <span className="text-stone-500">
            Nốt {stats.completedSteps}/{stats.totalSteps} · Lượt {exercise?.attemptCount ?? 1}/2
          </span>
        </div>

        {exercise && staffClef && (
          <StaffCanvas steps={exercise.steps} clef={staffClef} showLandmarkHint={showLandmarkHint} />
        )}

        <div className="min-h-6 text-base" aria-live="polite">
          <FeedbackLine feedback={state.feedback} />
        </div>

        {state.phase === 'finished' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-green-200 bg-green-50 p-3">
            <p className="text-green-800">
              <strong>Hoàn thành bài!</strong> Chính xác: {Math.round(stats.accuracy * 100)}% · Tốc độ trung bình:{' '}
              {stats.secondsPerNote !== null ? `${stats.secondsPerNote.toFixed(2)} giây/nốt` : '—'}
            </p>
            <button
              type="button"
              onClick={(e) => {
                newExercise();
                e.currentTarget.blur();
              }}
              className="rounded-lg bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700"
            >
              Bài mới
            </button>
          </div>
        )}
      </main>

      {inputSource === 'audio' ? (
        <AudioSetupBar
          audioInput={audioInput}
          isRunning={audioRunning}
          isStarting={audioStarting}
          error={audioError}
          devices={audioDevices}
          selectedDeviceId={selectedDeviceId}
          params={audioParams}
          onToggleMic={handleToggleMic}
          onSelectDevice={handleSelectDevice}
          onParamsChange={handleAudioParamsChange}
        />
      ) : (
        <KeyboardMapHint />
      )}
    </div>
  );
}
