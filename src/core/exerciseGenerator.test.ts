import { describe, expect, it } from 'vitest';
import { LEVELS, STEPS_PER_EXERCISE, getLevel } from './curriculum';
import { generateExercise, generateFiveFingerLine, isLevelSupported } from './exerciseGenerator';
import type { HandFrames, LevelConfig, StaffClef } from './types';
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

const SINGLE_STAFF_LEVELS: LevelConfig[] = LEVELS.filter(isLevelSupported);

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

describe('generateExercise (single staff levels)', () => {
  it.each(SINGLE_STAFF_LEVELS.map((l) => l.id))('%s produces 16 valid steps with correct initial statuses', (id) => {
    for (let seed = 1; seed <= 50; seed++) {
      const { generated } = notesOf(id, seed, 'random');
      const { steps } = generated.exercise;
      expect(steps).toHaveLength(STEPS_PER_EXERCISE);
      expect(steps.map((s) => s.status)).toEqual([
        'current',
        'upcoming',
        'upcoming',
        'upcoming',
        ...Array<string>(12).fill('hidden'),
      ]);
      steps.forEach((s) => {
        expect(s.duration).toBe('q');
        expect(s.trebleMidi.length + s.bassMidi.length).toBe(1);
      });
      expect(steps[0]?.isLandmark).toBe(true);
      expect(generated.exercise.attemptCount).toBe(1);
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

  it('every configured frame contains at least one landmark', () => {
    for (const level of LEVELS) {
      for (const clef of ['treble', 'bass'] as const) {
        for (const start of level.frameStarts[clef]) {
          expect(frameKeys(start).some(isLandmark)).toBe(true);
        }
      }
    }
  });
});
