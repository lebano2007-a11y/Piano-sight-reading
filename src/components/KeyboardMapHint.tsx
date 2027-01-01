// Shows which computer keys simulate which piano notes (Mock input only),
// including octave 2 / B2 shortcut and live polyphonic held-notes feedback.
import { B2_SHORTCUT_BINDING, KEYBOARD_ROWS } from '../input/MockKeyboardInput';
import { midiToNoteName } from '../core/musicTheory';
import type { KeySignature } from '../core/types';

interface KeyboardMapHintProps {
  activeNotes?: readonly number[];
  keySignature?: KeySignature;
}

const ROW_LABELS = ['Quãng 5 (C5–B5)', 'Quãng 4 (C4–B4)', 'Quãng 3 (C3–B3)', 'Quãng 2 (C2–B2)'] as const;

export default function KeyboardMapHint({ activeNotes = [], keySignature = 'C' }: KeyboardMapHintProps) {
  const activeSet = new Set(activeNotes);

  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-stone-700">Sơ đồ phím giả lập (Đa âm — bấm nhiều phím cùng lúc)</h2>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-stone-500">Đang giữ:</span>
          {activeNotes.length === 0 ? (
            <span className="font-mono text-stone-400">[]</span>
          ) : (
            activeNotes.map((midi) => (
              <span
                key={midi}
                className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono font-semibold text-blue-700"
              >
                {midiToNoteName(midi, keySignature)}
              </span>
            ))
          )}
        </div>
      </div>

      <p className="mb-3 text-xs text-stone-500">
        Mỗi hàng phím là một quãng tám. Giữ <kbd className="rounded border px-1">Shift</kbd> để thăng nửa cung (vd:{' '}
        <span className="font-mono">F#4 = Shift + F</span>, <span className="font-mono">Bb4 = Shift + H</span>). Phím
        tắt <kbd className="rounded border px-1">{B2_SHORTCUT_BINDING.label}</kbd> (hoặc{' '}
        <kbd className="rounded border px-1">7</kbd>) = <span className="font-mono">B2</span> cho hợp âm{' '}
        <span className="font-mono">G7</span>.
      </p>

      <div className="flex flex-col gap-1.5">
        {KEYBOARD_ROWS.map((row, rowIndex) => (
          <div key={rowIndex} className="flex flex-wrap items-center gap-1.5">
            <span className="w-28 text-[11px] font-medium text-stone-400">{ROW_LABELS[rowIndex]}</span>
            {rowIndex === 2 && (
              <div
                className={`flex w-11 flex-col items-center rounded-md border py-1 transition-colors ${
                  activeSet.has(B2_SHORTCUT_BINDING.midi)
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-amber-300 bg-amber-50 text-stone-800'
                }`}
                title="Phím tắt nhanh cho B2 (MIDI 47)"
              >
                <span className="text-sm font-bold">{B2_SHORTCUT_BINDING.label}</span>
                <span
                  className={`text-[11px] ${
                    activeSet.has(B2_SHORTCUT_BINDING.midi) ? 'text-blue-100' : 'text-amber-700'
                  }`}
                >
                  B2
                </span>
              </div>
            )}
            {row.map((binding) => {
              const isHeld = activeSet.has(binding.midi);
              return (
                <div
                  key={binding.code}
                  className={`flex w-11 flex-col items-center rounded-md border py-1 transition-colors ${
                    isHeld
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-stone-300 bg-stone-50 text-stone-800'
                  }`}
                >
                  <span className="text-sm font-bold">{binding.label}</span>
                  <span className={`text-[11px] ${isHeld ? 'text-blue-100' : 'text-stone-500'}`}>
                    {midiToNoteName(binding.midi)}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
