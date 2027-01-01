import { describe, expect, it } from 'vitest';
import { MockKeyboardInput, type KeyboardEventTargetLike } from './MockKeyboardInput';

class FakeEventTarget implements KeyboardEventTargetLike {
  private readonly handlers = new Map<string, Set<EventListener>>();

  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    const fn = typeof listener === 'function' ? listener : listener.handleEvent.bind(listener);
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    const fn = typeof listener === 'function' ? listener : listener.handleEvent.bind(listener);
    this.handlers.get(type)?.delete(fn);
  }

  dispatch(type: string, event: Record<string, unknown> = {}): void {
    const full = { preventDefault: () => undefined, repeat: false, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, target: null, ...event };
    for (const fn of this.handlers.get(type) ?? []) {
      fn(full as unknown as Event);
    }
  }
}

describe('MockKeyboardInput (polyphonic)', () => {
  it('tracks multiple simultaneous keys in activeNotes and emits attack/release', async () => {
    const target = new FakeEventTarget();
    const input = new MockKeyboardInput(target);
    const attacks: number[] = [];
    const releases: number[] = [];
    input.onNoteAttack((e) => attacks.push(e.midiNotes[0] as number));
    input.onNoteRelease((e) => releases.push(e.midiNotes[0] as number));

    await input.start();
    expect(input.supportsPolyphony).toBe(true);

    // Hold C3 (Z), E3 (C), G3 (B) together
    target.dispatch('keydown', { code: 'KeyZ' });
    target.dispatch('keydown', { code: 'KeyC' });
    target.dispatch('keydown', { code: 'KeyB' });

    expect(attacks).toEqual([48, 52, 55]);
    expect(Array.from(input.getActiveNotes()).sort((a, b) => a - b)).toEqual([48, 52, 55]);

    // Repeat event while holding must be ignored
    target.dispatch('keydown', { code: 'KeyZ', repeat: true });
    expect(attacks).toEqual([48, 52, 55]);

    // Release E3
    target.dispatch('keyup', { code: 'KeyC' });
    expect(releases).toEqual([52]);
    expect(Array.from(input.getActiveNotes()).sort((a, b) => a - b)).toEqual([48, 55]);

    input.stop();
  });

  it('releases the exact sharpened note even if Shift is released before the key', async () => {
    const target = new FakeEventTarget();
    const input = new MockKeyboardInput(target);
    const releases: number[] = [];
    input.onNoteRelease((e) => releases.push(e.midiNotes[0] as number));

    await input.start();

    // Press Shift + F -> F#4 (66)
    target.dispatch('keydown', { code: 'KeyF', shiftKey: true });
    expect(Array.from(input.getActiveNotes())).toEqual([66]);

    // Release F after Shift is already up (shiftKey: false) -> must still release 66!
    target.dispatch('keyup', { code: 'KeyF', shiftKey: false });
    expect(releases).toEqual([66]);
    expect(input.getActiveNotes().size).toBe(0);

    input.stop();
  });

  it('maps Digit7 and Backquote (`) to B2 (47) and keeps B2 active while one is still held', async () => {
    const target = new FakeEventTarget();
    const input = new MockKeyboardInput(target);
    const attacks: number[] = [];
    const releases: number[] = [];
    input.onNoteAttack((e) => attacks.push(e.midiNotes[0] as number));
    input.onNoteRelease((e) => releases.push(e.midiNotes[0] as number));

    await input.start();

    target.dispatch('keydown', { code: 'Backquote' });
    target.dispatch('keydown', { code: 'Digit7' });
    expect(attacks).toEqual([47, 47]);
    expect(Array.from(input.getActiveNotes())).toEqual([47]);

    target.dispatch('keyup', { code: 'Backquote' });
    expect(releases).toEqual([]);
    expect(Array.from(input.getActiveNotes())).toEqual([47]);

    target.dispatch('keyup', { code: 'Digit7' });
    expect(releases).toEqual([47]);
    expect(input.getActiveNotes().size).toBe(0);

    input.stop();
  });

  it('clears all active notes and emits releases on window blur', async () => {
    const target = new FakeEventTarget();
    const input = new MockKeyboardInput(target);
    const releases: number[] = [];
    input.onNoteRelease((e) => releases.push(e.midiNotes[0] as number));

    await input.start();
    target.dispatch('keydown', { code: 'KeyA' });
    target.dispatch('keydown', { code: 'KeyD' });
    expect(input.getActiveNotes().size).toBe(2);

    target.dispatch('blur');
    expect(input.getActiveNotes().size).toBe(0);
    expect(releases).toEqual([60, 64]);

    input.stop();
  });
});
