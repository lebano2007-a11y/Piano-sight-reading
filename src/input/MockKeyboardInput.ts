// Development input: simulates piano keys with the computer keyboard.
// Rows map to octaves (Z-row = octave 3, A-row = octave 4, Q-row = octave 5);
// holding Shift raises the note by a semitone. Uses `KeyboardEvent.code` so the
// mapping is independent of the keyboard layout / IME (e.g. Vietnamese Telex).
import { NoteEmitter, type InputProvider, type NoteEvent } from './InputProvider';

export interface KeyboardKeyBinding {
  code: string;
  label: string;
  midi: number;
}

const WHITE_OFFSETS: readonly number[] = [0, 2, 4, 5, 7, 9, 11];

function buildRow(codes: readonly string[], baseMidi: number): KeyboardKeyBinding[] {
  return codes.map((code, i) => ({
    code,
    label: code.replace('Key', ''),
    midi: baseMidi + (WHITE_OFFSETS[i] ?? 0),
  }));
}

/** Keyboard rows, from the highest octave (top row) to the lowest. */
export const KEYBOARD_ROWS: readonly (readonly KeyboardKeyBinding[])[] = [
  buildRow(['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU'], 72),
  buildRow(['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ'], 60),
  buildRow(['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM'], 48),
];

const CODE_TO_MIDI: ReadonlyMap<string, number> = new Map(
  KEYBOARD_ROWS.flat().map((binding) => [binding.code, binding.midi]),
);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export class MockKeyboardInput implements InputProvider {
  private readonly emitter = new NoteEmitter();
  private running = false;

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (isEditableTarget(event.target)) return;
    const baseMidi = CODE_TO_MIDI.get(event.code);
    if (baseMidi === undefined) return;

    event.preventDefault();
    const noteEvent: NoteEvent = {
      midiNotes: [event.shiftKey ? baseMidi + 1 : baseMidi],
      timestamp: performance.now(),
      isNewAttack: true,
    };
    this.emitter.emit(noteEvent);
  };

  start(): Promise<void> {
    if (!this.running) {
      window.addEventListener('keydown', this.handleKeyDown);
      this.running = true;
    }
    return Promise.resolve();
  }

  stop(): void {
    if (this.running) {
      window.removeEventListener('keydown', this.handleKeyDown);
      this.running = false;
    }
  }

  onNoteAttack(callback: (event: NoteEvent) => void): () => void {
    return this.emitter.subscribe(callback);
  }
}
