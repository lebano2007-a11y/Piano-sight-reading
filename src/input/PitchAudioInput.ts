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

export type AudioErrorCode =
  | 'insecure_context'
  | 'unsupported'
  | 'permission_denied'
  | 'device_not_found'
  | 'device_busy'
  | 'device_unavailable'
  | 'device_disconnected'
  | 'unknown';

export class AudioInputError extends Error {
  readonly code: AudioErrorCode;

  constructor(code: AudioErrorCode, message: string) {
    super(message);
    this.name = 'AudioInputError';
    this.code = code;
  }
}

export function classifyAudioError(err: unknown): AudioInputError {
  if (err instanceof AudioInputError) return err;
  if (err instanceof DOMException) {
    switch (err.name) {
      case 'NotAllowedError':
      case 'PermissionDeniedError':
        return new AudioInputError('permission_denied', err.message);
      case 'NotFoundError':
      case 'DevicesNotFoundError':
        return new AudioInputError('device_not_found', err.message);
      case 'NotReadableError':
      case 'TrackStartError':
        return new AudioInputError('device_busy', err.message);
      case 'OverconstrainedError':
        return new AudioInputError('device_unavailable', err.message);
      default:
        return new AudioInputError('unknown', `${err.name}: ${err.message}`);
    }
  }
  if (err instanceof Error) {
    return new AudioInputError('unknown', err.message);
  }
  return new AudioInputError('unknown', 'Unknown audio error');
}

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
export type AudioErrorListener = (error: AudioInputError) => void;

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
  readonly supportsPolyphony = false;
  private readonly noteEmitter = new NoteEmitter();
  private readonly debugListeners = new Set<DebugListener>();
  private readonly errorListeners = new Set<AudioErrorListener>();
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

  static isSecureContextAvailable(): boolean {
    return typeof window === 'undefined' ? true : window.isSecureContext;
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

  onError(callback: AudioErrorListener): () => void {
    this.errorListeners.add(callback);
    return () => {
      this.errorListeners.delete(callback);
    };
  }

  private emitDebug(frame: AudioDebugFrame): void {
    for (const listener of this.debugListeners) {
      listener(frame);
    }
  }

  private emitError(error: AudioInputError): void {
    for (const listener of this.errorListeners) {
      listener(error);
    }
  }

  private readonly handleTrackEnded = (): void => {
    if (!this.running) return;
    this.stop();
    this.emitError(new AudioInputError('device_disconnected', 'Audio input track ended unexpectedly.'));
  };

  private readonly handleVisibilityChange = (): void => {
    if (!document.hidden && this.running && this.audioContext?.state === 'suspended') {
      void this.audioContext.resume();
    }
  };

  async start(deviceId?: string): Promise<void> {
    this.stop();
    const generation = ++this.startGeneration;

    if (!PitchAudioInput.isSecureContextAvailable()) {
      throw new AudioInputError('insecure_context', 'Microphone access requires HTTPS or localhost.');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new AudioInputError('unsupported', 'Browser does not support navigator.mediaDevices.getUserMedia.');
    }

    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    };

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
        video: false,
      });
    } catch (err) {
      throw classifyAudioError(err);
    }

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

    for (const track of stream.getTracks()) {
      track.addEventListener('ended', this.handleTrackEnded);
    }
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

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
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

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
        track.removeEventListener('ended', this.handleTrackEnded);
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
