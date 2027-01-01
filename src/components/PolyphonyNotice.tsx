// Protective banner shown when a polyphonic level (Level 9–10) is selected
// while the active input source is monophonic Audio v1 (Mic / Line-in).
import type { InputSource } from './InputSourceToggle';

interface PolyphonyNoticeProps {
  onSwitchSource: (source: InputSource) => void;
}

export default function PolyphonyNotice({ onSwitchSource }: PolyphonyNoticeProps) {
  return (
    <div
      className="flex flex-col gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950 shadow-xs sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <div>
        <div className="font-semibold">Bài tập đa âm cần Web MIDI hoặc Bàn phím giả lập</div>
        <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
          Nguồn <strong>Micro / Line-in</strong> hiện tại chỉ nhận diện <strong>đơn âm (1 nốt/lần)</strong>, không
          bắt được hợp âm 3 nốt hay 2 tay đánh đồng thời. Hãy chuyển sang <strong>Web MIDI</strong> (cắm đàn piano
          điện) hoặc <strong>Bàn phím giả lập</strong> để luyện Level này.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            onSwitchSource('midi');
            e.currentTarget.blur();
          }}
          className="min-h-[44px] rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          Chuyển sang Web MIDI
        </button>
        <button
          type="button"
          onClick={(e) => {
            onSwitchSource('mock');
            e.currentTarget.blur();
          }}
          className="min-h-[44px] rounded-lg border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100"
        >
          Dùng Bàn phím (Mock)
        </button>
      </div>
    </div>
  );
}
