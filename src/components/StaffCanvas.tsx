// VexFlow 4 wrapper: renders a fixed 4-measure single staff, Grand Staff
// (alternating or simultaneous multi-voice), or 1-line Paul Harris rhythm staff.
// Supports 4/4 & 3/4, w/h/q/beamed-8ths, rests, block chords, chord symbols,
// timing labels ("Sớm"/"Trễ"), and exports exact beat X-anchors for PlayheadOverlay.
import { useLayoutEffect, useRef } from 'react';
import {
  BarlineType,
  Beam,
  Formatter,
  Fraction,
  Renderer,
  Stave,
  StaveConnector,
  StaveNote,
  Stem,
  Voice,
  type RenderContext,
} from 'vexflow';
import { beatsPerMeasureFor } from '../audio/metronomeMath';
import { midiToVexKey } from '../core/musicTheory';
import type {
  ClefMode,
  ExerciseMeasure,
  KeySignature,
  NotationEvent,
  PracticeStep,
  StaffClef,
  StepStatus,
  TimeSignature,
} from '../core/types';

export const STATUS_COLORS = {
  correct: '#16a34a',
  earlyLate: '#d97706',
  current: '#2563eb',
  wrong: '#dc2626',
  upcoming: '#1c1917',
  landmark: '#a855f7',
  hidden: 'transparent',
  rest: '#78716c',
} as const;

export interface BeatAnchor {
  beat: number;
  x: number;
}

export interface StaffLayoutMetrics {
  logicalWidth: number;
  logicalHeight: number;
  playheadTopY: number;
  playheadBottomY: number;
  totalBeats: number;
  anchors: BeatAnchor[];
}

const LOGICAL_WIDTH = 1000;
const SINGLE_HEIGHT = 185;
const RHYTHM_HEIGHT = 145;
const GRAND_HEIGHT = 305;
const SINGLE_MARGIN_X = 10;
const GRAND_MARGIN_X = 24;
const SINGLE_STAVE_Y = 54;
const RHYTHM_STAVE_Y = 30;
const GRAND_TREBLE_Y = 52;
const GRAND_BASS_Y = 170;
const MEASURES = 4;
const MARKER_HALF_WIDTH = 7;
const MARKER_HEIGHT = 11;

const SINGLE_LINE_CONFIG = [
  { visible: false },
  { visible: false },
  { visible: true },
  { visible: false },
  { visible: false },
];

interface StaffCanvasProps {
  steps: readonly PracticeStep[];
  measures: readonly ExerciseMeasure[];
  clefMode: ClefMode;
  timeSignature?: TimeSignature;
  keySignature?: KeySignature;
  showLandmarkHint: boolean;
  showChordHint?: boolean;
  onLayoutMetrics?: (metrics: StaffLayoutMetrics) => void;
}

interface RenderedItem {
  note: StaveNote;
  event: NotationEvent;
  step: PracticeStep | undefined;
  stave: Stave;
  topSystemStave: Stave;
  hand: 'treble' | 'bass';
}

function eventColor(event: NotationEvent, step: PracticeStep | undefined, showLandmarkHint: boolean): string {
  if (event.isRest) {
    if (step?.timingGrade === 'miss' || step?.status === 'wrong') {
      return STATUS_COLORS.wrong;
    }
    return STATUS_COLORS.rest;
  }

  if (step?.timingGrade === 'early' || step?.timingGrade === 'late') {
    return STATUS_COLORS.earlyLate;
  }
  if (step?.timingGrade === 'perfect') {
    return STATUS_COLORS.correct;
  }
  if (step?.timingGrade === 'miss') {
    return STATUS_COLORS.wrong;
  }

  const status: StepStatus = step?.status ?? 'upcoming';
  if (status === 'upcoming' && showLandmarkHint && (step?.isLandmark ?? event.isLandmark)) {
    return STATUS_COLORS.landmark;
  }
  return STATUS_COLORS[status];
}

function buildVexNote(
  event: NotationEvent,
  step: PracticeStep | undefined,
  clef: StaffClef,
  keySignature: KeySignature,
  isRhythmLine: boolean,
  showLandmarkHint: boolean,
): StaveNote {
  let keys: string[];
  if (event.isRest) {
    if (isRhythmLine) {
      keys = ['b/4'];
    } else if (event.duration === 'wr') {
      keys = [clef === 'treble' ? 'd/5' : 'f/3'];
    } else {
      keys = [clef === 'treble' ? 'b/4' : 'd/3'];
    }
  } else if (isRhythmLine) {
    keys = ['b/4'];
  } else {
    const sorted = [...event.midiNotes].sort((a, b) => a - b);
    keys = sorted.map((m) => midiToVexKey(m, keySignature));
  }

  const note = new StaveNote({
    keys,
    duration: event.duration,
    clef: isRhythmLine ? 'treble' : clef,
    auto_stem: !isRhythmLine && !event.isRest,
    stem_direction: isRhythmLine && !event.isRest ? Stem.UP : undefined,
    align_center: event.duration === 'wr',
  });

  const color = eventColor(event, step, showLandmarkHint);
  note.setStyle({ fillStyle: color, strokeStyle: color });
  if (!event.isRest && step?.status === 'hidden') {
    note.setLedgerLineStyle({ fillStyle: STATUS_COLORS.hidden, strokeStyle: STATUS_COLORS.hidden });
  }
  return note;
}

function buildBeamsForVoice(
  notes: StaveNote[],
  events: readonly NotationEvent[],
  stepById: ReadonlyMap<string, PracticeStep>,
): Beam[] {
  const hasEighths = events.some((ev) => !ev.isRest && ev.duration === '8');
  if (!hasEighths) return [];

  const noteHidden = new Map<StaveNote, boolean>();
  notes.forEach((n, i) => {
    const ev = events[i];
    const step = ev?.stepId ? stepById.get(ev.stepId) : undefined;
    noteHidden.set(n, step?.status === 'hidden');
  });

  return Beam.generateBeams(notes, {
    groups: [new Fraction(1, 4)],
    maintain_stem_directions: true,
  }).filter((beam) => beam.getNotes().every((n) => !noteHidden.get(n as StaveNote)));
}

function drawSingleVoice(
  ctx: RenderContext,
  stave: Stave,
  notes: StaveNote[],
  events: readonly NotationEvent[],
  stepById: ReadonlyMap<string, PracticeStep>,
  beatsPerMeasure: number,
): void {
  const voice = new Voice({ num_beats: beatsPerMeasure, beat_value: 4 });
  voice.addTickables(notes);
  const beams = buildBeamsForVoice(notes, events, stepById);

  new Formatter().joinVoices([voice]).formatToStave([voice], stave);
  voice.draw(ctx, stave);
  for (const beam of beams) {
    beam.setContext(ctx).draw();
  }
}

/** Formats treble & bass voices of a measure together so shared beatOffsets align vertically. */
function drawSimultaneousVoices(
  ctx: RenderContext,
  trebleStave: Stave,
  bassStave: Stave,
  trebleNotes: StaveNote[],
  trebleEvents: readonly NotationEvent[],
  bassNotes: StaveNote[],
  bassEvents: readonly NotationEvent[],
  stepById: ReadonlyMap<string, PracticeStep>,
  beatsPerMeasure: number,
): void {
  const trebleVoice = new Voice({ num_beats: beatsPerMeasure, beat_value: 4 })
    .setStave(trebleStave)
    .addTickables(trebleNotes);
  const bassVoice = new Voice({ num_beats: beatsPerMeasure, beat_value: 4 })
    .setStave(bassStave)
    .addTickables(bassNotes);

  const trebleBeams = buildBeamsForVoice(trebleNotes, trebleEvents, stepById);
  const bassBeams = buildBeamsForVoice(bassNotes, bassEvents, stepById);

  new Formatter()
    .joinVoices([trebleVoice])
    .joinVoices([bassVoice])
    .formatToStave([trebleVoice, bassVoice], trebleStave);

  trebleVoice.draw(ctx, trebleStave);
  bassVoice.draw(ctx, bassStave);
  for (const beam of [...trebleBeams, ...bassBeams]) {
    beam.setContext(ctx).draw();
  }
}

function createFirstStave(
  clef: StaffClef | 'rhythm',
  x: number,
  y: number,
  timeSignature: TimeSignature,
  keySignature: KeySignature,
): Stave {
  const stave = new Stave(x, y, 100);
  if (clef === 'rhythm') {
    stave.setConfigForLines(SINGLE_LINE_CONFIG);
  } else {
    stave.addClef(clef);
    if (keySignature !== 'C') {
      stave.addKeySignature(keySignature);
    }
  }
  stave.addTimeSignature(timeSignature);
  return stave;
}

function createRowStaves(
  clef: StaffClef | 'rhythm',
  y: number,
  marginX: number,
  timeSignature: TimeSignature,
  keySignature: KeySignature,
  firstExtraOverride?: number,
): Stave[] {
  const available = LOGICAL_WIDTH - marginX * 2;
  const first = createFirstStave(clef, marginX, y, timeSignature, keySignature);
  const firstExtra = firstExtraOverride ?? first.getNoteStartX() - first.getX();
  if (firstExtraOverride !== undefined) {
    first.setNoteStartX(marginX + firstExtraOverride);
  }
  const probe = new Stave(0, y, 100);
  const otherExtra = probe.getNoteStartX() - probe.getX();
  const noteArea = (available - firstExtra - otherExtra * (MEASURES - 1)) / MEASURES;

  const staves: Stave[] = [first.setWidth(firstExtra + noteArea)];
  let x = marginX + firstExtra + noteArea;
  for (let m = 1; m < MEASURES; m++) {
    const stave = new Stave(x, y, otherExtra + noteArea);
    if (clef === 'rhythm') {
      stave.setConfigForLines(SINGLE_LINE_CONFIG);
    }
    staves.push(stave);
    x += otherExtra + noteArea;
  }
  staves[MEASURES - 1]?.setEndBarType(BarlineType.END);
  return staves;
}

function drawCurrentMarker(ctx: RenderContext, note: StaveNote, stave: Stave): void {
  const centerX = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
  const topOfHeads = Math.min(...note.getYs()) - 6;
  const tipY = Math.min(stave.getYForLine(0), topOfHeads) - 8;
  ctx.save();
  ctx.setFillStyle(STATUS_COLORS.current);
  ctx.beginPath();
  ctx.moveTo(centerX - MARKER_HALF_WIDTH, tipY - MARKER_HEIGHT);
  ctx.lineTo(centerX + MARKER_HALF_WIDTH, tipY - MARKER_HEIGHT);
  ctx.lineTo(centerX, tipY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function appendSvgText(
  svg: SVGSVGElement,
  centerX: number,
  y: number,
  text: string,
  fill: string,
  fontSize = '12',
): void {
  const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  label.setAttribute('x', centerX.toFixed(1));
  label.setAttribute('y', y.toFixed(1));
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('fill', fill);
  label.setAttribute('font-size', fontSize);
  label.setAttribute('font-weight', '700');
  label.setAttribute('font-family', 'system-ui, -apple-system, sans-serif');
  label.textContent = text;
  svg.appendChild(label);
}

function buildBeatAnchors(
  rendered: readonly RenderedItem[],
  lastStave: Stave | undefined,
  totalBeats: number,
): BeatAnchor[] {
  const byBeat = new Map<number, number>();
  for (const item of rendered) {
    if (byBeat.has(item.event.beatOffset)) continue;
    const x = (item.note.getNoteHeadBeginX() + item.note.getNoteHeadEndX()) / 2;
    if (Number.isFinite(x)) {
      byBeat.set(item.event.beatOffset, x);
    }
  }
  if (lastStave) {
    byBeat.set(totalBeats, lastStave.getX() + lastStave.getWidth() - 12);
  }
  return Array.from(byBeat.entries())
    .map(([beat, x]) => ({ beat, x }))
    .sort((a, b) => a.beat - b.beat);
}

function renderStaff(
  container: HTMLDivElement,
  props: {
    steps: readonly PracticeStep[];
    measures: readonly ExerciseMeasure[];
    clefMode: ClefMode;
    timeSignature: TimeSignature;
    keySignature: KeySignature;
    showLandmarkHint: boolean;
    showChordHint: boolean;
  },
): StaffLayoutMetrics {
  const { steps, measures, clefMode, timeSignature, keySignature, showLandmarkHint, showChordHint } = props;
  container.innerHTML = '';

  const isGrand = clefMode === 'grand_alternating' || clefMode === 'grand_simultaneous';
  const isSimultaneous = clefMode === 'grand_simultaneous';
  const isRhythm = clefMode === 'rhythm_single';
  const height = isGrand ? GRAND_HEIGHT : isRhythm ? RHYTHM_HEIGHT : SINGLE_HEIGHT;
  const beatsPerMeasure = beatsPerMeasureFor(timeSignature);
  const totalBeats = beatsPerMeasure * MEASURES;

  const stepById = new Map<string, PracticeStep>(steps.map((s) => [s.id, s]));

  const renderer = new Renderer(container, Renderer.Backends.SVG);
  renderer.resize(LOGICAL_WIDTH, height);
  const ctx = renderer.getContext();

  const rendered: RenderedItem[] = [];
  let lastPrimaryStave: Stave | undefined;
  let playheadTopY = 20;
  let playheadBottomY = height - 20;

  if (isGrand) {
    const probeTreble = createFirstStave('treble', GRAND_MARGIN_X, GRAND_TREBLE_Y, timeSignature, keySignature);
    const probeBass = createFirstStave('bass', GRAND_MARGIN_X, GRAND_BASS_Y, timeSignature, keySignature);
    const sharedFirstExtra = Math.max(
      probeTreble.getNoteStartX() - probeTreble.getX(),
      probeBass.getNoteStartX() - probeBass.getX(),
    );

    const trebleStaves = createRowStaves('treble', GRAND_TREBLE_Y, GRAND_MARGIN_X, timeSignature, keySignature, sharedFirstExtra);
    const bassStaves = createRowStaves('bass', GRAND_BASS_Y, GRAND_MARGIN_X, timeSignature, keySignature, sharedFirstExtra);

    for (let m = 0; m < MEASURES; m++) {
      const trebleStave = trebleStaves[m];
      const bassStave = bassStaves[m];
      const measure = measures[m];
      if (!trebleStave || !bassStave) continue;

      trebleStave.setContext(ctx).draw();
      bassStave.setContext(ctx).draw();

      if (m === 0) {
        new StaveConnector(trebleStave, bassStave).setType('brace').setContext(ctx).draw();
        new StaveConnector(trebleStave, bassStave).setType('singleLeft').setContext(ctx).draw();
        playheadTopY = trebleStave.getYForLine(0) - 14;
        playheadBottomY = bassStave.getYForLine(4) + 14;
      }
      if (m < MEASURES - 1) {
        new StaveConnector(trebleStave, bassStave).setType('singleRight').setContext(ctx).draw();
      } else {
        new StaveConnector(trebleStave, bassStave).setType('boldDoubleRight').setContext(ctx).draw();
      }

      if (!measure) continue;

      const trebleNotes = measure.trebleEvents.map((ev) => {
        const step = ev.stepId ? stepById.get(ev.stepId) : undefined;
        const note = buildVexNote(ev, step, 'treble', keySignature, false, showLandmarkHint);
        if (ev.stepId) {
          rendered.push({ note, event: ev, step, stave: trebleStave, topSystemStave: trebleStave, hand: 'treble' });
        }
        return note;
      });

      const bassNotes = measure.bassEvents.map((ev) => {
        const step = ev.stepId ? stepById.get(ev.stepId) : undefined;
        const note = buildVexNote(ev, step, 'bass', keySignature, false, showLandmarkHint);
        if (ev.stepId) {
          rendered.push({ note, event: ev, step, stave: bassStave, topSystemStave: trebleStave, hand: 'bass' });
        }
        return note;
      });

      if (isSimultaneous && trebleNotes.length > 0 && bassNotes.length > 0) {
        drawSimultaneousVoices(
          ctx,
          trebleStave,
          bassStave,
          trebleNotes,
          measure.trebleEvents,
          bassNotes,
          measure.bassEvents,
          stepById,
          beatsPerMeasure,
        );
      } else {
        if (trebleNotes.length > 0) {
          drawSingleVoice(ctx, trebleStave, trebleNotes, measure.trebleEvents, stepById, beatsPerMeasure);
        }
        if (bassNotes.length > 0) {
          drawSingleVoice(ctx, bassStave, bassNotes, measure.bassEvents, stepById, beatsPerMeasure);
        }
      }
    }

    lastPrimaryStave = trebleStaves[MEASURES - 1];
  } else {
    const clefOrRhythm: StaffClef | 'rhythm' = isRhythm ? 'rhythm' : clefMode;
    const staffY = isRhythm ? RHYTHM_STAVE_Y : SINGLE_STAVE_Y;
    const staves = createRowStaves(clefOrRhythm, staffY, SINGLE_MARGIN_X, timeSignature, keySignature);

    staves.forEach((stave, m) => {
      stave.setContext(ctx).draw();
      if (m === 0) {
        playheadTopY = isRhythm ? stave.getYForLine(0) - 6 : stave.getYForLine(0) - 14;
        playheadBottomY = isRhythm ? stave.getYForLine(4) + 6 : stave.getYForLine(4) + 14;
      }

      const measure = measures[m];
      if (!measure) return;
      const events = clefMode === 'bass' ? measure.bassEvents : measure.trebleEvents;
      if (events.length === 0) return;

      const clefForNote: StaffClef = clefMode === 'bass' ? 'bass' : 'treble';
      const notes = events.map((ev) => {
        const step = ev.stepId ? stepById.get(ev.stepId) : undefined;
        const note = buildVexNote(ev, step, clefForNote, keySignature, isRhythm, showLandmarkHint);
        rendered.push({
          note,
          event: ev,
          step,
          stave,
          topSystemStave: stave,
          hand: clefForNote,
        });
        return note;
      });
      drawSingleVoice(ctx, stave, notes, events, stepById, beatsPerMeasure);
    });

    lastPrimaryStave = staves[MEASURES - 1];
  }

  const svg = container.querySelector('svg');
  const markedSteps = new Set<string>();
  const labeledTimingSteps = new Set<string>();

  for (const { note, event, step, stave, topSystemStave } of rendered) {
    if (!step) continue;

    // Draw current/wrong pointer once per step (prefer top stave on simultaneous 2-hand steps).
    if (!event.isRest && step.status === 'current' && !markedSteps.has(step.id)) {
      markedSteps.add(step.id);
      drawCurrentMarker(ctx, note, stave);
    } else if (!event.isRest && step.status === 'wrong' && !step.timingGrade) {
      if (!markedSteps.has(step.id)) {
        markedSteps.add(step.id);
        drawCurrentMarker(ctx, note, stave);
      }
      note.getSVGElement()?.classList.add('sr-note-wrong');
    }

    if (
      svg &&
      !event.isRest &&
      (step.timingGrade === 'early' || step.timingGrade === 'late') &&
      !labeledTimingSteps.has(step.id)
    ) {
      labeledTimingSteps.add(step.id);
      const centerX = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
      const labelY = isRhythm ? stave.getYForLine(0) + 2 : topSystemStave.getYForLine(0) - 10;
      appendSvgText(svg, centerX, labelY, step.timingGrade === 'early' ? 'Sớm' : 'Trễ', '#b45309', '12');
    }

    // Draw optional chord symbol above the system (e.g. "C", "F/C", "G7") when visible.
    if (svg && showChordHint && event.chordSymbol && step.status !== 'hidden') {
      const centerX = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
      const chordY = topSystemStave.getYForLine(0) - 24;
      appendSvgText(svg, centerX, chordY, event.chordSymbol, '#4338ca', '14');
    }
  }

  if (svg) {
    svg.setAttribute('viewBox', `0 0 ${LOGICAL_WIDTH} ${height}`);
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.style.width = '100%';
    svg.style.height = 'auto';
    svg.setAttribute('role', 'img');
    svg.setAttribute(
      'aria-label',
      isGrand ? 'Khuông nhạc đôi bài tập' : isRhythm ? 'Khuông luyện nhịp 1 dòng' : 'Khuông nhạc bài tập',
    );
  }

  return {
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: height,
    playheadTopY,
    playheadBottomY,
    totalBeats,
    anchors: buildBeatAnchors(rendered, lastPrimaryStave, totalBeats),
  };
}

export default function StaffCanvas({
  steps,
  measures,
  clefMode,
  timeSignature = '4/4',
  keySignature = 'C',
  showLandmarkHint,
  showChordHint = false,
  onLayoutMetrics,
}: StaffCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const metricsCallbackRef = useRef(onLayoutMetrics);
  metricsCallbackRef.current = onLayoutMetrics;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const metrics = renderStaff(container, {
      steps,
      measures,
      clefMode,
      timeSignature,
      keySignature,
      showLandmarkHint,
      showChordHint,
    });
    metricsCallbackRef.current?.(metrics);
    return () => {
      container.innerHTML = '';
    };
  }, [steps, measures, clefMode, timeSignature, keySignature, showLandmarkHint, showChordHint]);

  return <div ref={containerRef} className="sr-staff w-full" />;
}
