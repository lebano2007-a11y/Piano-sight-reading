// VexFlow 4 wrapper: renders a fixed 4-measure system and colours each note by
// its status. Hidden notes keep their slot in the formatter but are drawn
// transparent, so the layout never shifts when notes are revealed.
import { useLayoutEffect, useRef } from 'react';
import { BarlineType, Formatter, Renderer, Stave, StaveNote, Voice, type RenderContext } from 'vexflow';
import { BEATS_PER_MEASURE } from '../core/curriculum';
import { midiToVexKey } from '../core/musicTheory';
import type { PracticeStep, StaffClef, StepStatus } from '../core/types';

export const STATUS_COLORS = {
  correct: '#16a34a',
  current: '#2563eb',
  wrong: '#dc2626',
  upcoming: '#1c1917',
  landmark: '#a855f7',
  hidden: 'transparent',
} as const;

const LOGICAL_WIDTH = 1000;
const LOGICAL_HEIGHT = 170;
const MARGIN_X = 10;
const STAVE_Y = 45;
const MEASURES = 4;
const MARKER_HALF_WIDTH = 7;
const MARKER_HEIGHT = 11;

interface StaffCanvasProps {
  steps: readonly PracticeStep[];
  clef: StaffClef;
  showLandmarkHint: boolean;
}

function noteColor(step: PracticeStep, showLandmarkHint: boolean): string {
  const status: StepStatus = step.status;
  if (status === 'upcoming' && showLandmarkHint && step.isLandmark) {
    return STATUS_COLORS.landmark;
  }
  return STATUS_COLORS[status];
}

/** Computes stave widths so every measure gets the same space for notes. */
function createStaves(clef: StaffClef): Stave[] {
  const available = LOGICAL_WIDTH - MARGIN_X * 2;
  const first = new Stave(MARGIN_X, STAVE_Y, 100).addClef(clef).addTimeSignature(`${BEATS_PER_MEASURE}/4`);
  const firstExtra = first.getNoteStartX() - first.getX();
  const probe = new Stave(0, STAVE_Y, 100);
  const otherExtra = probe.getNoteStartX() - probe.getX();
  const noteArea = (available - firstExtra - otherExtra * (MEASURES - 1)) / MEASURES;

  const staves: Stave[] = [first.setWidth(firstExtra + noteArea)];
  let x = MARGIN_X + firstExtra + noteArea;
  for (let m = 1; m < MEASURES; m++) {
    const stave = new Stave(x, STAVE_Y, otherExtra + noteArea);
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

function renderStaff(container: HTMLDivElement, props: StaffCanvasProps): void {
  const { steps, clef, showLandmarkHint } = props;
  container.innerHTML = '';

  const renderer = new Renderer(container, Renderer.Backends.SVG);
  renderer.resize(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const ctx = renderer.getContext();
  const staves = createStaves(clef);

  const rendered: { note: StaveNote; step: PracticeStep; stave: Stave }[] = [];
  staves.forEach((stave, measure) => {
    stave.setContext(ctx).draw();
    const measureSteps = steps.slice(measure * BEATS_PER_MEASURE, (measure + 1) * BEATS_PER_MEASURE);
    if (measureSteps.length === 0) return;

    const notes = measureSteps.map((step) => {
      const midi = (clef === 'treble' ? step.trebleMidi : step.bassMidi)[0];
      const note = new StaveNote({
        keys: [midiToVexKey(midi ?? (clef === 'treble' ? 71 : 50))],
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

    const voice = new Voice({ num_beats: BEATS_PER_MEASURE, beat_value: 4 });
    voice.addTickables(notes);
    new Formatter().joinVoices([voice]).formatToStave([voice], stave);
    voice.draw(ctx, stave);
  });

  for (const { note, step, stave } of rendered) {
    if (step.status === 'current') drawCurrentMarker(ctx, note, stave);
    if (step.status === 'wrong') {
      drawCurrentMarker(ctx, note, stave);
      note.getSVGElement()?.classList.add('sr-note-wrong');
    }
  }

  // Make the SVG responsive: scale with the container width.
  const svg = container.querySelector('svg');
  if (svg) {
    svg.setAttribute('viewBox', `0 0 ${LOGICAL_WIDTH} ${LOGICAL_HEIGHT}`);
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.style.width = '100%';
    svg.style.height = 'auto';
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Khuông nhạc bài tập');
  }
}

export default function StaffCanvas(props: StaffCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { steps, clef, showLandmarkHint } = props;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    renderStaff(container, { steps, clef, showLandmarkHint });
    return () => {
      container.innerHTML = '';
    };
  }, [steps, clef, showLandmarkHint]);

  return <div ref={containerRef} className="sr-staff w-full" />;
}
