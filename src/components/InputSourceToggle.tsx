// Quick switcher between Mock keyboard input, Real-time Mic/Line-in, and v2 MIDI placeholder.

export type InputSource = 'mock' | 'audio';

interface InputSourceToggleProps {
  source: InputSource;
  onChange: (source: InputSource) => void;
}

export default function InputSourceToggle({ source, onChange }: InputSourceToggleProps) {
  return (
    <div
      className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-stone-200 bg-white p-1 shadow-sm"
      role="radiogroup"
      aria-label="Nguồn tín hiệu đầu vào"
    >
      <button
        type="button"
        role="radio"
        aria-checked={source === 'mock'}
        onClick={(e) => {
          onChange('mock');
          e.currentTarget.blur();
        }}
        className={`min-h-[40px] rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          source === 'mock' ? 'bg-stone-800 text-white' : 'text-stone-700 hover:bg-stone-100'
        }`}
      >
        Bàn phím (Mock)
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={source === 'audio'}
        onClick={(e) => {
          onChange('audio');
          e.currentTarget.blur();
        }}
        className={`min-h-[40px] rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          source === 'audio' ? 'bg-blue-600 text-white' : 'text-stone-700 hover:bg-stone-100'
        }`}
      >
        Micro / Line-in
      </button>

      <button
        type="button"
        disabled
        title="Sẽ hỗ trợ ở phiên bản v2"
        className="min-h-[40px] cursor-not-allowed rounded-md px-3 py-1.5 text-sm font-medium text-stone-400"
      >
        MIDI (v2)
      </button>
    </div>
  );
}
