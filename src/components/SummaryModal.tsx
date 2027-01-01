// End-of-exercise summary modal enforcing the max-2-attempts pedagogical rule.
import { MAX_ATTEMPTS, type PracticeStats } from '../engine/usePracticeEngine';

interface SummaryModalProps {
  stats: PracticeStats;
  attemptCount: number;
  levelName: string;
  onRetry: () => void;
  onNewExercise: () => void;
}

export default function SummaryModal({
  stats,
  attemptCount,
  levelName,
  onRetry,
  onNewExercise,
}: SummaryModalProps) {
  const accuracyPercent = Math.round(stats.accuracy * 100);
  const canRetry = attemptCount < MAX_ATTEMPTS;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <div className="mb-4">
          <div className="text-xs font-semibold tracking-wide text-green-600 uppercase">
            Hoàn thành · Lượt {attemptCount}/{MAX_ATTEMPTS}
          </div>
          <h2 id="summary-modal-title" className="mt-0.5 text-xl font-bold text-stone-900">
            {levelName}
          </h2>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
            <div className="text-xs text-stone-500">Chính xác</div>
            <div className="mt-1 text-2xl font-bold text-green-600">{accuracyPercent}%</div>
            <div className="text-[11px] text-stone-500">
              {stats.firstTryCorrect}/{stats.totalSteps} lần đầu
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
            <div className="text-xs text-stone-500">Tốc độ TB</div>
            <div className="mt-1 text-2xl font-bold text-blue-600">
              {stats.secondsPerNote !== null ? stats.secondsPerNote.toFixed(2) : '—'}
            </div>
            <div className="text-[11px] text-stone-500">giây / nốt</div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
            <div className="text-xs text-stone-500">Số lần sai</div>
            <div className="mt-1 text-2xl font-bold text-stone-800">{stats.totalMistakes}</div>
            <div className="text-[11px] text-stone-500">nốt lệch</div>
          </div>
        </div>

        {!canRetry && (
          <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Bạn đã hoàn thành tối đa {MAX_ATTEMPTS}/{MAX_ATTEMPTS} lượt cho bài này. Hãy sang bài mới để luyện
            phản xạ đọc nốt thay vì học thuộc lòng.
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2.5">
          {canRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
            >
              Đánh lại (Lượt 2/2)
            </button>
          )}
          <button
            type="button"
            onClick={onNewExercise}
            className="min-h-[44px] rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Bài mới
          </button>
        </div>
      </div>
    </div>
  );
}
