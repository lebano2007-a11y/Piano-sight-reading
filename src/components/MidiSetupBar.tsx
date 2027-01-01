// Web MIDI connection panel, port selector, Safari/unsupported notice, and
// real-time MIDI Debug Bar showing active device(s) and currently held notes.
import { midiToNoteName } from '../core/musicTheory';
import type { KeySignature } from '../core/types';
import { WebMidiInput, type MidiErrorCode, type MidiInputDevice } from '../input/WebMidiInput';

interface MidiSetupBarProps {
  isRunning: boolean;
  isConnecting: boolean;
  error: { code: MidiErrorCode; detail?: string } | null;
  devices: readonly MidiInputDevice[];
  selectedDeviceId: string;
  activeNotes: readonly number[];
  keySignature?: KeySignature;
  onToggleMidi: () => void;
  onSelectDevice: (deviceId: string) => void;
}

function getErrorCopy(code: MidiErrorCode, detail?: string): { title: string; body: string; tone: 'amber' | 'red' } {
  switch (code) {
    case 'unsupported':
      return {
        tone: 'amber',
        title: 'Trình duyệt không hỗ trợ Web MIDI',
        body: 'Safari (macOS và iOS/iPadOS) chưa hỗ trợ Web MIDI API. Để cắm cáp USB-MIDI từ đàn piano điện, hãy dùng Google Chrome hoặc Microsoft Edge trên máy tính. Trên iPhone/iPad, bạn vẫn có thể dùng nguồn Micro / Line-in (hoặc cắm soundcard).',
      };
    case 'permission_denied':
      return {
        tone: 'red',
        title: 'Chưa được cấp quyền MIDI',
        body: 'Trình duyệt đã chặn quyền truy cập thiết bị MIDI. Hãy bấm vào biểu tượng cài đặt bên trái thanh địa chỉ → cho phép MIDI → tải lại trang và thử lại.',
      };
    case 'device_unavailable':
      return {
        tone: 'amber',
        title: 'Cổng MIDI đã chọn không còn kết nối',
        body: 'Không tìm thấy thiết bị MIDI đã lưu trước đó. Hãy chọn "Tất cả cổng MIDI" hoặc chọn thiết bị khác trong danh sách.',
      };
    case 'device_disconnected':
      return {
        tone: 'amber',
        title: 'Mất kết nối cáp MIDI',
        body: 'Đàn piano điện hoặc giao diện MIDI vừa bị rút cáp. Hãy cắm lại dây USB-MIDI rồi bấm "Kết nối MIDI".',
      };
    case 'unknown':
      return {
        tone: 'red',
        title: 'Lỗi kết nối Web MIDI',
        body: detail || 'Không thể khởi động Web MIDI. Hãy kiểm tra lại dây cáp và trình duyệt.',
      };
  }
}

export default function MidiSetupBar({
  isRunning,
  isConnecting,
  error,
  devices,
  selectedDeviceId,
  activeNotes,
  keySignature = 'C',
  onToggleMidi,
  onSelectDevice,
}: MidiSetupBarProps) {
  const supported = WebMidiInput.isSupported();
  const activeDeviceLabel =
    selectedDeviceId
      ? devices.find((d) => d.id === selectedDeviceId)?.name ?? 'Không tìm thấy cổng đã chọn'
      : devices.length > 0
        ? devices.map((d) => d.name).join(', ')
        : 'Chưa phát hiện thiết bị MIDI nào';

  const statusText = !isRunning
    ? 'MIDI chưa kết nối'
    : devices.length > 0
      ? `Đang nghe MIDI (${devices.length} thiết bị)`
      : 'Đã bật MIDI — hãy cắm cáp USB-MIDI từ đàn';

  const notice = !supported ? getErrorCopy('unsupported') : error ? getErrorCopy(error.code, error.detail) : null;

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-3.5 shadow-sm sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!supported || isConnecting}
            onClick={(e) => {
              onToggleMidi();
              e.currentTarget.blur();
            }}
            className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              isRunning ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {isConnecting ? 'Đang kết nối...' : isRunning ? 'Ngắt kết nối MIDI' : 'Kết nối MIDI'}
          </button>

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isRunning
                  ? devices.length > 0
                    ? 'animate-pulse bg-emerald-500'
                    : 'bg-amber-400'
                  : 'bg-stone-300'
              }`}
            />
            {statusText}
          </span>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <span className="font-medium text-stone-700">Cổng MIDI:</span>
          <select
            value={selectedDeviceId}
            disabled={!supported}
            onChange={(e) => {
              onSelectDevice(e.target.value);
              e.currentTarget.blur();
            }}
            className="min-h-[44px] max-w-[260px] rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm disabled:opacity-60"
          >
            <option value="">Tất cả cổng MIDI đang nối</option>
            {devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.manufacturer ? `${device.name} (${device.manufacturer})` : device.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {notice && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-sm ${
            notice.tone === 'amber'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
          role="alert"
        >
          <div className="font-semibold">{notice.title}</div>
          <p className="mt-0.5 text-xs leading-relaxed opacity-90">{notice.body}</p>
        </div>
      )}

      {/* Compact MIDI Debug Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold tracking-wide text-stone-500 uppercase">MIDI Debug</span>
          <span className="text-stone-400">·</span>
          <span className="text-stone-700">
            Thiết bị: <strong className="font-medium text-stone-900">{activeDeviceLabel}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-stone-500">Nốt đang giữ:</span>
          {activeNotes.length === 0 ? (
            <span className="font-mono text-stone-400">[]</span>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              {activeNotes.map((midi) => (
                <span
                  key={midi}
                  title={`MIDI ${midi}`}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-800"
                >
                  {midiToNoteName(midi, keySignature)}
                  <span className="text-[10px] font-normal text-emerald-600">({midi})</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
