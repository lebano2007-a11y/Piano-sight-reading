// Placeholder for v2: Web MIDI API input (polyphonic, exact note-on events).
// Kept behind the same InputProvider interface so the engine needs no changes.
import { NoteEmitter, type InputProvider, type NoteEvent } from './InputProvider';

export class WebMidiInput implements InputProvider {
  private readonly emitter = new NoteEmitter();

  start(): Promise<void> {
    return Promise.reject(new Error('MIDI chưa được hỗ trợ ở phiên bản v1.'));
  }

  stop(): void {
    // Nothing to release in v1.
  }

  onNoteAttack(callback: (event: NoteEvent) => void): () => void {
    return this.emitter.subscribe(callback);
  }
}
