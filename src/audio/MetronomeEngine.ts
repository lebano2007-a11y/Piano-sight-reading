// Web Audio API Lookahead Scheduler metronome engine (README_v2 §3.1–3.2).
// Never triggers clicks directly from setInterval; schedules oscillator clicks
// ahead on audioContext.currentTime for jitter-free timing.
import type { TimeSignature } from '../core/types';
import {
  DEFAULT_BPM,
  TOLERANCE_WINDOW_MS,
  beatDurationMs,
  beatsPerMeasureFor,
  totalExerciseBeats,
} from './metronomeMath';

const SCHEDULE_AHEAD_SEC = 0.1;
const LOOKAHEAD_INTERVAL_MS = 25;
const START_LEAD_SEC = 0.08;

export interface MetronomeRunConfig {
  bpm: number;
  timeSignature: TimeSignature;
  measures?: number;
  /** Fires on each beat (negative during count-in, 0..totalBeats-1 during play). */
  onBeat?: (beatIndex: number, isCountIn: boolean, displayBeat: number) => void;
  /** Fires once the playhead reaches beat 0 (end of count-in). */
  onPlayStart?: (originPerfMs: number) => void;
  /** Fires once all beats + final timing tolerance tail have elapsed. */
  onComplete?: () => void;
}

export class MetronomeEngine {
  private audioContext: AudioContext | null = null;
  private schedulerTimer: number | null = null;
  private uiTimers: number[] = [];

  private running = false;
  private bpm = DEFAULT_BPM;
  private beatsPerMeasure = 4;
  private totalBeats = 16;

  /** audioContext.currentTime (seconds) corresponding to beat 0 (start of measure 1). */
  private originAudioSec = 0;
  /** Calibrated fallback pair captured on start when getOutputTimestamp() is 0/unavailable. */
  private anchorAudioSec = 0;
  private anchorPerfMs = 0;

  private nextBeatToSchedule = 0;
  private config: MetronomeRunConfig | null = null;

  private ensureContext(): AudioContext {
    if (!this.audioContext || this.audioContext.state === 'closed') {
      this.audioContext = new AudioContext();
    }
    return this.audioContext;
  }

  /**
   * Maps an AudioContext timestamp (seconds) into performance.now() milliseconds
   * directly via `ctx.currentTime + baseLatency`, avoiding Chromium Windows
   * `getOutputTimestamp()` buffer offset bias (~60–80ms).
   */
  private audioSecToPerfMs(audioSec: number): number {
    const ctx = this.audioContext;
    if (ctx) {
      const latencySec =
        typeof ctx.baseLatency === 'number' && Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : 0;
      return performance.now() + (audioSec - ctx.currentTime + latencySec) * 1000;
    }
    return this.anchorPerfMs + (audioSec - this.anchorAudioSec) * 1000;
  }

  /** Returns the performance.now() timestamp corresponding to beat 0 (start of measure 1). */
  getOriginPerfMs(): number {
    return this.audioSecToPerfMs(this.originAudioSec);
  }

  /** Returns the expected performance.now() timestamp for any fractional beat offset. */
  getExpectedTimeMs(beatOffset: number): number {
    const secPerBeat = 60 / this.bpm;
    return this.audioSecToPerfMs(this.originAudioSec + beatOffset * secPerBeat);
  }

  /**
   * Returns current fractional beat relative to beat 0 (negative during count-in,
   * 0..totalBeats while playing). Used by PlayheadOverlay at 60fps.
   */
  getCurrentBeat(nowPerfMs?: number): number {
    if (!this.running) return 0;
    const now = nowPerfMs ?? performance.now();
    const elapsedMs = now - this.getOriginPerfMs();
    return elapsedMs / beatDurationMs(this.bpm);
  }

  isRunning(): boolean {
    return this.running;
  }

  private scheduleClick(timeSec: number, isAccent: boolean, isCountIn: boolean): void {
    const ctx = this.audioContext;
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // Accent on beat 1 (higher pitch & louder); subtle distinct tone during count-in.
    osc.type = isCountIn ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isAccent ? 1046.5 : 740, timeSec);

    const peakGain = isAccent ? 0.42 : 0.22;
    gain.gain.setValueAtTime(0.0001, timeSec);
    gain.gain.linearRampToValueAtTime(peakGain, timeSec + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, timeSec + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(timeSec);
    osc.stop(timeSec + 0.055);
  }

  private scheduleUiCallback(targetAudioSec: number, fn: () => void): void {
    const ctx = this.audioContext;
    if (!ctx) return;
    const latencySec =
      typeof ctx.baseLatency === 'number' && Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : 0;
    const delayMs = Math.max(0, (targetAudioSec - ctx.currentTime + latencySec) * 1000);
    const id = window.setTimeout(() => {
      if (!this.running) return;
      fn();
    }, delayMs);
    this.uiTimers.push(id);
  }

  private readonly schedulerTick = (): void => {
    if (!this.running || !this.audioContext || !this.config) return;

    const ctx = this.audioContext;
    const secPerBeat = 60 / this.bpm;
    const horizonSec = ctx.currentTime + SCHEDULE_AHEAD_SEC;

    while (this.nextBeatToSchedule < this.totalBeats) {
      const beatIndex = this.nextBeatToSchedule;
      const beatTimeSec = this.originAudioSec + beatIndex * secPerBeat;
      if (beatTimeSec > horizonSec) break;

      const isCountIn = beatIndex < 0;
      const beatInMeasure = ((beatIndex % this.beatsPerMeasure) + this.beatsPerMeasure) % this.beatsPerMeasure;
      const isAccent = beatInMeasure === 0;
      const displayBeat = beatInMeasure + 1;

      this.scheduleClick(beatTimeSec, isAccent, isCountIn);

      const onBeat = this.config.onBeat;
      if (onBeat) {
        this.scheduleUiCallback(beatTimeSec, () => onBeat(beatIndex, isCountIn, displayBeat));
      }

      if (beatIndex === 0 && this.config.onPlayStart) {
        const onPlayStart = this.config.onPlayStart;
        this.scheduleUiCallback(beatTimeSec, () => onPlayStart(this.getOriginPerfMs()));
      }

      this.nextBeatToSchedule += 1;
    }

    // Once all beats are scheduled, schedule completion after final measure + tolerance window.
    if (this.nextBeatToSchedule >= this.totalBeats) {
      const finishAudioSec = this.originAudioSec + this.totalBeats * secPerBeat + TOLERANCE_WINDOW_MS / 1000;
      const onComplete = this.config.onComplete;
      if (this.schedulerTimer !== null) {
        window.clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }
      this.scheduleUiCallback(finishAudioSec, () => {
        this.stop();
        onComplete?.();
      });
    }
  };

  async start(config: MetronomeRunConfig): Promise<void> {
    this.stop();

    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    this.config = config;
    this.bpm = config.bpm;
    this.beatsPerMeasure = beatsPerMeasureFor(config.timeSignature);
    this.totalBeats = totalExerciseBeats(config.timeSignature, config.measures ?? 4);

    const secPerBeat = 60 / this.bpm;
    this.anchorAudioSec = ctx.currentTime;
    this.anchorPerfMs = performance.now();

    // Count-in occupies beats [-beatsPerMeasure .. -1]; beat 0 starts right after count-in.
    const countInStartSec = ctx.currentTime + START_LEAD_SEC;
    this.originAudioSec = countInStartSec + this.beatsPerMeasure * secPerBeat;
    this.nextBeatToSchedule = -this.beatsPerMeasure;
    this.running = true;

    this.schedulerTick();
    this.schedulerTimer = window.setInterval(this.schedulerTick, LOOKAHEAD_INTERVAL_MS);
  }

  stop(): void {
    this.running = false;
    this.config = null;

    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    for (const id of this.uiTimers) {
      window.clearTimeout(id);
    }
    this.uiTimers = [];
  }

  dispose(): void {
    this.stop();
    if (this.audioContext) {
      const ctx = this.audioContext;
      this.audioContext = null;
      void ctx.close();
    }
  }
}
