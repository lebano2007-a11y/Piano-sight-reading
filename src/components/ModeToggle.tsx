// Quick toggle between Wait Mode (chế độ chờ) and Flow Mode (chạy theo nhịp).
import type { PracticeMode } from '../core/types';

interface ModeToggleProps {
  mode: PracticeMode;
  supportedModes: readonly PracticeMode[];
  onChange: (mode: 'wait' | 'flow') => void;
}

export default function ModeToggle({ mode, supportedModes, onChange }: ModeToggleProps) {
  const canSwitch = supportedModes.includes('wait') && supportedModes.includes('flow');

  if (!canSwitch) {
    return (
      <span className="inline-flex min-h-[40px] items-center rounded-md border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
        {mode === 'rhythm_only' ? 'Chế độ: Luyện nhịp (Flow)' : mode === 'flow' ? 'Chế độ: Chạy theo nhịp' : 'Chế độ: Chờ'}
      </span>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 p-1"
      role="radiogroup"
      aria-label="Chế độ luyện tập"
    >
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'wait'}
        onClick={(e) => {
          onChange('wait');
          e.currentTarget.blur();
        }}
        className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
          mode === 'wait' ? 'bg-stone-800 text-white shadow-xs' : 'text-stone-600 hover:bg-white'
        }`}
      >
        Chế độ chờ (Wait)
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'flow'}
        onClick={(e) => {
          onChange('flow');
          e.currentTarget.blur();
        }}
        className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
          mode === 'flow' ? 'bg-blue-600 text-white shadow-xs' : 'text-stone-600 hover:bg-white'
        }`}
      >
        Chạy theo nhịp (Flow)
      </button>
    </div>
  );
}
