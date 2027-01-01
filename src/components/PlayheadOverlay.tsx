// Lightweight 60fps SVG playhead & flashing Count-in overlay positioned directly
// over StaffCanvas using its exact logical viewBox and beat X-anchors.
// Updates the SVG line DOM transform directly inside rAF without controlling
// `transform` via JSX, so note-status re-renders never snap the playhead back.
import { useEffect, useRef } from 'react';
import type { BeatAnchor, StaffLayoutMetrics } from './StaffCanvas';

interface PlayheadOverlayProps {
  metrics: StaffLayoutMetrics | null;
  isPlaying: boolean;
  countInBeat: number | null;
  getCurrentBeat: () => number;
}

function interpolateBeatX(beat: number, anchors: readonly BeatAnchor[]): number {
  if (anchors.length === 0) return 0;
  const first = anchors[0]!;
  if (beat <= first.beat) return first.x;

  const last = anchors[anchors.length - 1]!;
  if (beat >= last.beat) return last.x;

  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i]!;
    const b = anchors[i + 1]!;
    if (beat >= a.beat && beat <= b.beat) {
      const span = b.beat - a.beat;
      if (span <= 0) return a.x;
      const t = (beat - a.beat) / span;
      return a.x + t * (b.x - a.x);
    }
  }
  return last.x;
}

export default function PlayheadOverlay({
  metrics,
  isPlaying,
  countInBeat,
  getCurrentBeat,
}: PlayheadOverlayProps) {
  const lineRef = useRef<SVGLineElement>(null);
  const metricsRef = useRef(metrics);
  const getCurrentBeatRef = useRef(getCurrentBeat);
  metricsRef.current = metrics;
  getCurrentBeatRef.current = getCurrentBeat;

  const hasMetrics = metrics !== null;

  useEffect(() => {
    if (!isPlaying || !hasMetrics) return undefined;

    let rafId = 0;
    const updatePosition = () => {
      const line = lineRef.current;
      const currentMetrics = metricsRef.current;
      if (line && currentMetrics) {
        const beat = Math.max(0, getCurrentBeatRef.current());
        const x = interpolateBeatX(beat, currentMetrics.anchors);
        line.setAttribute('transform', `translate(${x.toFixed(2)}, 0)`);
      }
    };

    const tick = () => {
      updatePosition();
      rafId = window.requestAnimationFrame(tick);
    };

    updatePosition();
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, hasMetrics]);

  return (
    <div className="pointer-events-none absolute inset-0">
      {metrics && isPlaying && (
        <svg
          viewBox={`0 0 ${metrics.logicalWidth} ${metrics.logicalHeight}`}
          className="h-auto w-full"
          aria-hidden="true"
        >
          <line
            ref={lineRef}
            x1={0}
            x2={0}
            y1={metrics.playheadTopY}
            y2={metrics.playheadBottomY}
            stroke="#2563eb"
            strokeWidth={3}
            strokeOpacity={0.75}
            strokeLinecap="round"
          />
        </svg>
      )}

      {countInBeat !== null && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            key={countInBeat}
            className="flex h-20 w-20 animate-pulse flex-col items-center justify-center rounded-2xl border-2 border-blue-500 bg-white/90 shadow-lg"
          >
            <span className="text-[10px] font-semibold tracking-wider text-blue-600 uppercase">Đếm vào</span>
            <span className="text-4xl leading-none font-extrabold text-blue-700">{countInBeat}</span>
          </div>
        </div>
      )}
    </div>
  );
}
