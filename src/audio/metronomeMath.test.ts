import { describe, expect, it } from 'vitest';
import {
  beatDurationMs,
  beatsPerMeasureFor,
  beatToOffsetMs,
  gradeTimingDelta,
  msToBeat,
  totalExerciseBeats,
} from './metronomeMath';

describe('metronomeMath', () => {
  it('converts between beats and milliseconds accurately', () => {
    expect(beatDurationMs(60)).toBe(1000);
    expect(beatDurationMs(120)).toBe(500);
    expect(beatToOffsetMs(2.5, 60)).toBe(2500);
    expect(msToBeat(1500, 120)).toBe(3);
  });

  it('computes beats per measure and total exercise beats', () => {
    expect(beatsPerMeasureFor('4/4')).toBe(4);
    expect(beatsPerMeasureFor('3/4')).toBe(3);
    expect(totalExerciseBeats('4/4', 4)).toBe(16);
    expect(totalExerciseBeats('3/4', 4)).toBe(12);
  });

  it('grades timing deltas using +/-75ms perfect and +/-160ms early/late windows', () => {
    expect(gradeTimingDelta(0)).toBe('perfect');
    expect(gradeTimingDelta(-75)).toBe('perfect');
    expect(gradeTimingDelta(75)).toBe('perfect');
    expect(gradeTimingDelta(-76)).toBe('early');
    expect(gradeTimingDelta(-160)).toBe('early');
    expect(gradeTimingDelta(76)).toBe('late');
    expect(gradeTimingDelta(160)).toBe('late');
    expect(gradeTimingDelta(-161)).toBe('miss');
    expect(gradeTimingDelta(161)).toBe('miss');
  });
});
