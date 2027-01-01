// Real-time monophonic pitch & onset detector using Web Audio API + pitchy.
// See README §6 and PLAN.md decisions #23–#26, #30.
import { PitchDetector } from 'pitchy';
import { midiToNoteName } from '../core/musicTheory';
import { NoteEmitter, type InputProvider, type NoteEvent } from './InputProvider';
import {
  DEFAULT_AUDIO_PARAMS,
  MAX_PITCH_HZ,
  MIN_PITCH_HZ,
  OnsetDetector,
  StabilityBuffer,
  computeRms,
  frequencyToMidi,
  type PitchAudioParams,
} from './pitchUtils';

const FFT_SIZE = 4096;

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export interface AudioDebugFrame {
  rms: number;
  frequency: number | null;
  clarity: number;
  midi: number | null;
  noteName: string | null;
  isPassingGate: boolean;
  isRunning: boolean;
}

export type DebugListener = (frame: AudioDebugFrame) => void;

const IDLE_DEBUG_FRAME: AudioDebugFrame = {
  rms: 0,
  frequency: null,
  clarity: 0,
  midi: null,
  noteName: null,
  isPassingGate: false,
  isRunning: false,
};

export class PitchAudioInput implements InputProvider {
  private readonly noteEmitter = new NoteEmitter();
  private readonly debugListeners = new Set<DebugListener>();
  private readonly stability = new StabilityBuffer();
  private readonly onset = new OnsetDetector();
  private readonly detector = PitchDetector.forFloat32Array(FFT_SIZE);
  private readonly buffer = new Float32Array(FFT_SIZE);

  private params: PitchAudioParams = { ...DEFAULT_AUDIO_PARAMS };
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;
  private running = false;
  private startGeneration = 0;

  constructor(initialParams?: Partial<PitchAudioParams>) {
    this.detector.minVolumeAbsolute = 0;
    if (initialParams) {
      this.setParams(initialParams);
    }
  }

  static async listInputDevices(): Promise<AudioInputDevice[]> {
    if (!navigator.mediaDevices?.enumerateDevices) {
      return [];
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    let unnamedIndex = 0;
    return devices
      .filter((d) => d.kind === 'audioinput')
      .map((d) => {
        unnamedIndex += 1;
        return {
          deviceId: d.deviceId,
          label: d.label.trim() || `Thiết bị âm thanh #${unnamedIndex}`,
        };
      });
  }

  getParams(): PitchAudioParams {
    return { ...this.params };
  }

  setParams(partial: Partial<PitchAudioParams>): void {
    this.params = { ...this.params, ...partial };
    this.onset.updateConfig({
      noiseGate: this.params.noiseGate,
      onsetRatio: this.params.onsetRatio,
    });
  }

  isRunning(): boolean {
    return this.running;
  }

  onNoteAttack(callback: (event: NoteEvent) => void): () => void {
    return this.noteEmitter.subscribe(callback);
  }

  onDebugFrame(callback: DebugListener): () => void {
    this.debugListeners.add(callback);
    return () => {
      this.debugListeners.delete(callback);
    };
  }

  private emitDebug(frame: AudioDebugFrame): void {
    for (const listener of this.debugListeners) {
      listener(frame);
    }
  }

  async start(deviceId?: string): Promise<void> {
    this.stop();
    const generation = ++this.startGeneration;

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Trình duyệt không hỗ trợ thu âm hoặc trang chưa chạy trên HTTPS / localhost.');
    }

    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    };

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: audioConstraints,
      video: false,
    });

    // If stop() or another start() was called while awaiting permission, clean up immediately.
    if (generation !== this.startGeneration) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      return;
    }

    const context = new AudioContext();
    if (context.state === 'suspended') {
      await context.resume();
    }

    if (generation !== this.startGeneration) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      void context.close();
      return;
    }

    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    source.connect(analyser);

    this.mediaStream = stream;
    this.audioContext = context;
    this.sourceNode = source;
    this.analyser = analyser;
    this.stability.reset();
    this.onset.reset();
    this.running = true;

    this.scheduleLoop();
  }

  stop(): void {
    this.startGeneration += 1;
    this.running = false;

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    this.analyser = null;
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    if (this.audioContext) {
      const ctx = this.audioContext;
      this.audioContext = null;
      void ctx.close();
    }

    this.stability.reset();
    this.onset.reset();
    this.emitDebug(IDLE_DEBUG_FRAME);
  }

  private scheduleLoop(): void {
    if (!this.running) return;
    this.rafId = window.requestAnimationFrame(this.processFrame);
  }

  private readonly processFrame = (): void => {
    if (!this.running || !this.analyser || !this.audioContext) return;

    this.analyser.getFloatTimeDomainData(this.buffer);
    const rms = computeRms(this.buffer);
    const [rawFreq, clarity] = this.detector.findPitch(this.buffer, this.audioContext.sampleRate);
    const now = performance.now();

    const isPassingGate = rms >= this.params.noiseGate;
    const isValidPitch =
      isPassingGate &&
      clarity >= this.params.clarityThreshold &&
      rawFreq >= MIN_PITCH_HZ &&
      rawFreq <= MAX_PITCH_HZ;

    const candidateMidi = isValidPitch ? frequencyToMidi(rawFreq) : null;
    const stableMidi = this.stability.push(candidateMidi);
    const triggered = this.onset.process(stableMidi, rms, now);

    if (triggered && stableMidi !== null) {
      this.noteEmitter.emit({
        midiNotes: [stableMidi],
        timestamp: now,
        isNewAttack: true,
      });
    }

    const displayMidi = stableMidi ?? candidateMidi;
    this.emitDebug({
      rms,
      frequency: rawFreq >= MIN_PITCH_HZ && rawFreq <= MAX_PITCH_HZ ? rawFreq : null,
      clarity,
      midi: displayMidi,
      noteName: displayMidi !== null ? midiToNoteName(displayMidi) : null,
      isPassingGate,
      isRunning: true,
    });

    this.scheduleLoop();
  };
}
