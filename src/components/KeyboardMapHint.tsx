// Shows which computer keys simulate which piano notes (Mock input only).
import { KEYBOARD_ROWS } from '../input/MockKeyboardInput';
import { midiToNoteName } from '../core/musicTheory';

export default function KeyboardMapHint() {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <h2 className="mb-1 text-sm font-semibold text-stone-700">Sơ đồ phím giả lập (Bàn phím máy tính)</h2>
      <p className="mb-3 text-xs text-stone-500">
        Mỗi hàng phím là một quãng tám. Giữ <kbd className="rounded border px-1">Shift</kbd> để thăng nửa cung
        (vd: <span className="font-mono">F#4 = Shift + F</span>, <span className="font-mono">Bb4 = Shift + H</span>{' '}
        vì <span className="font-mono">A# = Bb</span>).
      </p>
      <div className="flex flex-col gap-1.5">
        {KEYBOARD_ROWS.map((row, rowIndex) => (
          <div key={rowIndex} className="flex flex-wrap gap-1.5" style={{ paddingLeft: `${rowIndex * 0.75}rem` }}>
            {row.map((binding) => (
              <div
                key={binding.code}
                className="flex w-12 flex-col items-center rounded-md border border-stone-300 bg-stone-50 py-1"
              >
                <span className="text-sm font-bold text-stone-800">{binding.label}</span>
                <span className="text-[11px] text-stone-500">{midiToNoteName(binding.midi)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
