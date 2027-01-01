// Development input: simulates a polyphonic piano keyboard using computer keys.
// Rows map to octaves (1-row = octave 2, Z-row = octave 3, A-row = octave 4,
// Q-row = octave 5), plus Backquote (`) as a left-hand shortcut for B2 (47).
// Holding Shift raises the note by a semitone; keydown/keyup tracking via
// `code -> midi` prevents stuck notes when Shift is released before the key.
import { NoteEmitter, type InputProvider, type NoteEvent } from './InputProvider';

export interface KeyboardKeyBinding {
  code: string;
  label: string;
  midi: number;
}

export interface KeyboardEventTargetLike {
  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void;
}

export type ActiveNotesListener = (activeMidiNotes: readonly number[]) => void;

const WHITE_OFFSETS: readonly number[] = [0, 2, 4, 5, 7, 9, 11];

function buildRow(codes: readonly string[], baseMidi: number): KeyboardKeyBinding[] {
  return codes.map((code, i) => ({
    code,
    label: code.replace(/^Key|^Digit/, ''),
    midi: baseMidi + (WHITE_OFFSETS[i] ?? 0),
  }));
}

/** Main keyboard rows, from the highest octave (Q-row) down to octave 2 (1-row). */
export const KEYBOARD_ROWS: readonly (readonly KeyboardKeyBinding[])[] = [
  buildRow(['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU'], 72),
  buildRow(['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ'], 60),
  buildRow(['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM'], 48),
  buildRow(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'], 36),
];

/** Convenience left-hand shortcut for B2 (47) used in G7 block chords (B2-F3-G3). */
export const B2_SHORTCUT_BINDING: KeyboardKeyBinding = {
  code: 'Backquote',
  label: '`',
  midi: 47,
};

const CODE_TO_MIDI: ReadonlyMap<string, number> = new Map([
  ...KEYBOARD_ROWS.flat().map((binding): [string, number] => [binding.code, binding.midi]),
  [B2_SHORTCUT_BINDING.code, B2_SHORTCUT_BINDING.midi],
]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function sortedNotes(notes: ReadonlySet<number>): number[] {
  return Array.from(notes).sort((a, b) => a - b);
}

export class MockKeyboardInput implements InputProvider {
  readonly supportsPolyphony = true;

  private readonly attackEmitter = new NoteEmitter();
  private readonly releaseEmitter = new NoteEmitter();
  private readonly activeListeners = new Set<ActiveNotesListener>();
  private readonly pressedCodeToMidi = new Map<string, number>();
  private readonly activeNotes = new Set<number>();
  private readonly target: KeyboardEventTargetLike | null;
  private running = false;

  constructor(target?: KeyboardEventTargetLike) {
    this.target = target ?? (typeof window !== 'undefined' ? window : null);
  }

  private emitActiveNotes(): void {
    const snapshot = sortedNotes(this.activeNotes);
    for (const listener of this.activeListeners) {
      listener(snapshot);
    }
  }

  private isMidiHeldByAnyCode(midi: number): boolean {
    for (const heldMidi of this.pressedCodeToMidi.values()) {
      if (heldMidi === midi) return true;
    }
    return false;
  }

  private readonly handleKeyDown = (rawEvent: Event): void => {
    const event = rawEvent as KeyboardEvent;
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (isEditableTarget(event.target)) return;
    if (this.pressedCodeToMidi.has(event.code)) return;

    const baseMidi = CODE_TO_MIDI.get(event.code);
    if (baseMidi === undefined) return;

    event.preventDefault();
    const midi = event.shiftKey ? baseMidi + 1 : baseMidi;
    this.pressedCodeToMidi.set(event.code, midi);
    this.activeNotes.add(midi);

    const noteEvent: NoteEvent = {
      midiNotes: [midi],
      timestamp: performance.now(),
      isNewAttack: true,
    };
    this.attackEmitter.emit(noteEvent);
    this.emitActiveNotes();
  };

  private readonly handleKeyUp = (rawEvent: Event): void => {
    const event = rawEvent as KeyboardEvent;
    const midi = this.pressedCodeToMidi.get(event.code);
    if (midi === undefined) return;

    this.pressedCodeToMidi.delete(event.code);
    if (!this.isMidiHeldByAnyCode(midi)) {
      this.activeNotes.delete(midi);
      const noteEvent: NoteEvent = {
        midiNotes: [midi],
        timestamp: performance.now(),
        isNewAttack: false,
      };
      this.releaseEmitter.emit(noteEvent);
    }
    this.emitActiveNotes();
  };

  private readonly handleBlur = (): void => {
    this.releaseAllActiveNotes();
  };

  private releaseAllActiveNotes(): void {
    if (this.activeNotes.size === 0 && this.pressedCodeToMidi.size === 0) return;
    const toRelease = sortedNotes(this.activeNotes);
    this.pressedCodeToMidi.clear();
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

  start(): Promise<void> {
    if (!this.running && this.target) {
      this.target.addEventListener('keydown', this.handleKeyDown);
      this.target.addEventListener('keyup', this.handleKeyUp);
      this.target.addEventListener('blur', this.handleBlur);
      this.running = true;
    }
    return Promise.resolve();
  }

  stop(): void {
    if (this.running && this.target) {
      this.target.removeEventListener('keydown', this.handleKeyDown);
      this.target.removeEventListener('keyup', this.handleKeyUp);
      this.target.removeEventListener('blur', this.handleBlur);
      this.running = false;
    }
    this.releaseAllActiveNotes();
  }

  onNoteAttack(callback: (event: NoteEvent) => void): () => void {
    return this.attackEmitter.subscribe(callback);
  }

  onNoteRelease(callback: (event: NoteEvent) => void): () => void {
    return this.releaseEmitter.subscribe(callback);
  }

  getActiveNotes(): ReadonlySet<number> {
    return this.activeNotes;
  }

  onActiveNotesChange(callback: ActiveNotesListener): () => void {
    this.activeListeners.add(callback);
    callback(sortedNotes(this.activeNotes));
    return () => {
      this.activeListeners.delete(callback);
    };
  }
}
