// End-of-exercise summary modal supporting both Wait Mode (v1 stats) and
// Flow / Rhythm-Only Mode (pitch accuracy, rhythm accuracy, timing bias) with
// the max-2-attempts pedagogical rule.
import type { FlowStats } from '../engine/flowGrader';
import { MAX_ATTEMPTS, type PracticeStats } from '../engine/usePracticeEngine';

interface SummaryModalProps {
  stats?: PracticeStats;
  flowStats?: FlowStats;
  attemptCount: number;
  levelName: string;
  onRetry: () => void;
  onNewExercise: () => void;
}

function timingBiasLabel(meanDeltaMs: number | null): string {
  if (meanDeltaMs === null) return 'Chưa đủ dữ liệu nhịp';
  const abs = Math.abs(meanDeltaMs);
  if (abs <= 20) {
    const sign = meanDeltaMs > 0 ? '+' : '';
    return `Rất đều nhịp (${sign}${meanDeltaMs}ms)`;
  }
  if (meanDeltaMs < 0) {
    return `Trung bình hơi sớm ${abs}ms`;
  }
  return `Trung bình hơi trễ ${abs}ms`;
}

export default function SummaryModal({
  stats,
  flowStats,
  attemptCount,
  levelName,
  onRetry,
  onNewExercise,
}: SummaryModalProps) {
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

        {flowStats ? (
          <div className="mb-5 flex flex-col gap-3">
            <div className={`grid gap-2.5 ${flowStats.pitchAccuracy !== null ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {flowStats.pitchAccuracy !== null && (
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
                  <div className="text-xs text-stone-500">Chính xác cao độ</div>
                  <div className="mt-1 text-2xl font-bold text-blue-600">
                    {Math.round(flowStats.pitchAccuracy * 100)}%
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
                <div className="text-xs text-stone-500">Chính xác nhịp điệu</div>
                <div className="mt-1 text-2xl font-bold text-green-600">
                  {Math.round(flowStats.rhythmAccuracy * 100)}%
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-center text-sm font-medium text-stone-800">
              Xu hướng nhịp: <span className="text-blue-700">{timingBiasLabel(flowStats.meanTimingDeltaMs)}</span>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
              <div className="rounded-lg bg-green-50 py-1.5 text-green-700">
                <div className="font-bold">{flowStats.perfectCount}</div>
                <div className="text-[11px]">Chuẩn</div>
              </div>
              <div className="rounded-lg bg-amber-50 py-1.5 text-amber-700">
                <div className="font-bold">{flowStats.earlyCount}</div>
                <div className="text-[11px]">Sớm</div>
              </div>
              <div className="rounded-lg bg-amber-50 py-1.5 text-amber-700">
                <div className="font-bold">{flowStats.lateCount}</div>
                <div className="text-[11px]">Trễ</div>
              </div>
              <div className="rounded-lg bg-red-50 py-1.5 text-red-700">
                <div className="font-bold">{flowStats.missCount + flowStats.restMissCount}</div>
                <div className="text-[11px]">Trượt</div>
              </div>
            </div>
          </div>
        ) : stats ? (
          <div className="mb-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-center">
              <div className="text-xs text-stone-500">Chính xác</div>
              <div className="mt-1 text-2xl font-bold text-green-600">{Math.round(stats.accuracy * 100)}%</div>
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
        ) : null}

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
