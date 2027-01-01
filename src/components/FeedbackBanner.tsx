// Non-obstructive feedback line below the staff with relative key-distance hints.
import { buildWrongNoteMessage } from '../core/feedback';
import type { KeySignature } from '../core/types';
import type { PracticeFeedback } from '../engine/usePracticeEngine';

interface FeedbackBannerProps {
  feedback: PracticeFeedback | null;
  keySignature?: KeySignature;
}

export default function FeedbackBanner({ feedback, keySignature = 'C' }: FeedbackBannerProps) {
  if (!feedback) {
    return (
      <div
        className="flex min-h-10 items-center rounded-lg bg-stone-100/80 px-3 text-sm text-stone-500"
        aria-live="polite"
      >
        Đánh nốt đang tô xanh dương (có mũi tên ▼ phía trên) để bắt đầu.
      </div>
    );
  }

  if (feedback.kind === 'wrong') {
    return (
      <div
        className="flex min-h-10 items-center rounded-lg border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-700"
        aria-live="polite"
      >
        {buildWrongNoteMessage(feedback.played, feedback.expected, keySignature)}
      </div>
    );
  }

  return (
    <div
      className="flex min-h-10 items-center rounded-lg border border-green-200 bg-green-50 px-3 text-sm font-medium text-green-700"
      aria-live="polite"
    >
      Chính xác! Tiếp tục đọc trước các nốt phía sau.
    </div>
  );
}
