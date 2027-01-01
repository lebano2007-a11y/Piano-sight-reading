// Main application shell: complete pedagogical UX across Levels 1–7,
// Grand Staff, G/F major key signatures, responsive layout & audio calibration.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AudioSetupBar from './components/AudioSetupBar';
import FeedbackBanner from './components/FeedbackBanner';
import HandPositionHint from './components/HandPositionHint';
import InputSourceToggle, { type InputSource } from './components/InputSourceToggle';
import KeyboardMapHint from './components/KeyboardMapHint';
import LevelSelector from './components/LevelSelector';
import StaffCanvas from './components/StaffCanvas';
import SummaryModal from './components/SummaryModal';
import { getLevel } from './core/curriculum';
import { generateExercise } from './core/exerciseGenerator';
import { loadSettings, saveSettings } from './core/settings';
import type { ClefChoice, HandFrames, KeySignatureChoice } from './core/types';
import { MAX_ATTEMPTS, usePracticeEngine } from './engine/usePracticeEngine';
import { MockKeyboardInput } from './input/MockKeyboardInput';
import {
  PitchAudioInput,
  classifyAudioError,
  type AudioErrorCode,
  type AudioInputDevice,
} from './input/PitchAudioInput';
import type { PitchAudioParams } from './input/pitchUtils';

interface AudioErrorState {
  code: AudioErrorCode;
  detail?: string;
}

export default function App() {
  const initialSettings = useMemo(() => loadSettings(), []);

  const [levelId, setLevelId] = useState(initialSettings.levelId);
  const [clefChoice, setClefChoice] = useState<ClefChoice>(initialSettings.clefChoice);
  const [keySignatureChoice, setKeySignatureChoice] = useState<KeySignatureChoice>(
    initialSettings.keySignatureChoice,
  );
  const [showLandmarkHint, setShowLandmarkHint] = useState(initialSettings.showLandmarkHint);
  const [showHandGuide, setShowHandGuide] = useState(true);
  const [inputSource, setInputSource] = useState<InputSource>(initialSettings.inputSource);
  const [selectedDeviceId, setSelectedDeviceId] = useState(initialSettings.deviceId);
  const [audioParams, setAudioParams] = useState<PitchAudioParams>(initialSettings.audioParams);

  const [audioRunning, setAudioRunning] = useState(false);
  const [audioStarting, setAudioStarting] = useState(false);
  const [audioError, setAudioError] = useState<AudioErrorState | null>(null);
  const [audioDevices, setAudioDevices] = useState<AudioInputDevice[]>([]);
  const [currentFrames, setCurrentFrames] = useState<HandFrames>({});

  const previousFrames = useRef<HandFrames>({});
  const level = getLevel(levelId);

  const mockInput = useMemo(() => new MockKeyboardInput(), []);
  const audioInput = useMemo(() => new PitchAudioInput(initialSettings.audioParams), [initialSettings]);
  const activeProvider = inputSource === 'mock' ? mockInput : audioInput;

  useEffect(() => {
    saveSettings({
      levelId,
      clefChoice,
      keySignatureChoice,
      showLandmarkHint,
      inputSource,
      deviceId: selectedDeviceId,
      audioParams,
    });
  }, [levelId, clefChoice, keySignatureChoice, showLandmarkHint, inputSource, selectedDeviceId, audioParams]);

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

  useEffect(() => {
    return audioInput.onError((err) => {
      setAudioRunning(false);
      setAudioStarting(false);
      setAudioError({ code: err.code, detail: err.message });
      void refreshAudioDevices();
    });
  }, [audioInput, refreshAudioDevices]);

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
        await refreshAudioDevices();
      } catch (err) {
        const classified = classifyAudioError(err);
        audioInput.stop();
        setAudioRunning(false);
        setAudioError({ code: classified.code, detail: classified.message });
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
  const { state, stats, loadExercise, restartAttempt } = engine;
  const exercise = state.exercise;

  const newExercise = useCallback(() => {
    const generated = generateExercise(getLevel(levelId), {
      clefChoice,
      keySignatureChoice,
      previousFrames: previousFrames.current,
    });
    previousFrames.current = { ...previousFrames.current, ...generated.frames };
    setCurrentFrames(generated.frames);
    loadExercise(generated.exercise);
  }, [levelId, clefChoice, keySignatureChoice, loadExercise]);

  useEffect(() => {
    newExercise();
  }, [newExercise]);

  const handleSelectLevel = useCallback((nextLevelId: string) => {
    const next = getLevel(nextLevelId);
    setLevelId(next.id);
    setShowLandmarkHint(next.landmarkHintDefault);
    previousFrames.current = {};
  }, []);

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-3.5 overflow-x-hidden p-3 sm:gap-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-800 sm:text-2xl">Luyện đọc thị tấu Piano</h1>
          <p className="text-xs text-stone-500 sm:text-sm">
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
            className="min-h-[44px] rounded-lg bg-stone-800 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700"
          >
            Bài mới
          </button>
        </div>
      </header>

      <LevelSelector
        currentLevel={level}
        clefChoice={clefChoice}
        keySignatureChoice={keySignatureChoice}
        showLandmarkHint={showLandmarkHint}
        showHandGuide={showHandGuide}
        onSelectLevel={handleSelectLevel}
        onChangeClef={setClefChoice}
        onChangeKeySignature={setKeySignatureChoice}
        onToggleLandmarkHint={setShowLandmarkHint}
        onToggleHandGuide={() => setShowHandGuide((v) => !v)}
      />

      <main className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-paper p-3 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-stone-700">
            Level {level.number}: {level.name}
          </span>
          <span className="text-stone-500">
            Nốt {stats.completedSteps}/{stats.totalSteps} · Lượt {exercise?.attemptCount ?? 1}/{MAX_ATTEMPTS}
          </span>
        </div>

        {showHandGuide && exercise && (
          <HandPositionHint
            hintText={exercise.handPositionHint}
            frames={currentFrames}
            keySignature={exercise.keySignature}
          />
        )}

        {exercise && (
          <StaffCanvas
            steps={exercise.steps}
            clefMode={exercise.clefMode}
            keySignature={exercise.keySignature}
            showLandmarkHint={showLandmarkHint}
          />
        )}

        <FeedbackBanner feedback={state.feedback} keySignature={exercise?.keySignature} />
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

      {state.phase === 'finished' && exercise && (
        <SummaryModal
          stats={stats}
          attemptCount={exercise.attemptCount}
          levelName={`Level ${level.number} – ${level.name}`}
          onRetry={restartAttempt}
          onNewExercise={newExercise}
        />
      )}
    </div>
  );
}
