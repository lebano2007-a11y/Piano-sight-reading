// Flow Mode / Rhythm-Only transport bar: Start/Stop, 30s pre-play scan countdown,
// BPM (40–120), and Time Signature toggle.
import { MAX_BPM, MIN_BPM } from '../audio/metronomeMath';
import type { TimeSignatureChoice } from '../core/types';
import type { FlowPhase } from '../engine/useFlowEngine';

const TIME_SIG_CHOICES: { value: TimeSignatureChoice; label: string }[] = [
  { value: '4/4', label: '4/4' },
  { value: '3/4', label: '3/4' },
  { value: 'random', label: 'Ngẫu nhiên' },
];

interface FlowControlsBarProps {
  phase: FlowPhase;
  bpm: number;
  scanEnabled: boolean;
  scanRemainingSec: number | null;
  supportsTimeSignatureChoice: boolean;
  timeSignatureChoice: TimeSignatureChoice;
  onStart: () => void;
  onSkipScan: () => void;
  onStop: () => void;
  onChangeBpm: (bpm: number) => void;
  onToggleScan: (enabled: boolean) => void;
  onChangeTimeSignature: (choice: TimeSignatureChoice) => void;
}

export default function FlowControlsBar({
  phase,
  bpm,
  scanEnabled,
  scanRemainingSec,
  supportsTimeSignatureChoice,
  timeSignatureChoice,
  onStart,
  onSkipScan,
  onStop,
  onChangeBpm,
  onToggleScan,
  onChangeTimeSignature,
}: FlowControlsBarProps) {
  const isRunning = phase === 'count_in' || phase === 'playing';
  const isScanning = phase === 'scanning';

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-blue-100 bg-blue-50/60 px-3.5 py-2.5">
      {isScanning && scanRemainingSec !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <div>
            <strong>Quét bài: còn {scanRemainingSec} giây</strong>{' '}
            <span className="text-xs text-amber-800">
              — nhìn nhanh khóa nhạc, số chỉ nhịp, dấu lặng & vị trí đặt tay trước khi đếm vào.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                onSkipScan();
                e.currentTarget.blur();
              }}
              className="min-h-[40px] rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Bỏ qua / Đánh ngay
            </button>
            <button
              type="button"
              onClick={(e) => {
                onStop();
                e.currentTarget.blur();
              }}
              className="min-h-[40px] rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {isRunning ? (
            <button
              type="button"
              onClick={(e) => {
                onStop();
                e.currentTarget.blur();
              }}
              className="min-h-[44px] rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Dừng
            </button>
          ) : !isScanning ? (
            <button
              type="button"
              onClick={(e) => {
                onStart();
                e.currentTarget.blur();
              }}
              className="min-h-[44px] rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Bắt đầu (Đếm nhịp)
            </button>
          ) : null}

          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-stone-700">Tốc độ:</span>
            <button
              type="button"
              disabled={isRunning || bpm <= MIN_BPM}
              onClick={(e) => {
                onChangeBpm(Math.max(MIN_BPM, bpm - 5));
                e.currentTarget.blur();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-stone-300 bg-white font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              aria-label="Giảm 5 BPM"
            >
              −
            </button>
            <input
              type="range"
              min={MIN_BPM}
              max={MAX_BPM}
              step={1}
              disabled={isRunning}
              value={bpm}
              onChange={(e) => onChangeBpm(Number(e.target.value))}
              className="w-28 accent-blue-600 disabled:opacity-50 sm:w-36"
              aria-label="Chỉnh BPM"
            />
            <button
              type="button"
              disabled={isRunning || bpm >= MAX_BPM}
              onClick={(e) => {
                onChangeBpm(Math.min(MAX_BPM, bpm + 5));
                e.currentTarget.blur();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-stone-300 bg-white font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              aria-label="Tăng 5 BPM"
            >
              +
            </button>
            <span className="w-20 font-mono text-sm font-bold text-blue-700">{bpm} BPM</span>
          </div>

          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 px-1 text-xs font-medium text-stone-700">
            <input
              type="checkbox"
              checked={scanEnabled}
              disabled={isRunning}
              onChange={(e) => {
                onToggleScan(e.target.checked);
                e.currentTarget.blur();
              }}
              className="h-4 w-4 accent-blue-600"
            />
            <span>30 giây quét bài</span>
          </label>
        </div>

        {supportsTimeSignatureChoice && (
          <div className="flex items-center gap-1.5 text-sm" role="radiogroup" aria-label="Chọn loại nhịp">
            <span className="font-medium text-stone-700">Nhịp:</span>
            {TIME_SIG_CHOICES.map((choice) => (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={timeSignatureChoice === choice.value}
                disabled={isRunning}
                onClick={(e) => {
                  onChangeTimeSignature(choice.value);
                  e.currentTarget.blur();
                }}
                className={`min-h-[40px] rounded-md border px-3 py-1 transition-colors disabled:opacity-50 ${
                  timeSignatureChoice === choice.value
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {choice.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
