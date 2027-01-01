// Audio device selector, collapsible real-time Debug Calibration Bar, and mic error notices.
import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_AUDIO_LATENCY_OFFSET_MS,
  MAX_AUDIO_LATENCY_OFFSET_MS,
  MIN_AUDIO_LATENCY_OFFSET_MS,
} from '../audio/metronomeMath';
import { DEFAULT_AUDIO_PARAMS, type PitchAudioParams } from '../input/pitchUtils';
import {
  PitchAudioInput,
  type AudioDebugFrame,
  type AudioErrorCode,
  type AudioInputDevice,
} from '../input/PitchAudioInput';
import MicPermissionNotice from './MicPermissionNotice';

const RMS_METER_MAX = 0.15;
const DEBUG_UI_INTERVAL_MS = 33;

interface AudioSetupBarProps {
  audioInput: PitchAudioInput;
  isRunning: boolean;
  isStarting: boolean;
  error: { code: AudioErrorCode; detail?: string } | null;
  devices: readonly AudioInputDevice[];
  selectedDeviceId: string;
  params: PitchAudioParams;
  latencyOffsetMs: number;
  onToggleMic: () => void;
  onSelectDevice: (deviceId: string) => void;
  onParamsChange: (partial: Partial<PitchAudioParams>) => void;
  onLatencyOffsetChange: (ms: number) => void;
}

const EMPTY_DEBUG: AudioDebugFrame = {
  rms: 0,
  frequency: null,
  clarity: 0,
  midi: null,
  noteName: null,
  isPassingGate: false,
  isRunning: false,
};

export default function AudioSetupBar({
  audioInput,
  isRunning,
  isStarting,
  error,
  devices,
  selectedDeviceId,
  params,
  latencyOffsetMs,
  onToggleMic,
  onSelectDevice,
  onParamsChange,
  onLatencyOffsetChange,
}: AudioSetupBarProps) {
  const [debug, setDebug] = useState<AudioDebugFrame>(EMPTY_DEBUG);
  const [showDebug, setShowDebug] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const lastUiUpdateRef = useRef(0);
  const isSecureContext = PitchAudioInput.isSecureContextAvailable();

  useEffect(() => {
    return audioInput.onDebugFrame((frame) => {
      const now = performance.now();
      if (!frame.isRunning || now - lastUiUpdateRef.current >= DEBUG_UI_INTERVAL_MS) {
        lastUiUpdateRef.current = now;
        setDebug(frame);
      }
    });
  }, [audioInput]);

  const rmsPercent = Math.min(100, (debug.rms / RMS_METER_MAX) * 100);
  const gatePercent = Math.min(100, (params.noiseGate / RMS_METER_MAX) * 100);

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-3.5 shadow-sm sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isStarting || !isSecureContext}
            onClick={onToggleMic}
            className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              isRunning ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isStarting ? 'Đang kết nối...' : isRunning ? 'Tắt micro' : 'Bật micro'}
          </button>

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isRunning ? 'animate-pulse bg-green-500' : 'bg-stone-300'
              }`}
            />
            {isRunning ? 'Đang nghe âm thanh' : 'Micro đang tắt'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <span className="font-medium text-stone-700">Thiết bị:</span>
            <select
              value={selectedDeviceId}
              onChange={(e) => onSelectDevice(e.target.value)}
              className="min-h-[44px] max-w-[240px] rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="">Mặc định hệ thống</option>
              {devices.map((device) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setShowDebug((v) => !v)}
            className="min-h-[44px] rounded-md border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            {showDebug ? 'Thu gọn hiệu chỉnh' : 'Mở hiệu chỉnh'}
          </button>
        </div>
      </div>

      {!isSecureContext && <MicPermissionNotice code="insecure_context" />}
      {isSecureContext && error && <MicPermissionNotice code={error.code} detail={error.detail} />}

      {showDebug && (
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold tracking-wide text-stone-600 uppercase">
              Hiệu chỉnh âm thanh (Real-time Debug)
            </h2>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="py-1 text-blue-600 hover:underline"
              >
                {showAdvanced ? 'Ẩn nâng cao' : 'Nâng cao'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onParamsChange({ ...DEFAULT_AUDIO_PARAMS });
                  onLatencyOffsetChange(DEFAULT_AUDIO_LATENCY_OFFSET_MS);
                }}
                className="py-1 text-stone-500 hover:text-stone-800 hover:underline"
              >
                Đặt lại mặc định
              </button>
            </div>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-md border border-stone-200 bg-white px-3 py-1.5">
              <div className="text-[11px] text-stone-500">Tần số</div>
              <div className="font-mono text-sm font-semibold text-stone-800">
                {debug.frequency !== null ? `${debug.frequency.toFixed(1)} Hz` : '—'}
              </div>
            </div>
            <div className="rounded-md border border-stone-200 bg-white px-3 py-1.5">
              <div className="text-[11px] text-stone-500">MIDI</div>
              <div className="font-mono text-sm font-semibold text-stone-800">
                {debug.midi !== null ? debug.midi : '—'}
              </div>
            </div>
            <div className="rounded-md border border-stone-200 bg-white px-3 py-1.5">
              <div className="text-[11px] text-stone-500">Tên nốt</div>
              <div className="font-mono text-sm font-semibold text-blue-700">
                {debug.noteName ?? '—'}
              </div>
            </div>
            <div className="rounded-md border border-stone-200 bg-white px-3 py-1.5">
              <div className="text-[11px] text-stone-500">Độ rõ (Clarity)</div>
              <div
                className={`font-mono text-sm font-semibold ${
                  debug.clarity >= params.clarityThreshold ? 'text-green-600' : 'text-stone-600'
                }`}
              >
                {isRunning ? debug.clarity.toFixed(2) : '—'}
              </div>
            </div>
          </div>

          <div className="mb-3">
            <div className="mb-1 flex justify-between text-xs text-stone-600">
              <span>Âm lượng (RMS): {debug.rms.toFixed(4)}</span>
              <span>Ngưỡng lọc nhiễu: {params.noiseGate.toFixed(3)}</span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-stone-200">
              <div
                className={`h-full transition-[width] duration-75 ${
                  debug.isPassingGate ? 'bg-green-500' : 'bg-stone-400'
                }`}
                style={{ width: `${rmsPercent}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-red-600"
                style={{ left: `${gatePercent}%` }}
                title={`Noise Gate: ${params.noiseGate.toFixed(3)}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between text-stone-700">
                <span className="font-medium">Noise Gate (Lọc nhiễu nền)</span>
                <span className="font-mono">{params.noiseGate.toFixed(3)}</span>
              </div>
              <input
                type="range"
                min={0.002}
                max={0.1}
                step={0.001}
                value={params.noiseGate}
                onChange={(e) => onParamsChange({ noiseGate: Number(e.target.value) })}
                className="h-6 accent-blue-600"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <div className="flex justify-between text-stone-700">
                <span className="font-medium">Onset Ratio (Độ nhạy nốt lặp)</span>
                <span className="font-mono">{params.onsetRatio.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={1.1}
                max={2.5}
                step={0.05}
                value={params.onsetRatio}
                onChange={(e) => onParamsChange({ onsetRatio: Number(e.target.value) })}
                className="h-6 accent-blue-600"
              />
            </label>

            {showAdvanced && (
              <>
                <label className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between text-stone-700">
                    <span className="font-medium">Ngưỡng Clarity (giảm nhẹ nếu nốt trầm khó bắt)</span>
                    <span className="font-mono">{params.clarityThreshold.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={0.98}
                    step={0.01}
                    value={params.clarityThreshold}
                    onChange={(e) => onParamsChange({ clarityThreshold: Number(e.target.value) })}
                    className="h-6 accent-blue-600"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <div className="flex justify-between text-stone-700">
                    <span className="font-medium">Bù trễ Micro ở Flow Mode</span>
                    <span className="font-mono">{latencyOffsetMs > 0 ? `+${latencyOffsetMs}` : latencyOffsetMs} ms</span>
                  </div>
                  <input
                    type="range"
                    min={MIN_AUDIO_LATENCY_OFFSET_MS}
                    max={MAX_AUDIO_LATENCY_OFFSET_MS}
                    step={5}
                    value={latencyOffsetMs}
                    onChange={(e) => onLatencyOffsetChange(Number(e.target.value))}
                    className="h-6 accent-blue-600"
                  />
                </label>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
