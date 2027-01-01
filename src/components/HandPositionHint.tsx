// Visual 5-finger hand placement guide with finger numbers (1–5) and landmark markers.
import { frameKeys, isLandmark, midiToNoteName } from '../core/musicTheory';
import type { HandFrames, StaffClef } from '../core/types';

interface HandPositionHintProps {
  hintText: string;
  frames: HandFrames;
}

function FiveFingerDiagram({ clef, startMidi }: { clef: StaffClef; startMidi: number }) {
  const keys = frameKeys(startMidi);
  // Right hand: thumb (1) on lowest -> pinky (5) on highest.
  // Left hand: pinky (5) on lowest -> thumb (1) on highest.
  const fingers = clef === 'treble' ? [1, 2, 3, 4, 5] : [5, 4, 3, 2, 1];
  const label = clef === 'treble' ? 'Tay phải (Khóa Sol)' : 'Tay trái (Khóa Fa)';

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-stone-600">{label}</span>
      <div className="inline-flex gap-1">
        {keys.map((midi, i) => {
          const landmark = isLandmark(midi);
          return (
            <div
              key={midi}
              className={`flex h-16 w-11 flex-col items-center justify-between rounded-b-md border px-1 py-1.5 shadow-xs ${
                landmark ? 'border-purple-300 bg-purple-50/70' : 'border-stone-300 bg-white'
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                  landmark ? 'bg-purple-500 text-white' : 'bg-stone-200 text-stone-700'
                }`}
                title={`Ngón ${fingers[i]}`}
              >
                {fingers[i]}
              </span>
              <span className={`text-xs font-semibold ${landmark ? 'text-purple-700' : 'text-stone-800'}`}>
                {midiToNoteName(midi)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function HandPositionHint({ hintText, frames }: HandPositionHintProps) {
  const hasFrames = frames.bass !== undefined || frames.treble !== undefined;

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-stone-200 bg-white/80 p-3">
      <div className="text-sm font-medium text-stone-700">{hintText}</div>

      {hasFrames ? (
        <div className="flex flex-wrap items-center gap-6">
          {frames.bass !== undefined && <FiveFingerDiagram clef="bass" startMidi={frames.bass} />}
          {frames.treble !== undefined && <FiveFingerDiagram clef="treble" startMidi={frames.treble} />}
          <span className="text-[11px] text-stone-500">
            Số trong vòng tròn là số ngón tay (1 = ngón cái, 5 = ngón út). Phím tím là Nốt mốc.
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-stone-500">5 Nốt mốc:</span>
          {['C3', 'F3', 'C4', 'G4', 'C5'].map((name) => (
            <span
              key={name}
              className="rounded-md border border-purple-200 bg-purple-50 px-2 py-0.5 font-mono font-semibold text-purple-700"
            >
              {name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
