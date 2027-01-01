// Safe localStorage persistence for user practice preferences (v1 + v2).
import {
  DEFAULT_AUDIO_LATENCY_OFFSET_MS,
  DEFAULT_BPM,
  MAX_AUDIO_LATENCY_OFFSET_MS,
  MAX_BPM,
  MIN_AUDIO_LATENCY_OFFSET_MS,
  MIN_BPM,
} from '../audio/metronomeMath';
import { DEFAULT_CHORD_WINDOW_MS, MAX_CHORD_WINDOW_MS, MIN_CHORD_WINDOW_MS } from '../engine/chordMatcher';
import { LEVELS } from './curriculum';
import type { ClefChoice, KeySignatureChoice, TimeSignatureChoice } from './types';
import type { InputSource } from '../components/InputSourceToggle';
import { DEFAULT_AUDIO_PARAMS, type PitchAudioParams } from '../input/pitchUtils';

const STORAGE_KEY = 'sr_trainer_settings_v1';

export type PracticeModePreference = 'wait' | 'flow';

export interface AppSettings {
  levelId: string;
  practiceModeChoice: PracticeModePreference;
  clefChoice: ClefChoice;
  keySignatureChoice: KeySignatureChoice;
  timeSignatureChoice: TimeSignatureChoice;
  showLandmarkHint: boolean;
  showChordHint: boolean;
  chordWindowMs: number;
  scanEnabled: boolean;
  inputSource: InputSource;
  deviceId: string;
  midiDeviceId: string;
  audioParams: PitchAudioParams;
  bpm: number;
  audioLatencyOffsetMs: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  levelId: 'level-1',
  practiceModeChoice: 'wait',
  clefChoice: 'treble',
  keySignatureChoice: 'random',
  timeSignatureChoice: '4/4',
  showLandmarkHint: true,
  showChordHint: true,
  chordWindowMs: DEFAULT_CHORD_WINDOW_MS,
  scanEnabled: false,
  inputSource: 'mock',
  deviceId: '',
  midiDeviceId: '',
  audioParams: { ...DEFAULT_AUDIO_PARAMS },
  bpm: DEFAULT_BPM,
  audioLatencyOffsetMs: DEFAULT_AUDIO_LATENCY_OFFSET_MS,
};

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function isValidLevelId(value: unknown): value is string {
  return typeof value === 'string' && LEVELS.some((l) => l.id === value);
}

function isValidModeChoice(value: unknown): value is PracticeModePreference {
  return value === 'wait' || value === 'flow';
}

function isValidClefChoice(value: unknown): value is ClefChoice {
  return value === 'treble' || value === 'bass' || value === 'random';
}

function isValidKeySignatureChoice(value: unknown): value is KeySignatureChoice {
  return value === 'G' || value === 'F' || value === 'random';
}

function isValidTimeSignatureChoice(value: unknown): value is TimeSignatureChoice {
  return value === '4/4' || value === '3/4' || value === 'random';
}

function isValidInputSource(value: unknown): value is InputSource {
  return value === 'mock' || value === 'audio' || value === 'midi';
}

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, audioParams: { ...DEFAULT_AUDIO_PARAMS } };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_SETTINGS, audioParams: { ...DEFAULT_AUDIO_PARAMS } };
    }
    const obj = parsed as Record<string, unknown>;
    const rawAudio =
      obj.audioParams && typeof obj.audioParams === 'object'
        ? (obj.audioParams as Record<string, unknown>)
        : {};

    return {
      levelId: isValidLevelId(obj.levelId) ? obj.levelId : DEFAULT_SETTINGS.levelId,
      practiceModeChoice: isValidModeChoice(obj.practiceModeChoice)
        ? obj.practiceModeChoice
        : DEFAULT_SETTINGS.practiceModeChoice,
      clefChoice: isValidClefChoice(obj.clefChoice) ? obj.clefChoice : DEFAULT_SETTINGS.clefChoice,
      keySignatureChoice: isValidKeySignatureChoice(obj.keySignatureChoice)
        ? obj.keySignatureChoice
        : DEFAULT_SETTINGS.keySignatureChoice,
      timeSignatureChoice: isValidTimeSignatureChoice(obj.timeSignatureChoice)
        ? obj.timeSignatureChoice
        : DEFAULT_SETTINGS.timeSignatureChoice,
      showLandmarkHint:
        typeof obj.showLandmarkHint === 'boolean' ? obj.showLandmarkHint : DEFAULT_SETTINGS.showLandmarkHint,
      showChordHint: typeof obj.showChordHint === 'boolean' ? obj.showChordHint : DEFAULT_SETTINGS.showChordHint,
      chordWindowMs: Math.round(
        clamp(obj.chordWindowMs, MIN_CHORD_WINDOW_MS, MAX_CHORD_WINDOW_MS, DEFAULT_CHORD_WINDOW_MS),
      ),
      scanEnabled: typeof obj.scanEnabled === 'boolean' ? obj.scanEnabled : DEFAULT_SETTINGS.scanEnabled,
      inputSource: isValidInputSource(obj.inputSource) ? obj.inputSource : DEFAULT_SETTINGS.inputSource,
      deviceId: typeof obj.deviceId === 'string' ? obj.deviceId : DEFAULT_SETTINGS.deviceId,
      midiDeviceId: typeof obj.midiDeviceId === 'string' ? obj.midiDeviceId : DEFAULT_SETTINGS.midiDeviceId,
      audioParams: {
        noiseGate: clamp(rawAudio.noiseGate, 0.002, 0.1, DEFAULT_AUDIO_PARAMS.noiseGate),
        onsetRatio: clamp(rawAudio.onsetRatio, 1.1, 2.5, DEFAULT_AUDIO_PARAMS.onsetRatio),
        clarityThreshold: clamp(rawAudio.clarityThreshold, 0.7, 0.98, DEFAULT_AUDIO_PARAMS.clarityThreshold),
      },
      bpm: Math.round(clamp(obj.bpm, MIN_BPM, MAX_BPM, DEFAULT_BPM)),
      audioLatencyOffsetMs: Math.round(
        clamp(
          obj.audioLatencyOffsetMs,
          MIN_AUDIO_LATENCY_OFFSET_MS,
          MAX_AUDIO_LATENCY_OFFSET_MS,
          DEFAULT_AUDIO_LATENCY_OFFSET_MS,
        ),
      ),
    };
  } catch {
    return { ...DEFAULT_SETTINGS, audioParams: { ...DEFAULT_AUDIO_PARAMS } };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}
