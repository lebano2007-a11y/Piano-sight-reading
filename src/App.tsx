// Main application shell (v2 complete): Levels 1–11, Wait & Flow & Rhythm-Only Modes,
// Web MIDI + Polyphonic Keyboard Mock + v1 Monophonic Audio, 30s Scan, Grand Staff
// simultaneous polyphony, and Audio-v1 polyphony protection notice.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AudioSetupBar from './components/AudioSetupBar';
import FeedbackBanner from './components/FeedbackBanner';
import FlowControlsBar from './components/FlowControlsBar';
import HandPositionHint from './components/HandPositionHint';
import InputSourceToggle, { type InputSource } from './components/InputSourceToggle';
import KeyboardMapHint from './components/KeyboardMapHint';
import LevelSelector from './components/LevelSelector';
import MidiSetupBar from './components/MidiSetupBar';
import PlayheadOverlay from './components/PlayheadOverlay';
import PolyphonyNotice from './components/PolyphonyNotice';
import StaffCanvas, { type StaffLayoutMetrics } from './components/StaffCanvas';
import SummaryModal from './components/SummaryModal';
import { getLevel } from './core/curriculum';
import { generateExercise } from './core/exerciseGenerator';
import { loadSettings, saveSettings, type PracticeModePreference } from './core/settings';
import type { ClefChoice, HandFrames, KeySignatureChoice, PracticeMode, TimeSignatureChoice } from './core/types';
import { useFlowEngine } from './engine/useFlowEngine';
import { MAX_ATTEMPTS, usePracticeEngine } from './engine/usePracticeEngine';
import { MockKeyboardInput } from './input/MockKeyboardInput';
import {
  PitchAudioInput,
  classifyAudioError,
  type AudioErrorCode,
  type AudioInputDevice,
} from './input/PitchAudioInput';
import type { PitchAudioParams } from './input/pitchUtils';
import {
  WebMidiInput,
  classifyMidiError,
  type MidiErrorCode,
  type MidiInputDevice,
} from './input/WebMidiInput';

interface AudioErrorState {
  code: AudioErrorCode;
  detail?: string;
}

interface MidiErrorState {
  code: MidiErrorCode;
  detail?: string;
}

function inputSourceLabel(source: InputSource): string {
  switch (source) {
    case 'mock':
      return 'Nguồn vào: Bàn phím máy tính (giả lập đa âm)';
    case 'audio':
      return 'Nguồn vào: Micro / Line-in (đơn âm thời gian thực)';
    case 'midi':
      return 'Nguồn vào: Web MIDI (đàn piano điện đa âm)';
  }
}

export default function App() {
  const initialSettings = useMemo(() => loadSettings(), []);

  const [levelId, setLevelId] = useState(initialSettings.levelId);
  const [practiceModeChoice, setPracticeModeChoice] = useState<PracticeModePreference>(
    initialSettings.practiceModeChoice,
  );
  const [clefChoice, setClefChoice] = useState<ClefChoice>(initialSettings.clefChoice);
  const [keySignatureChoice, setKeySignatureChoice] = useState<KeySignatureChoice>(
    initialSettings.keySignatureChoice,
  );
  const [timeSignatureChoice, setTimeSignatureChoice] = useState<TimeSignatureChoice>(
    initialSettings.timeSignatureChoice,
  );
  const [showLandmarkHint, setShowLandmarkHint] = useState(initialSettings.showLandmarkHint);
  const [showChordHint, setShowChordHint] = useState(initialSettings.showChordHint);
  const [chordWindowMs, setChordWindowMs] = useState(initialSettings.chordWindowMs);
  const [scanEnabled, setScanEnabled] = useState(initialSettings.scanEnabled);
  const [showHandGuide, setShowHandGuide] = useState(true);
  const [inputSource, setInputSource] = useState<InputSource>(initialSettings.inputSource);
  const [selectedDeviceId, setSelectedDeviceId] = useState(initialSettings.deviceId);
  const [selectedMidiDeviceId, setSelectedMidiDeviceId] = useState(initialSettings.midiDeviceId);
  const [audioParams, setAudioParams] = useState<PitchAudioParams>(initialSettings.audioParams);
  const [bpm, setBpm] = useState(initialSettings.bpm);
  const [audioLatencyOffsetMs, setAudioLatencyOffsetMs] = useState(initialSettings.audioLatencyOffsetMs);

  const [audioRunning, setAudioRunning] = useState(false);
  const [audioStarting, setAudioStarting] = useState(false);
  const [audioError, setAudioError] = useState<AudioErrorState | null>(null);
  const [audioDevices, setAudioDevices] = useState<AudioInputDevice[]>([]);

  const [midiRunning, setMidiRunning] = useState(false);
  const [midiConnecting, setMidiConnecting] = useState(false);
  const [midiError, setMidiError] = useState<MidiErrorState | null>(null);
  const [midiDevices, setMidiDevices] = useState<readonly MidiInputDevice[]>([]);

  const [mockActiveNotes, setMockActiveNotes] = useState<readonly number[]>([]);
  const [midiActiveNotes, setMidiActiveNotes] = useState<readonly number[]>([]);
  const [currentFrames, setCurrentFrames] = useState<HandFrames>({});
  const [staffMetrics, setStaffMetrics] = useState<StaffLayoutMetrics | null>(null);

  const previousFrames = useRef<HandFrames>({});
  const level = getLevel(levelId);

  const effectiveMode: PracticeMode = level.supportedModes.includes(practiceModeChoice)
    ? practiceModeChoice
    : level.defaultMode;
  const isFlowActive = effectiveMode !== 'wait';

  const mockInput = useMemo(() => new MockKeyboardInput(), []);
  const audioInput = useMemo(() => new PitchAudioInput(initialSettings.audioParams), [initialSettings]);
  const midiInput = useMemo(() => new WebMidiInput(), []);

  const activeProvider =
    inputSource === 'mock' ? mockInput : inputSource === 'audio' ? audioInput : midiInput;
  const needsPolyphonyWarning = Boolean(level.requiresPolyphony) && !activeProvider.supportsPolyphony;

  useEffect(() => {
    saveSettings({
      levelId,
      practiceModeChoice,
      clefChoice,
      keySignatureChoice,
      timeSignatureChoice,
      showLandmarkHint,
      showChordHint,
      chordWindowMs,
      scanEnabled,
      inputSource,
      deviceId: selectedDeviceId,
      midiDeviceId: selectedMidiDeviceId,
      audioParams,
      bpm,
      audioLatencyOffsetMs,
    });
  }, [
    levelId,
    practiceModeChoice,
    clefChoice,
    keySignatureChoice,
    timeSignatureChoice,
    showLandmarkHint,
    showChordHint,
    chordWindowMs,
    scanEnabled,
    inputSource,
    selectedDeviceId,
    selectedMidiDeviceId,
    audioParams,
    bpm,
    audioLatencyOffsetMs,
  ]);

  useEffect(() => {
    if (inputSource === 'mock') {
      audioInput.stop();
      midiInput.stop();
      setAudioRunning(false);
      setAudioStarting(false);
      setAudioError(null);
      setMidiRunning(false);
      setMidiConnecting(false);
      setMidiError(null);
      void mockInput.start();
      return () => mockInput.stop();
    }

    mockInput.stop();
    if (inputSource === 'audio') {
      midiInput.stop();
      setMidiRunning(false);
      setMidiConnecting(false);
      setMidiError(null);
    } else {
      audioInput.stop();
      setAudioRunning(false);
      setAudioStarting(false);
      setAudioError(null);
    }
    return undefined;
  }, [inputSource, mockInput, audioInput, midiInput]);

  useEffect(() => {
    return () => {
      mockInput.stop();
      audioInput.stop();
      midiInput.stop();
    };
  }, [mockInput, audioInput, midiInput]);

  useEffect(() => {
    return mockInput.onActiveNotesChange(setMockActiveNotes);
  }, [mockInput]);

  useEffect(() => {
    const unsubDevices = midiInput.onDevicesChange(setMidiDevices);
    const unsubNotes = midiInput.onActiveNotesChange(setMidiActiveNotes);
    const unsubError = midiInput.onError((err) => {
      setMidiRunning(false);
      setMidiConnecting(false);
      setMidiError({ code: err.code, detail: err.message });
    });
    return () => {
      unsubDevices();
      unsubNotes();
      unsubError();
    };
  }, [midiInput]);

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

  const startMidi = useCallback(
    async (deviceId: string) => {
      setMidiConnecting(true);
      setMidiError(null);
      try {
        await midiInput.start(deviceId || undefined);
        setMidiRunning(true);
      } catch (err) {
        const classified = classifyMidiError(err);
        midiInput.stop();
        setMidiRunning(false);
        setMidiError({ code: classified.code, detail: classified.message });
      } finally {
        setMidiConnecting(false);
      }
    },
    [midiInput],
  );

  const handleToggleMidi = useCallback(() => {
    if (midiRunning) {
      midiInput.stop();
      setMidiRunning(false);
      setMidiError(null);
    } else {
      void startMidi(selectedMidiDeviceId);
    }
  }, [midiRunning, midiInput, startMidi, selectedMidiDeviceId]);

  const handleSelectMidiDevice = useCallback(
    (deviceId: string) => {
      setSelectedMidiDeviceId(deviceId);
      if (midiRunning) {
        void startMidi(deviceId);
      }
    },
    [midiRunning, startMidi],
  );

  const waitEngine = usePracticeEngine(isFlowActive ? null : activeProvider, { chordWindowMs });
  const flowEngine = useFlowEngine({
    provider: isFlowActive ? activeProvider : null,
    active: isFlowActive,
    bpm,
    latencyOffsetMs: inputSource === 'audio' ? audioLatencyOffsetMs : 0,
    scanEnabled,
  });

  const { loadExercise: loadWaitExercise, restartAttempt: restartWaitAttempt } = waitEngine;
  const { loadExercise: loadFlowExercise, restartAttempt: restartFlowAttempt, stop: stopFlow } = flowEngine;

  const newExercise = useCallback(() => {
    const currentLevel = getLevel(levelId);
    const mode: PracticeMode = currentLevel.supportedModes.includes(practiceModeChoice)
      ? practiceModeChoice
      : currentLevel.defaultMode;

    const generated = generateExercise(currentLevel, {
      clefChoice,
      keySignatureChoice,
      timeSignatureChoice,
      practiceMode: mode,
      previousFrames: previousFrames.current,
    });
    previousFrames.current = { ...previousFrames.current, ...generated.frames };
    setCurrentFrames(generated.frames);

    if (mode !== 'wait') {
      loadFlowExercise(generated.exercise);
    } else {
      stopFlow();
      loadWaitExercise(generated.exercise);
    }
  }, [
    levelId,
    practiceModeChoice,
    clefChoice,
    keySignatureChoice,
    timeSignatureChoice,
    loadFlowExercise,
    loadWaitExercise,
    stopFlow,
  ]);

  useEffect(() => {
    newExercise();
  }, [newExercise]);

  const handleSelectLevel = useCallback((nextLevelId: string) => {
    const next = getLevel(nextLevelId);
    setLevelId(next.id);
    setShowLandmarkHint(next.landmarkHintDefault);
    if (next.defaultMode === 'flow') {
      setPracticeModeChoice('flow');
    }
    previousFrames.current = {};
  }, []);

  const handleChangePracticeMode = useCallback(
    (nextMode: PracticeModePreference) => {
      stopFlow();
      setPracticeModeChoice(nextMode);
    },
    [stopFlow],
  );

  const exercise = isFlowActive ? flowEngine.exercise : waitEngine.state.exercise;
  const isFinished = isFlowActive ? flowEngine.phase === 'finished' : waitEngine.state.phase === 'finished';

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-3.5 overflow-x-hidden p-3 sm:gap-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-800 sm:text-2xl">Luyện đọc thị tấu Piano</h1>
          <p className="text-xs text-stone-500 sm:text-sm">{inputSourceLabel(inputSource)}</p>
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
        practiceMode={effectiveMode}
        clefChoice={clefChoice}
        keySignatureChoice={keySignatureChoice}
        showLandmarkHint={showLandmarkHint}
        showChordHint={showChordHint}
        chordWindowMs={chordWindowMs}
        showHandGuide={showHandGuide}
        onSelectLevel={handleSelectLevel}
        onChangePracticeMode={handleChangePracticeMode}
        onChangeClef={setClefChoice}
        onChangeKeySignature={setKeySignatureChoice}
        onToggleLandmarkHint={setShowLandmarkHint}
        onToggleChordHint={setShowChordHint}
        onChangeChordWindowMs={setChordWindowMs}
        onToggleHandGuide={() => setShowHandGuide((v) => !v)}
      />

      {needsPolyphonyWarning && <PolyphonyNotice onSwitchSource={setInputSource} />}

      <main className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-paper p-3 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-stone-700">
            Level {level.number}: {level.name}
          </span>
          <span className="text-stone-500">
            {isFlowActive ? (
              <>
                Nhịp {exercise?.timeSignature ?? '4/4'} · {bpm} BPM · Lượt {exercise?.attemptCount ?? 1}/{MAX_ATTEMPTS}
              </>
            ) : (
              <>
                Bước {waitEngine.stats.completedSteps}/{waitEngine.stats.totalSteps} · Lượt{' '}
                {exercise?.attemptCount ?? 1}/{MAX_ATTEMPTS}
              </>
            )}
          </span>
        </div>

        {isFlowActive && (
          <FlowControlsBar
            phase={flowEngine.phase}
            bpm={bpm}
            scanEnabled={scanEnabled}
            scanRemainingSec={flowEngine.scanRemainingSec}
            supportsTimeSignatureChoice={Boolean(level.supportsTimeSignatureChoice)}
            timeSignatureChoice={timeSignatureChoice}
            onStart={flowEngine.start}
            onSkipScan={flowEngine.skipScan}
            onStop={flowEngine.stop}
            onChangeBpm={setBpm}
            onToggleScan={setScanEnabled}
            onChangeTimeSignature={setTimeSignatureChoice}
          />
        )}

        {showHandGuide && exercise && (
          <HandPositionHint
            hintText={exercise.handPositionHint}
            frames={currentFrames}
            clefMode={exercise.clefMode}
            keySignature={exercise.keySignature}
            showBlockChords={Boolean(level.requiresPolyphony)}
          />
        )}

        {exercise && (
          <div className="relative">
            <StaffCanvas
              steps={exercise.steps}
              measures={exercise.measures}
              clefMode={exercise.clefMode}
              timeSignature={exercise.timeSignature}
              keySignature={exercise.keySignature}
              showLandmarkHint={showLandmarkHint}
              showChordHint={Boolean(level.requiresPolyphony) && showChordHint}
              onLayoutMetrics={setStaffMetrics}
            />
            {isFlowActive && (
              <PlayheadOverlay
                metrics={staffMetrics}
                isPlaying={flowEngine.phase === 'playing'}
                countInBeat={flowEngine.countInBeat}
                getCurrentBeat={flowEngine.getCurrentBeat}
              />
            )}
          </div>
        )}

        <FeedbackBanner
          feedback={waitEngine.state.feedback}
          flowFeedback={flowEngine.feedback}
          isFlowMode={isFlowActive}
          keySignature={exercise?.keySignature}
        />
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
          latencyOffsetMs={audioLatencyOffsetMs}
          onToggleMic={handleToggleMic}
          onSelectDevice={handleSelectDevice}
          onParamsChange={handleAudioParamsChange}
          onLatencyOffsetChange={setAudioLatencyOffsetMs}
        />
      ) : inputSource === 'midi' ? (
        <MidiSetupBar
          isRunning={midiRunning}
          isConnecting={midiConnecting}
          error={midiError}
          devices={midiDevices}
          selectedDeviceId={selectedMidiDeviceId}
          activeNotes={midiActiveNotes}
          keySignature={exercise?.keySignature}
          onToggleMidi={handleToggleMidi}
          onSelectDevice={handleSelectMidiDevice}
        />
      ) : (
        <KeyboardMapHint activeNotes={mockActiveNotes} keySignature={exercise?.keySignature} />
      )}

      {isFinished && exercise && (
        <SummaryModal
          stats={isFlowActive ? undefined : waitEngine.stats}
          flowStats={isFlowActive ? flowEngine.stats : undefined}
          attemptCount={exercise.attemptCount}
          levelName={`Level ${level.number} – ${level.name}`}
          onRetry={isFlowActive ? restartFlowAttempt : restartWaitAttempt}
          onNewExercise={newExercise}
        />
      )}
    </div>
  );
}
