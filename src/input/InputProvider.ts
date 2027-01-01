// Common input abstraction: decouples signal sources (keyboard mock, audio,
// MIDI) from the practice engine.
import type { InputProvider, NoteEvent } from '../core/types';

export type { InputProvider, NoteEvent };

export type NoteListener = (event: NoteEvent) => void;

/** Minimal listener registry shared by every InputProvider implementation. */
export class NoteEmitter {
  private readonly listeners = new Set<NoteListener>();

  subscribe(listener: NoteListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: NoteEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
