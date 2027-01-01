// Visual hand placement guide: 5-finger diagrams (with finger numbers 1–5,
// landmarks, sharp/flat dark keys), block chord voicings (Level 9–10), and rhythm tips.
import { C_MAJOR_CHORD_LIST } from '../core/chords';
import { frameKeys, isLandmark, isWhiteKey, midiToNoteName } from '../core/musicTheory';
import type { ClefMode, HandFrames, KeySignature, StaffClef } from '../core/types';

interface HandPositionHintProps {
  hintText: string;
  frames: HandFrames;
  clefMode?: ClefMode;
  keySignature?: KeySignature;
  showBlockChords?: boolean;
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

function BlockChordsDiagram() {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-stone-600">Tay trái — 3 thế hợp âm khối (Đô trưởng)</span>
      <div className="flex flex-wrap gap-2">
        {C_MAJOR_CHORD_LIST.map((chord) => (
          <div
            key={chord.id}
            className="flex flex-col rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-1.5 text-xs"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold text-indigo-800">{chord.symbol}</span>
              <span className="font-mono text-[11px] text-indigo-600">Ngón {chord.fingers.join('-')}</span>
            </div>
            <span className="mt-0.5 font-mono font-medium text-stone-800">{chord.noteNames}</span>
            <span className="text-[10px] text-stone-500">Mock: {chord.mockKeysHint}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HandPositionHint({
  hintText,
  frames,
  clefMode,
  keySignature = 'C',
  showBlockChords = false,
}: HandPositionHintProps) {
  const hasFrames = frames.bass !== undefined || frames.treble !== undefined;

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-stone-200 bg-white/80 p-3">
      <div className="text-sm font-medium text-stone-700">{hintText}</div>

      {clefMode === 'rhythm_single' ? (
        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
          <span>
            <strong className="text-green-600">Xanh lá:</strong> chuẩn (≤ 75ms)
          </span>
          <span>
            <strong className="text-amber-600">Cam (Sớm / Trễ):</strong> lệch 75–160ms
          </span>
          <span>
            <strong className="text-red-600">Đỏ:</strong> trượt nhịp hoặc đánh vào dấu lặng
          </span>
        </div>
      ) : showBlockChords ? (
        <div className="flex flex-wrap items-start gap-6">
          <BlockChordsDiagram />
          {frames.treble !== undefined && (
            <FiveFingerDiagram clef="treble" startMidi={frames.treble} keySignature={keySignature} />
          )}
        </div>
      ) : hasFrames ? (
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
