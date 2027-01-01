import { describe, expect, it } from 'vitest';
import { LEVELS, STEPS_PER_EXERCISE, getLevel } from './curriculum';
import { generateExercise, generateFiveFingerLine } from './exerciseGenerator';
import type { HandFrames, StaffClef } from './types';
import { frameKeys, isLandmark, whiteIndexOf } from './musicTheory';

/** Small deterministic PRNG (mulberry32) for reproducible tests. */
function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function notesOf(levelId: string, seed: number, clef: StaffClef | 'random' = 'treble') {
  const level = getLevel(levelId);
  const generated = generateExercise(level, { rng: seededRng(seed), clefChoice: clef });
  const staff = generated.clef ?? 'treble';
  const notes = generated.exercise.steps.map((s) => (staff === 'treble' ? s.trebleMidi[0] : s.bassMidi[0]) as number);
  return { generated, notes, staff };
}

const QUARTER_NOTE_LEVELS = LEVELS.filter(
  (l) =>
    l.generation !== 'rhythm_only' &&
    l.generation !== 'melodic_rhythm' &&
    l.generation !== 'chords_bass' &&
    l.generation !== 'two_hands_simultaneous',
);

describe('generateFiveFingerLine', () => {
  it('never leaves the frame, starts on a landmark and respects the repeat rule', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const line = generateFiveFingerLine(60, 16, [0, 1, 2], seededRng(seed));
      const keys = frameKeys(60);
      expect(line).toHaveLength(16);
      expect(isLandmark(line[0] as number)).toBe(true);
      line.forEach((midi, i) => {
        expect(keys).toContain(midi);
        if (i >= 2) {
          const tripled = midi === line[i - 1] && midi === line[i - 2];
          expect(tripled).toBe(false);
        }
        if (i >= 1) {
          const delta = Math.abs(whiteIndexOf(midi) - whiteIndexOf(line[i - 1] as number));
          expect(delta).toBeLessThanOrEqual(2);
        }
      });
    }
  });

  it('only uses seconds and repeats when thirds are not allowed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const line = generateFiveFingerLine(53, 16, [0, 1], seededRng(seed));
      for (let i = 1; i < line.length; i++) {
        const delta = Math.abs(whiteIndexOf(line[i] as number) - whiteIndexOf(line[i - 1] as number));
        expect(delta).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('generateExercise', () => {
  it.each(QUARTER_NOTE_LEVELS.map((l) => l.id))('%s produces 16 valid steps with 4 measures', (id) => {
    const level = getLevel(id);
    for (let seed = 1; seed <= 40; seed++) {
      const generated = generateExercise(level, { rng: seededRng(seed), clefChoice: 'random' });
      const { steps, measures } = generated.exercise;
      expect(steps).toHaveLength(STEPS_PER_EXERCISE);
      expect(measures).toHaveLength(4);
      expect(steps.map((s) => s.status)).toEqual([
        'current',
        'upcoming',
        'upcoming',
        'upcoming',
        ...Array<string>(12).fill('hidden'),
      ]);
      steps.forEach((s, idx) => {
        expect(s.duration).toBe('q');
        expect(s.beatOffset).toBe(idx);
        expect(s.isRest).toBe(false);
        expect(s.trebleMidi.length + s.bassMidi.length).toBe(1);
      });
      expect(steps[0]?.isLandmark || (level.id === 'level-11' && generated.exercise.keySignature === 'G')).toBe(true);
      expect(generated.exercise.attemptCount).toBe(1);
    }
  });

  it('level 7 (Paul Harris rhythm-only) produces 4 valid measures in 4/4 and 3/4 with all notes visible', () => {
    const level = getLevel('level-7');
    for (const ts of ['4/4', '3/4'] as const) {
      const expectedTotal = ts === '4/4' ? 16 : 12;
      for (let seed = 1; seed <= 40; seed++) {
        const { exercise } = generateExercise(level, { rng: seededRng(seed), timeSignatureChoice: ts });
        expect(exercise.clefMode).toBe('rhythm_single');
        expect(exercise.practiceMode).toBe('rhythm_only');
        expect(exercise.timeSignature).toBe(ts);
        expect(exercise.measures).toHaveLength(4);
        expect(exercise.steps.every((s) => s.status === 'upcoming')).toBe(true);
        const totalBeats = exercise.steps.reduce((sum, s) => sum + s.durationBeats, 0);
        expect(totalBeats).toBe(expectedTotal);
        expect(exercise.steps[0]?.isRest).toBe(false);
      }
    }
  });

  it('level 8 (melodic rhythm) produces 4 valid measures in 4/4 & 3/4 inside 5-finger frames', () => {
    const level = getLevel('level-8');
    for (const ts of ['4/4', '3/4'] as const) {
      const expectedTotal = ts === '4/4' ? 16 : 12;
      for (const clef of ['treble', 'bass'] as const) {
        for (let seed = 1; seed <= 30; seed++) {
          const result = generateExercise(level, {
            rng: seededRng(seed),
            clefChoice: clef,
            timeSignatureChoice: ts,
          });
          const { exercise } = result;
          expect(exercise.clefMode).toBe(clef);
          expect(exercise.practiceMode).toBe('flow');
          expect(exercise.timeSignature).toBe(ts);
          expect(exercise.measures).toHaveLength(4);
          expect(exercise.steps.reduce((sum, s) => sum + s.durationBeats, 0)).toBe(expectedTotal);
          expect(exercise.steps[0]?.isRest).toBe(false);
          expect(exercise.steps[0]?.isLandmark).toBe(true);

          const start = result.frames[clef] as number;
          const keys = frameKeys(start);
          const playableSteps = exercise.steps.filter((s) => !s.isRest);
          expect(playableSteps.length).toBeGreaterThan(0);
          playableSteps.forEach((s) => {
            const midi = (clef === 'treble' ? s.trebleMidi[0] : s.bassMidi[0]) as number;
            expect(keys).toContain(midi);
            expect(['q', 'h']).toContain(s.duration);
          });
        }
      }
    }
  });

  it('level 1 alternates treble {C4,G4,C5} and bass {C3,F3,C4} by measure with only landmarks', () => {
    const level = getLevel('level-1');
    for (let seed = 1; seed <= 80; seed++) {
      const { exercise } = generateExercise(level, { rng: seededRng(seed) });
      expect(exercise.clefMode).toBe('grand_alternating');

      const trebleNotes: number[] = [];
      const bassNotes: number[] = [];
      exercise.steps.forEach((step, idx) => {
        expect(step.isLandmark).toBe(true);
        const measure = Math.floor(idx / 4);
        if (measure % 2 === 0) {
          expect(step.trebleMidi).toHaveLength(1);
          expect(step.bassMidi).toHaveLength(0);
          expect([60, 67, 72]).toContain(step.trebleMidi[0]);
          trebleNotes.push(step.trebleMidi[0] as number);
        } else {
          expect(step.bassMidi).toHaveLength(1);
          expect(step.trebleMidi).toHaveLength(0);
          expect([48, 53, 60]).toContain(step.bassMidi[0]);
          bassNotes.push(step.bassMidi[0] as number);
        }
      });

      for (const line of [trebleNotes, bassNotes]) {
        for (let i = 2; i < line.length; i++) {
          expect(line[i] === line[i - 1] && line[i] === line[i - 2]).toBe(false);
        }
      }
    }
  });

  it('level 2 stays in C4–G4 on treble; level 3 stays in F3–C4 on bass', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const l2 = notesOf('level-2', seed);
      expect(l2.staff).toBe('treble');
      l2.notes.forEach((n) => expect(frameKeys(60)).toContain(n));
      const l3 = notesOf('level-3', seed);
      expect(l3.staff).toBe('bass');
      l3.notes.forEach((n) => expect(frameKeys(53)).toContain(n));
    }
  });

  it('level 4 uses C4–G4 (treble) or C3–G3 (bass)', () => {
    const treble = notesOf('level-4', 7, 'treble');
    expect(treble.staff).toBe('treble');
    treble.notes.forEach((n) => expect(frameKeys(60)).toContain(n));
    const bass = notesOf('level-4', 7, 'bass');
    expect(bass.staff).toBe('bass');
    bass.notes.forEach((n) => expect(frameKeys(48)).toContain(n));
  });

  it('level 5 always changes frame compared with the previous exercise', () => {
    const level = getLevel('level-5');
    const rng = seededRng(42);
    let previous: HandFrames = {};
    for (let i = 0; i < 100; i++) {
      const clef: StaffClef = i % 2 === 0 ? 'treble' : 'bass';
      const result = generateExercise(level, { rng, clefChoice: clef, previousFrames: previous });
      const frame = result.frames[clef];
      expect(frame).toBeDefined();
      expect(frame).not.toBe(previous[clef]);
      expect(level.frameStarts[clef]).toContain(frame);
      previous = { ...previous, ...result.frames };
    }
  });

  it('level 6 alternates hands by measure with separate 5-finger frames starting on landmarks', () => {
    const level = getLevel('level-6');
    const rng = seededRng(99);
    let previous: HandFrames = {};

    for (let run = 0; run < 60; run++) {
      const result = generateExercise(level, { rng, previousFrames: previous });
      expect(result.exercise.clefMode).toBe('grand_alternating');
      expect(result.frames.treble).toBeDefined();
      expect(result.frames.bass).toBeDefined();
      expect(result.frames.treble).not.toBe(previous.treble);
      expect(result.frames.bass).not.toBe(previous.bass);

      const trebleKeys = frameKeys(result.frames.treble as number);
      const bassKeys = frameKeys(result.frames.bass as number);
      const trebleNotes: number[] = [];
      const bassNotes: number[] = [];

      result.exercise.steps.forEach((step, idx) => {
        const measure = Math.floor(idx / 4);
        if (measure % 2 === 0) {
          expect(step.trebleMidi).toHaveLength(1);
          expect(step.bassMidi).toHaveLength(0);
          expect(trebleKeys).toContain(step.trebleMidi[0]);
          trebleNotes.push(step.trebleMidi[0] as number);
        } else {
          expect(step.bassMidi).toHaveLength(1);
          expect(step.trebleMidi).toHaveLength(0);
          expect(bassKeys).toContain(step.bassMidi[0]);
          bassNotes.push(step.bassMidi[0] as number);
        }
      });

      expect(isLandmark(trebleNotes[0] as number)).toBe(true);
      expect(isLandmark(bassNotes[0] as number)).toBe(true);
      previous = result.frames;
    }
  });

  it('level 9 generates valid C, F/C, G7 bass block chords summing to 4 beats per measure', () => {
    const level = getLevel('level-9');
    const validChords = new Set(['48,52,55', '48,53,57', '47,53,55']);
    for (let seed = 1; seed <= 40; seed++) {
      const { exercise } = generateExercise(level, { rng: seededRng(seed) });
      expect(exercise.clefMode).toBe('bass');
      expect(exercise.measures).toHaveLength(4);
      for (const m of exercise.measures) {
        expect(m.bassEvents.reduce((sum, ev) => sum + ev.durationBeats, 0)).toBe(4);
        for (const ev of m.bassEvents) {
          expect(validChords.has(ev.midiNotes.join(','))).toBe(true);
          expect(['w', 'h']).toContain(ev.duration);
        }
      }
    }
  });

  it('level 10 generates simultaneous 2-hand Grand Staff with independent durations and merged beatOffsets', () => {
    const level = getLevel('level-10');
    const trebleAllowed = frameKeys(60);
    for (let seed = 1; seed <= 40; seed++) {
      const { exercise } = generateExercise(level, { rng: seededRng(seed) });
      expect(exercise.clefMode).toBe('grand_simultaneous');
      expect(exercise.measures).toHaveLength(4);
      for (const m of exercise.measures) {
        expect(m.trebleEvents.reduce((sum, ev) => sum + ev.durationBeats, 0)).toBe(4);
        expect(m.bassEvents.reduce((sum, ev) => sum + ev.durationBeats, 0)).toBe(4);
        for (const ev of m.trebleEvents) {
          expect(trebleAllowed).toContain(ev.midiNotes[0]);
          expect(ev.stepId).toBeDefined();
        }
        for (const ev of m.bassEvents) {
          expect(ev.midiNotes).toHaveLength(3);
          expect(ev.stepId).toBeDefined();
        }
      }
      // Step 0 always strikes both hands together; later steps include RH-only attacks while LH holds.
      expect(exercise.steps[0]?.trebleMidi.length).toBe(1);
      expect(exercise.steps[0]?.bassMidi.length).toBe(3);
      expect(exercise.steps.some((s) => s.trebleMidi.length === 1 && s.bassMidi.length === 0)).toBe(true);
      // Beat offsets strictly increasing
      for (let i = 1; i < exercise.steps.length; i++) {
        expect(exercise.steps[i]!.beatOffset).toBeGreaterThan(exercise.steps[i - 1]!.beatOffset);
      }
    }
  });

  it('level 11 generates valid G/F major exercises including 4th and 5th intervals inside 5-finger frames', () => {
    const level = getLevel('level-11');
    let sawFourthOrFifth = false;
    for (const keyChoice of ['G', 'F'] as const) {
      for (const clef of ['treble', 'bass'] as const) {
        for (let seed = 1; seed <= 30; seed++) {
          const result = generateExercise(level, {
            rng: seededRng(seed),
            clefChoice: clef,
            keySignatureChoice: keyChoice,
          });
          expect(result.exercise.keySignature).toBe(keyChoice);
          expect(result.clef).toBe(clef);
          const start = result.frames[clef] as number;
          const keys = frameKeys(start, keyChoice);
          expect(keys.some((k) => k % 12 === (keyChoice === 'G' ? 6 : 10))).toBe(true);
          const notes = result.exercise.steps.map((s) => (clef === 'treble' ? s.trebleMidi[0] : s.bassMidi[0]) as number);
          notes.forEach((n, idx) => {
            expect(keys).toContain(n);
            if (idx >= 1) {
              const stepDelta = Math.abs(keys.indexOf(n) - keys.indexOf(notes[idx - 1]!));
              if (stepDelta >= 3) sawFourthOrFifth = true;
            }
          });
        }
      }
    }
    expect(sawFourthOrFifth).toBe(true);
  });

  it('every configured C-major frame contains at least one landmark', () => {
    for (const level of LEVELS) {
      for (const clef of ['treble', 'bass'] as const) {
        for (const start of level.frameStarts[clef]) {
          expect(frameKeys(start).some(isLandmark)).toBe(true);
        }
      }
    }
  });
});
