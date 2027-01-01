// Visual 5-finger hand placement guide with finger numbers (1–5),
// landmark highlights, and dark-key styling for sharps/flats (F# / Bb).
import { frameKeys, isLandmark, isWhiteKey, midiToNoteName } from '../core/musicTheory';
import type { HandFrames, KeySignature, StaffClef } from '../core/types';

interface HandPositionHintProps {
  hintText: string;
  frames: HandFrames;
  keySignature?: KeySignature;
}

function FiveFingerDiagram({
  clef,
  startMidi,
  keySignature,
}: {
  clef: StaffClef;
  startMidi: number;
  keySignature: KeySignature;
}) {
  const keys = frameKeys(startMidi, keySignature);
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
          const blackKey = !isWhiteKey(midi);
          const cardClass = blackKey
            ? 'border-stone-900 bg-stone-800 text-white'
            : landmark
              ? 'border-purple-300 bg-purple-50/70 text-purple-700'
              : 'border-stone-300 bg-white text-stone-800';
          const badgeClass = blackKey
            ? 'bg-amber-400 text-stone-950'
            : landmark
              ? 'bg-purple-500 text-white'
              : 'bg-stone-200 text-stone-700';

          return (
            <div
              key={midi}
              className={`flex h-16 w-12 flex-col items-center justify-between rounded-b-md border px-1 py-1.5 shadow-xs ${cardClass}`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${badgeClass}`}
                title={`Ngón ${fingers[i]}`}
              >
                {fingers[i]}
              </span>
              <span className="text-xs font-semibold">{midiToNoteName(midi, keySignature)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function HandPositionHint({ hintText, frames, keySignature = 'C' }: HandPositionHintProps) {
  const hasFrames = frames.bass !== undefined || frames.treble !== undefined;

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-stone-200 bg-white/80 p-3">
      <div className="text-sm font-medium text-stone-700">{hintText}</div>

      {hasFrames ? (
        <div className="flex flex-wrap items-center gap-6">
          {frames.bass !== undefined && (
            <FiveFingerDiagram clef="bass" startMidi={frames.bass} keySignature={keySignature} />
          )}
          {frames.treble !== undefined && (
            <FiveFingerDiagram clef="treble" startMidi={frames.treble} keySignature={keySignature} />
          )}
          <span className="text-[11px] text-stone-500">
            Số trong vòng tròn là số ngón tay (1 = ngón cái, 5 = ngón út). Phím tím là Nốt mốc
            {keySignature !== 'C' ? ', phím đen là nốt theo hóa biểu.' : '.'}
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
