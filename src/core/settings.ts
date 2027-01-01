// Safe localStorage persistence for user practice preferences (PLAN.md #13).
import { LEVELS } from './curriculum';
import type { ClefChoice, KeySignatureChoice } from './types';
import type { InputSource } from '../components/InputSourceToggle';
import { DEFAULT_AUDIO_PARAMS, type PitchAudioParams } from '../input/pitchUtils';

const STORAGE_KEY = 'sr_trainer_settings_v1';

export interface AppSettings {
  levelId: string;
  clefChoice: ClefChoice;
  keySignatureChoice: KeySignatureChoice;
  showLandmarkHint: boolean;
  inputSource: InputSource;
  deviceId: string;
  audioParams: PitchAudioParams;
}

export const DEFAULT_SETTINGS: AppSettings = {
  levelId: 'level-1',
  clefChoice: 'treble',
  keySignatureChoice: 'random',
  showLandmarkHint: true,
  inputSource: 'mock',
  deviceId: '',
  audioParams: { ...DEFAULT_AUDIO_PARAMS },
};

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function isValidLevelId(value: unknown): value is string {
  return typeof value === 'string' && LEVELS.some((l) => l.id === value);
}

function isValidClefChoice(value: unknown): value is ClefChoice {
  return value === 'treble' || value === 'bass' || value === 'random';
}

function isValidKeySignatureChoice(value: unknown): value is KeySignatureChoice {
  return value === 'G' || value === 'F' || value === 'random';
}

function isValidInputSource(value: unknown): value is InputSource {
  return value === 'mock' || value === 'audio';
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
      clefChoice: isValidClefChoice(obj.clefChoice) ? obj.clefChoice : DEFAULT_SETTINGS.clefChoice,
      keySignatureChoice: isValidKeySignatureChoice(obj.keySignatureChoice)
        ? obj.keySignatureChoice
        : DEFAULT_SETTINGS.keySignatureChoice,
      showLandmarkHint:
        typeof obj.showLandmarkHint === 'boolean' ? obj.showLandmarkHint : DEFAULT_SETTINGS.showLandmarkHint,
      inputSource: isValidInputSource(obj.inputSource) ? obj.inputSource : DEFAULT_SETTINGS.inputSource,
      deviceId: typeof obj.deviceId === 'string' ? obj.deviceId : DEFAULT_SETTINGS.deviceId,
      audioParams: {
        noiseGate: clamp(rawAudio.noiseGate, 0.002, 0.1, DEFAULT_AUDIO_PARAMS.noiseGate),
        onsetRatio: clamp(rawAudio.onsetRatio, 1.1, 2.5, DEFAULT_AUDIO_PARAMS.onsetRatio),
        clarityThreshold: clamp(rawAudio.clarityThreshold, 0.7, 0.98, DEFAULT_AUDIO_PARAMS.clarityThreshold),
      },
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
