// Real-time polyphonic Web MIDI API input (Note On / Note Off, hot-plug device
// detection, active notes tracking). Ignores Sustain Pedal (CC 64) per PLAN_v2 #9.
import { NoteEmitter, type InputProvider, type NoteEvent } from './InputProvider';
import { parseMidiMessage } from './midiParser';

// Minimal W3C Web MIDI interfaces to avoid DOM-lib version discrepancies.
interface WebMidiMessageEvent {
  readonly data: Uint8Array | null;
  readonly timeStamp: number;
}

interface WebMidiInputPort {
  readonly id: string;
  readonly name?: string | null;
  readonly manufacturer?: string | null;
  readonly state: 'connected' | 'disconnected';
  onmidimessage: ((event: WebMidiMessageEvent) => void) | null;
}

interface WebMidiConnectionEvent {
  readonly port: { readonly id?: string; readonly type?: string; readonly state?: string } | null;
}

interface WebMidiAccess {
  readonly inputs: ReadonlyMap<string, WebMidiInputPort>;
  onstatechange: ((event: WebMidiConnectionEvent) => void) | null;
}

interface NavigatorWithMidi {
  requestMIDIAccess?: (options?: { sysex?: boolean }) => Promise<WebMidiAccess>;
}

export type MidiErrorCode =
  | 'unsupported'
  | 'permission_denied'
  | 'device_unavailable'
  | 'device_disconnected'
  | 'unknown';

export class MidiInputError extends Error {
  readonly code: MidiErrorCode;

  constructor(code: MidiErrorCode, message: string) {
    super(message);
    this.name = 'MidiInputError';
    this.code = code;
  }
}

export function classifyMidiError(err: unknown): MidiInputError {
  if (err instanceof MidiInputError) return err;
  if (err instanceof DOMException) {
    if (err.name === 'SecurityError' || err.name === 'NotAllowedError') {
      return new MidiInputError('permission_denied', err.message);
    }
    return new MidiInputError('unknown', `${err.name}: ${err.message}`);
  }
  if (err instanceof Error) {
    return new MidiInputError('unknown', err.message);
  }
  return new MidiInputError('unknown', 'Unknown MIDI error');
}

export interface MidiInputDevice {
  id: string;
  name: string;
  manufacturer: string;
}

export type MidiDevicesListener = (devices: readonly MidiInputDevice[]) => void;
export type MidiActiveNotesListener = (activeMidiNotes: readonly number[]) => void;
export type MidiErrorListener = (error: MidiInputError) => void;

function sortedNotes(notes: ReadonlySet<number>): number[] {
  return Array.from(notes).sort((a, b) => a - b);
}

export class WebMidiInput implements InputProvider {
  readonly supportsPolyphony = true;

  private readonly attackEmitter = new NoteEmitter();
  private readonly releaseEmitter = new NoteEmitter();
  private readonly deviceListeners = new Set<MidiDevicesListener>();
  private readonly activeListeners = new Set<MidiActiveNotesListener>();
  private readonly errorListeners = new Set<MidiErrorListener>();

  private midiAccess: WebMidiAccess | null = null;
  private boundPorts = new Set<WebMidiInputPort>();
  private activeNotes = new Set<number>();
  private selectedDeviceId: string | undefined = undefined;
  private running = false;
  private startGeneration = 0;

  static isSupported(): boolean {
    if (typeof navigator === 'undefined') return false;
    return typeof (navigator as NavigatorWithMidi).requestMIDIAccess === 'function';
  }

  isRunning(): boolean {
    return this.running;
  }

  getActiveNotes(): ReadonlySet<number> {
    return this.activeNotes;
  }

  getDevices(): MidiInputDevice[] {
    if (!this.midiAccess) return [];
    const list: MidiInputDevice[] = [];
    let unnamedIndex = 0;
    for (const port of this.midiAccess.inputs.values()) {
      if (port.state !== 'connected') continue;
      unnamedIndex += 1;
      list.push({
        id: port.id,
        name: port.name?.trim() || `Cổng MIDI #${unnamedIndex}`,
        manufacturer: port.manufacturer?.trim() || '',
      });
    }
    return list;
  }

  onNoteAttack(callback: (event: NoteEvent) => void): () => void {
    return this.attackEmitter.subscribe(callback);
  }

  onNoteRelease(callback: (event: NoteEvent) => void): () => void {
    return this.releaseEmitter.subscribe(callback);
  }

  onDevicesChange(callback: MidiDevicesListener): () => void {
    this.deviceListeners.add(callback);
    callback(this.getDevices());
    return () => {
      this.deviceListeners.delete(callback);
    };
  }

  onActiveNotesChange(callback: MidiActiveNotesListener): () => void {
    this.activeListeners.add(callback);
    callback(sortedNotes(this.activeNotes));
    return () => {
      this.activeListeners.delete(callback);
    };
  }

  onError(callback: MidiErrorListener): () => void {
    this.errorListeners.add(callback);
    return () => {
      this.errorListeners.delete(callback);
    };
  }

  private emitDevices(): void {
    const devices = this.getDevices();
    for (const listener of this.deviceListeners) {
      listener(devices);
    }
  }

  private emitActiveNotes(): void {
    const snapshot = sortedNotes(this.activeNotes);
    for (const listener of this.activeListeners) {
      listener(snapshot);
    }
  }

  private emitError(error: MidiInputError): void {
    for (const listener of this.errorListeners) {
      listener(error);
    }
  }

  private readonly handleMidiMessage = (event: WebMidiMessageEvent): void => {
    if (!this.running || !event.data) return;
    const parsed = parseMidiMessage(event.data);
    if (!parsed) return;

    const timestamp = event.timeStamp > 0 ? event.timeStamp : performance.now();

    if (parsed.type === 'note_on') {
      this.activeNotes.add(parsed.midi);
      this.attackEmitter.emit({
        midiNotes: [parsed.midi],
        timestamp,
        isNewAttack: true,
      });
      this.emitActiveNotes();
      return;
    }

    // note_off
    const wasActive = this.activeNotes.delete(parsed.midi);
    if (wasActive) {
      this.releaseEmitter.emit({
        midiNotes: [parsed.midi],
        timestamp,
        isNewAttack: false,
      });
      this.emitActiveNotes();
    }
  };

  private readonly handleStateChange = (): void => {
    if (!this.running || !this.midiAccess) return;
    this.emitDevices();

    // If a specific device was selected and just disconnected, release stuck notes and report.
    if (this.selectedDeviceId) {
      const target = this.midiAccess.inputs.get(this.selectedDeviceId);
      if (!target || target.state !== 'connected') {
        this.releaseAllActiveNotes();
        this.detachPorts();
        this.emitError(new MidiInputError('device_disconnected', 'Selected MIDI device disconnected.'));
        return;
      }
    }

    // Re-bind ports so hot-plugged keyboards work immediately.
    this.bindConnectedPorts();
  };

  private detachPorts(): void {
    for (const port of this.boundPorts) {
      port.onmidimessage = null;
    }
    this.boundPorts.clear();
  }

  private releaseAllActiveNotes(): void {
    if (this.activeNotes.size === 0) return;
    const toRelease = sortedNotes(this.activeNotes);
    this.activeNotes.clear();
    const now = performance.now();
    for (const midi of toRelease) {
      this.releaseEmitter.emit({
        midiNotes: [midi],
        timestamp: now,
        isNewAttack: false,
      });
    }
    this.emitActiveNotes();
  }

  private bindConnectedPorts(): void {
    if (!this.midiAccess) return;
    this.detachPorts();

    if (this.selectedDeviceId) {
      const port = this.midiAccess.inputs.get(this.selectedDeviceId);
      if (port && port.state === 'connected') {
        port.onmidimessage = this.handleMidiMessage;
        this.boundPorts.add(port);
      }
      return;
    }

    for (const port of this.midiAccess.inputs.values()) {
      if (port.state === 'connected') {
        port.onmidimessage = this.handleMidiMessage;
        this.boundPorts.add(port);
      }
    }
  }

  async start(deviceId?: string): Promise<void> {
    this.stop();
    const generation = ++this.startGeneration;

    if (!WebMidiInput.isSupported()) {
      throw new MidiInputError('unsupported', 'Web MIDI API is not supported in this browser.');
    }

    let access = this.midiAccess;
    if (!access) {
      try {
        const nav = navigator as NavigatorWithMidi;
        access = await nav.requestMIDIAccess!({ sysex: false });
      } catch (err) {
        throw classifyMidiError(err);
      }
    }

    if (generation !== this.startGeneration) return;

    this.midiAccess = access;
    this.selectedDeviceId = deviceId || undefined;

    if (this.selectedDeviceId) {
      const target = access.inputs.get(this.selectedDeviceId);
      if (!target || target.state !== 'connected') {
        this.emitDevices();
        throw new MidiInputError('device_unavailable', 'Selected MIDI device is not connected.');
      }
    }

    this.running = true;
    access.onstatechange = this.handleStateChange;
    this.bindConnectedPorts();
    this.emitDevices();
    this.emitActiveNotes();
  }

  stop(): void {
    this.startGeneration += 1;
    this.running = false;
    this.selectedDeviceId = undefined;

    if (this.midiAccess) {
      this.midiAccess.onstatechange = null;
    }
    this.detachPorts();
    this.releaseAllActiveNotes();
  }
}
