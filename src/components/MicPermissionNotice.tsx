// Actionable Vietnamese guidance for microphone permissions, HTTPS/secure-context
// requirements, and audio hardware disconnection errors.
import type { AudioErrorCode } from '../input/PitchAudioInput';

interface MicPermissionNoticeProps {
  code: AudioErrorCode;
  detail?: string;
}

interface NoticeCopy {
  title: string;
  body: string;
  hint?: string;
  tone: 'amber' | 'red';
}

function getNoticeCopy(code: AudioErrorCode, detail?: string): NoticeCopy {
  switch (code) {
    case 'insecure_context':
      return {
        tone: 'amber',
        title: 'Cần kết nối HTTPS để dùng Micro',
        body: 'Trình duyệt chặn truy cập micro khi mở qua HTTP bằng địa chỉ IP mạng LAN.',
        hint: 'Nếu test trên iPad/tablet qua mạng nội bộ, hãy chạy lệnh "npm run dev:https" trên máy tính rồi mở link https://<IP>:5173 (chấp nhận chứng chỉ tự ký khi trình duyệt hỏi).',
      };
    case 'permission_denied':
      return {
        tone: 'red',
        title: 'Chưa được cấp quyền Micro',
        body: 'Bạn đã từ chối quyền micro hoặc trình duyệt đang chặn trang này.',
        hint: 'Bấm vào biểu tượng ổ khóa / cài đặt bên trái thanh địa chỉ → chọn "Cho phép" (Allow) cho Micro → tải lại trang và bấm "Bật micro".',
      };
    case 'device_not_found':
      return {
        tone: 'red',
        title: 'Không tìm thấy thiết bị âm thanh',
        body: 'Không phát hiện micro hay audio interface nào đang kết nối với thiết bị này.',
        hint: 'Kiểm tra lại dây cắm micro / audio interface rồi thử bấm "Bật micro" lại.',
      };
    case 'device_busy':
      return {
        tone: 'red',
        title: 'Thiết bị âm thanh đang bị chiếm dụng',
        body: 'Không thể mở micro vì ứng dụng khác (Zoom, DAW, trình ghi âm...) đang độc chiếm thiết bị.',
        hint: 'Đóng ứng dụng đang dùng micro đó rồi thử lại.',
      };
    case 'device_unavailable':
      return {
        tone: 'amber',
        title: 'Thiết bị đã chọn không còn khả dụng',
        body: 'Thiết bị âm thanh lưu trước đó không tìm thấy.',
        hint: 'Hãy chọn "Mặc định hệ thống" hoặc thiết bị khác trong danh sách rồi bấm "Bật micro".',
      };
    case 'device_disconnected':
      return {
        tone: 'amber',
        title: 'Mất kết nối thiết bị âm thanh',
        body: 'Micro hoặc audio interface vừa bị ngắt kết nối trong lúc đang nghe.',
        hint: 'Cắm lại thiết bị hoặc chọn thiết bị khác rồi bấm "Bật micro" để tiếp tục.',
      };
    case 'unsupported':
      return {
        tone: 'red',
        title: 'Trình duyệt không hỗ trợ thu âm',
        body: 'Trình duyệt hiện tại không hỗ trợ Web Audio / getUserMedia.',
        hint: 'Hãy mở ứng dụng bằng Chrome, Edge hoặc Safari phiên bản mới.',
      };
    case 'unknown':
      return {
        tone: 'red',
        title: 'Không thể khởi động Micro',
        body: detail || 'Đã xảy ra lỗi không xác định khi mở thiết bị âm thanh.',
      };
  }
}

export default function MicPermissionNotice({ code, detail }: MicPermissionNoticeProps) {
  const copy = getNoticeCopy(code, detail);
  const styles =
    copy.tone === 'amber'
      ? 'border-amber-200 bg-amber-50 text-amber-900'
      : 'border-red-200 bg-red-50 text-red-900';

  return (
    <div className={`rounded-lg border px-3.5 py-2.5 text-sm ${styles}`} role="alert">
      <div className="font-semibold">{copy.title}</div>
      <p className="mt-0.5 text-xs leading-relaxed opacity-90">{copy.body}</p>
      {copy.hint && <p className="mt-1 text-xs leading-relaxed font-medium">{copy.hint}</p>}
    </div>
  );
}
