// VexFlow 4 wrapper: renders a fixed 4-measure single staff or Grand Staff
// with optional key signature (C / G / F) and colours each note by status.
import { useLayoutEffect, useRef } from 'react';
import {
  BarlineType,
  Formatter,
  Renderer,
  Stave,
  StaveConnector,
  StaveNote,
  Voice,
  type RenderContext,
} from 'vexflow';
import { BEATS_PER_MEASURE } from '../core/curriculum';
import { midiToVexKey } from '../core/musicTheory';
import type { ClefMode, KeySignature, PracticeStep, StaffClef, StepStatus } from '../core/types';

export const STATUS_COLORS = {
  correct: '#16a34a',
  current: '#2563eb',
  wrong: '#dc2626',
  upcoming: '#1c1917',
  landmark: '#a855f7',
  hidden: 'transparent',
  rest: '#a8a29e',
} as const;

const LOGICAL_WIDTH = 1000;
const SINGLE_HEIGHT = 175;
const GRAND_HEIGHT = 290;
const SINGLE_MARGIN_X = 10;
const GRAND_MARGIN_X = 24;
const SINGLE_STAVE_Y = 48;
const GRAND_TREBLE_Y = 42;
const GRAND_BASS_Y = 158;
const MEASURES = 4;
const MARKER_HALF_WIDTH = 7;
const MARKER_HEIGHT = 11;

interface StaffCanvasProps {
  steps: readonly PracticeStep[];
  clefMode: ClefMode;
  keySignature?: KeySignature;
  showLandmarkHint: boolean;
}

interface RenderedStep {
  note: StaveNote;
  step: PracticeStep;
  stave: Stave;
}

function noteColor(step: PracticeStep, showLandmarkHint: boolean): string {
  const status: StepStatus = step.status;
  if (status === 'upcoming' && showLandmarkHint && step.isLandmark) {
    return STATUS_COLORS.landmark;
  }
  return STATUS_COLORS[status];
}

function buildMeasureNotes(
  measureSteps: readonly PracticeStep[],
  clef: StaffClef,
  keySignature: KeySignature,
  stave: Stave,
  showLandmarkHint: boolean,
  rendered: RenderedStep[],
): StaveNote[] {
  return measureSteps.map((step) => {
    const midi = (clef === 'treble' ? step.trebleMidi : step.bassMidi)[0];
    const note = new StaveNote({
      keys: [midiToVexKey(midi ?? (clef === 'treble' ? 71 : 50), keySignature)],
      duration: step.duration,
      clef,
      auto_stem: true,
    });
    const color = noteColor(step, showLandmarkHint);
    note.setStyle({ fillStyle: color, strokeStyle: color });
    if (step.status === 'hidden') {
      note.setLedgerLineStyle({ fillStyle: STATUS_COLORS.hidden, strokeStyle: STATUS_COLORS.hidden });
    }
    rendered.push({ note, step, stave });
    return note;
  });
}

function buildWholeRest(clef: StaffClef): StaveNote {
  const rest = new StaveNote({
    keys: [clef === 'treble' ? 'd/5' : 'f/3'],
    duration: 'wr',
    clef,
    align_center: true,
  });
  rest.setStyle({ fillStyle: STATUS_COLORS.rest, strokeStyle: STATUS_COLORS.rest });
  return rest;
}

function drawVoice(ctx: RenderContext, stave: Stave, notes: StaveNote[]): void {
  const voice = new Voice({ num_beats: BEATS_PER_MEASURE, beat_value: 4 });
  voice.addTickables(notes);
  new Formatter().joinVoices([voice]).formatToStave([voice], stave);
  voice.draw(ctx, stave);
}

function createFirstStave(clef: StaffClef, x: number, y: number, keySignature: KeySignature): Stave {
  const stave = new Stave(x, y, 100).addClef(clef);
  if (keySignature !== 'C') {
    stave.addKeySignature(keySignature);
  }
  stave.addTimeSignature(`${BEATS_PER_MEASURE}/4`);
  return stave;
}

/** Computes stave widths so every measure gets equal note space. */
function createRowStaves(
  clef: StaffClef,
  y: number,
  marginX: number,
  keySignature: KeySignature,
  firstExtraOverride?: number,
): Stave[] {
  const available = LOGICAL_WIDTH - marginX * 2;
  const first = createFirstStave(clef, marginX, y, keySignature);
  const firstExtra = firstExtraOverride ?? first.getNoteStartX() - first.getX();
  const probe = new Stave(0, y, 100);
  const otherExtra = probe.getNoteStartX() - probe.getX();
  const noteArea = (available - firstExtra - otherExtra * (MEASURES - 1)) / MEASURES;

  const staves: Stave[] = [first.setWidth(firstExtra + noteArea)];
  let x = marginX + firstExtra + noteArea;
  for (let m = 1; m < MEASURES; m++) {
    staves.push(new Stave(x, y, otherExtra + noteArea));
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

function renderSingleStaff(
  ctx: RenderContext,
  steps: readonly PracticeStep[],
  clef: StaffClef,
  keySignature: KeySignature,
  showLandmarkHint: boolean,
): RenderedStep[] {
  const staves = createRowStaves(clef, SINGLE_STAVE_Y, SINGLE_MARGIN_X, keySignature);
  const rendered: RenderedStep[] = [];

  staves.forEach((stave, measure) => {
    stave.setContext(ctx).draw();
    const measureSteps = steps.slice(measure * BEATS_PER_MEASURE, (measure + 1) * BEATS_PER_MEASURE);
    if (measureSteps.length === 0) return;
    const notes = buildMeasureNotes(measureSteps, clef, keySignature, stave, showLandmarkHint, rendered);
    drawVoice(ctx, stave, notes);
  });

  return rendered;
}

function renderGrandStaff(
  ctx: RenderContext,
  steps: readonly PracticeStep[],
  keySignature: KeySignature,
  showLandmarkHint: boolean,
): RenderedStep[] {
  const probeTreble = createFirstStave('treble', GRAND_MARGIN_X, GRAND_TREBLE_Y, keySignature);
  const probeBass = createFirstStave('bass', GRAND_MARGIN_X, GRAND_BASS_Y, keySignature);
  const sharedFirstExtra = Math.max(
    probeTreble.getNoteStartX() - probeTreble.getX(),
    probeBass.getNoteStartX() - probeBass.getX(),
  );

  const trebleStaves = createRowStaves('treble', GRAND_TREBLE_Y, GRAND_MARGIN_X, keySignature, sharedFirstExtra);
  const bassStaves = createRowStaves('bass', GRAND_BASS_Y, GRAND_MARGIN_X, keySignature, sharedFirstExtra);
  const rendered: RenderedStep[] = [];

  for (let measure = 0; measure < MEASURES; measure++) {
    const trebleStave = trebleStaves[measure];
    const bassStave = bassStaves[measure];
    if (!trebleStave || !bassStave) continue;

    trebleStave.setContext(ctx).draw();
    bassStave.setContext(ctx).draw();

    if (measure === 0) {
      new StaveConnector(trebleStave, bassStave).setType('brace').setContext(ctx).draw();
      new StaveConnector(trebleStave, bassStave).setType('singleLeft').setContext(ctx).draw();
    }
    if (measure < MEASURES - 1) {
      new StaveConnector(trebleStave, bassStave).setType('singleRight').setContext(ctx).draw();
    } else {
      new StaveConnector(trebleStave, bassStave).setType('boldDoubleRight').setContext(ctx).draw();
    }

    const measureSteps = steps.slice(measure * BEATS_PER_MEASURE, (measure + 1) * BEATS_PER_MEASURE);
    if (measureSteps.length === 0) continue;

    const isTrebleMeasure = measureSteps.some((s) => s.trebleMidi.length > 0);
    if (isTrebleMeasure) {
      const trebleNotes = buildMeasureNotes(measureSteps, 'treble', keySignature, trebleStave, showLandmarkHint, rendered);
      drawVoice(ctx, trebleStave, trebleNotes);
      drawVoice(ctx, bassStave, [buildWholeRest('bass')]);
    } else {
      const bassNotes = buildMeasureNotes(measureSteps, 'bass', keySignature, bassStave, showLandmarkHint, rendered);
      drawVoice(ctx, trebleStave, [buildWholeRest('treble')]);
      drawVoice(ctx, bassStave, bassNotes);
    }
  }

  return rendered;
}

function renderStaff(container: HTMLDivElement, props: Required<StaffCanvasProps>): void {
  const { steps, clefMode, keySignature, showLandmarkHint } = props;
  container.innerHTML = '';

  const isGrand = clefMode === 'grand_alternating';
  const height = isGrand ? GRAND_HEIGHT : SINGLE_HEIGHT;

  const renderer = new Renderer(container, Renderer.Backends.SVG);
  renderer.resize(LOGICAL_WIDTH, height);
  const ctx = renderer.getContext();

  const rendered = isGrand
    ? renderGrandStaff(ctx, steps, keySignature, showLandmarkHint)
    : renderSingleStaff(ctx, steps, clefMode, keySignature, showLandmarkHint);

  for (const { note, step, stave } of rendered) {
    if (step.status === 'current') {
      drawCurrentMarker(ctx, note, stave);
    } else if (step.status === 'wrong') {
      drawCurrentMarker(ctx, note, stave);
      note.getSVGElement()?.classList.add('sr-note-wrong');
    }
  }

  const svg = container.querySelector('svg');
  if (svg) {
    svg.setAttribute('viewBox', `0 0 ${LOGICAL_WIDTH} ${height}`);
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.style.width = '100%';
    svg.style.height = 'auto';
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', isGrand ? 'Khuông nhạc đôi bài tập' : 'Khuông nhạc bài tập');
  }
}

export default function StaffCanvas({
  steps,
  clefMode,
  keySignature = 'C',
  showLandmarkHint,
}: StaffCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    renderStaff(container, { steps, clefMode, keySignature, showLandmarkHint });
    return () => {
      container.innerHTML = '';
    };
  }, [steps, clefMode, keySignature, showLandmarkHint]);

  return <div ref={containerRef} className="sr-staff w-full" />;
}
