// Pure DSP / detection helpers used by PitchAudioInput.
// Kept free of Web Audio API dependencies so every rule can be unit-tested.

export const DEFAULT_NOISE_GATE = 0.015;
export const DEFAULT_ONSET_RATIO = 1.45;
export const DEFAULT_CLARITY_THRESHOLD = 0.9;
export const MIN_PITCH_HZ = 55;
export const MAX_PITCH_HZ = 2100;
export const STABILITY_FRAMES = 3;
export const ONSET_COOLDOWN_MS = 120;
export const ENVELOPE_WINDOW_MS = 100;
export const SILENCE_RESET_RATIO = 0.6;
export const SILENCE_RESET_FRAMES = 3;

export interface PitchAudioParams {
  noiseGate: number;
  onsetRatio: number;
  clarityThreshold: number;
}

export const DEFAULT_AUDIO_PARAMS: PitchAudioParams = {
  noiseGate: DEFAULT_NOISE_GATE,
  onsetRatio: DEFAULT_ONSET_RATIO,
  clarityThreshold: DEFAULT_CLARITY_THRESHOLD,
};

/** Computes root-mean-square amplitude of a time-domain audio buffer. */
export function computeRms(buffer: ArrayLike<number>): number {
  const len = buffer.length;
  if (len === 0) return 0;
  let sumSquares = 0;
  for (let i = 0; i < len; i++) {
    const sample = buffer[i] ?? 0;
    sumSquares += sample * sample;
  }
  return Math.sqrt(sumSquares / len);
}

/** Converts a frequency in Hz to the nearest MIDI note number (A4 = 440 Hz = 69). */
export function frequencyToMidi(frequency: number): number {
  return Math.round(69 + 12 * Math.log2(frequency / 440));
}

/**
 * Requires the same MIDI pitch across `requiredFrames` consecutive frames
 * before reporting it as stable. Filters transient octave jumps and attack noise.
 */
export class StabilityBuffer {
  private readonly requiredFrames: number;
  private candidateMidi: number | null = null;
  private streak = 0;

  constructor(requiredFrames = STABILITY_FRAMES) {
    this.requiredFrames = requiredFrames;
  }

  push(midi: number | null): number | null {
    if (midi === null) {
      this.candidateMidi = null;
      this.streak = 0;
      return null;
    }
    if (midi === this.candidateMidi) {
      this.streak += 1;
    } else {
      this.candidateMidi = midi;
      this.streak = 1;
    }
    return this.streak >= this.requiredFrames ? midi : null;
  }

  reset(): void {
    this.candidateMidi = null;
    this.streak = 0;
  }
}

interface RmsSample {
  timestamp: number;
  rms: number;
}

export interface OnsetConfig {
  noiseGate: number;
  onsetRatio: number;
  cooldownMs: number;
  envelopeWindowMs: number;
  silenceResetRatio: number;
  silenceResetFrames: number;
}

/**
 * Decides whether a stable pitch frame represents a new note attack.
 * - Pitch change (`stableMidi !== lastActiveMidi`) triggers immediately.
 * - Same pitch triggers only when `rms > prevRms * onsetRatio` and `cooldownMs`
 *   has elapsed, where `prevRms` is the minimum RMS over the last ~100 ms
 *   (PLAN.md decision #23).
 * - Resets `lastActiveMidi` after 3 consecutive frames below `noiseGate * 0.6`.
 */
export class OnsetDetector {
  private config: OnsetConfig;
  private lastActiveMidi: number | null = null;
  private lastTriggerTime = -Infinity;
  private silentFrames = 0;
  private rmsHistory: RmsSample[] = [];

  constructor(partial: Partial<OnsetConfig> = {}) {
    this.config = {
      noiseGate: partial.noiseGate ?? DEFAULT_NOISE_GATE,
      onsetRatio: partial.onsetRatio ?? DEFAULT_ONSET_RATIO,
      cooldownMs: partial.cooldownMs ?? ONSET_COOLDOWN_MS,
      envelopeWindowMs: partial.envelopeWindowMs ?? ENVELOPE_WINDOW_MS,
      silenceResetRatio: partial.silenceResetRatio ?? SILENCE_RESET_RATIO,
      silenceResetFrames: partial.silenceResetFrames ?? SILENCE_RESET_FRAMES,
    };
  }

  updateConfig(partial: Partial<OnsetConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  getActiveMidi(): number | null {
    return this.lastActiveMidi;
  }

  reset(): void {
    this.lastActiveMidi = null;
    this.lastTriggerTime = -Infinity;
    this.silentFrames = 0;
    this.rmsHistory = [];
  }

  /**
   * Processes one analysis frame. Returns true if a new note attack should be emitted.
   */
  process(stableMidi: number | null, rms: number, timestamp: number): boolean {
    const silenceThreshold = this.config.noiseGate * this.config.silenceResetRatio;
    if (rms < silenceThreshold) {
      this.silentFrames += 1;
      if (this.silentFrames >= this.config.silenceResetFrames) {
        this.lastActiveMidi = null;
      }
    } else {
      this.silentFrames = 0;
    }

    // Prune samples older than the envelope window before computing prevRms.
    const cutoff = timestamp - this.config.envelopeWindowMs;
    while (this.rmsHistory.length > 0 && (this.rmsHistory[0]?.timestamp ?? 0) < cutoff) {
      this.rmsHistory.shift();
    }

    let prevRms = rms;
    if (this.rmsHistory.length > 0) {
      prevRms = Infinity;
      for (const sample of this.rmsHistory) {
        if (sample.rms < prevRms) prevRms = sample.rms;
      }
    }

    this.rmsHistory.push({ timestamp, rms });

    if (stableMidi === null) {
      return false;
    }

    if (stableMidi !== this.lastActiveMidi) {
      this.lastActiveMidi = stableMidi;
      this.lastTriggerTime = timestamp;
      this.rmsHistory = [{ timestamp, rms }];
      return true;
    }

    const elapsed = timestamp - this.lastTriggerTime;
    if (prevRms > 0 && rms > prevRms * this.config.onsetRatio && elapsed >= this.config.cooldownMs) {
      this.lastTriggerTime = timestamp;
      this.rmsHistory = [{ timestamp, rms }];
      return true;
    }

    return false;
  }
}
