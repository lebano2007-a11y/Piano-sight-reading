// Non-obstructive feedback line below the staff supporting both Wait Mode
// (relative key-distance hints) and Flow / Rhythm-Only Mode (timing + pitch grades).
import { buildChordMismatchMessage, buildWrongNoteMessage } from '../core/feedback';
import type { KeySignature } from '../core/types';
import type { FlowFeedback } from '../engine/flowGrader';
import type { PracticeFeedback } from '../engine/usePracticeEngine';

interface FeedbackBannerProps {
  feedback: PracticeFeedback | null;
  flowFeedback?: FlowFeedback | null;
  isFlowMode?: boolean;
  keySignature?: KeySignature;
}

function formatSignedMs(deltaMs: number | undefined): string {
  if (deltaMs === undefined) return '';
  const sign = deltaMs > 0 ? '+' : '';
  return ` (${sign}${deltaMs}ms)`;
}

export default function FeedbackBanner({
  feedback,
  flowFeedback = null,
  isFlowMode = false,
  keySignature = 'C',
}: FeedbackBannerProps) {
  if (isFlowMode) {
    if (!flowFeedback) {
      return (
        <div
          className="flex min-h-10 items-center rounded-lg bg-stone-100/80 px-3 text-sm text-stone-500"
          aria-live="polite"
        >
          Bấm <strong className="mx-1">Bắt đầu (Đếm nhịp)</strong> rồi đánh đều theo tiếng metronome.
        </div>
      );
    }

    if (flowFeedback.kind === 'perfect') {
      return (
        <div
          className="flex min-h-10 items-center rounded-lg border border-green-200 bg-green-50 px-3 text-sm font-medium text-green-700"
          aria-live="polite"
        >
          Chuẩn nhịp!{formatSignedMs(flowFeedback.deltaMs)}
        </div>
      );
    }

    if (flowFeedback.kind === 'early' || flowFeedback.kind === 'late') {
      const label = flowFeedback.kind === 'early' ? 'Hơi sớm' : 'Hơi trễ';
      return (
        <div
          className="flex min-h-10 items-center rounded-lg border border-amber-200 bg-amber-50 px-3 text-sm font-medium text-amber-800"
          aria-live="polite"
        >
          {label}
          {formatSignedMs(flowFeedback.deltaMs)} — giữ đều theo tiếng đếm nhịp!
        </div>
      );
    }

    if (flowFeedback.kind === 'rest_violation') {
      return (
        <div
          className="flex min-h-10 items-center rounded-lg border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-700"
          aria-live="polite"
        >
          Đánh nhầm vào khoảng dấu lặng!
        </div>
      );
    }

    if (flowFeedback.played && flowFeedback.expected && flowFeedback.expected.length > 0) {
      return (
        <div
          className="flex min-h-10 items-center rounded-lg border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-700"
          aria-live="polite"
        >
          {buildWrongNoteMessage(flowFeedback.played, flowFeedback.expected, keySignature)}
        </div>
      );
    }

    return (
      <div
        className="flex min-h-10 items-center rounded-lg border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-700"
        aria-live="polite"
      >
        Lệch nhịp / bỏ lỡ nốt{formatSignedMs(flowFeedback.deltaMs)}.
      </div>
    );
  }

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

  if (feedback.kind === 'chord_wrong') {
    return (
      <div
        className="flex min-h-10 items-center rounded-lg border border-red-200 bg-red-50 px-3 text-sm font-medium text-red-700"
        aria-live="polite"
      >
        {buildChordMismatchMessage(feedback.missing, feedback.extra, keySignature)}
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
