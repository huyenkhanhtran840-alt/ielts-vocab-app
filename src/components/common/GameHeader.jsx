import React from 'react';
import { ArrowLeft, Clock, RotateCcw, Trophy, Sparkles, CheckCircle2 } from 'lucide-react';

export function formatTimer(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function GameHeader({
  title,
  current,
  total,
  progressLabel,
  timeLeft,
  onReplay,
  onExit,
  extra = null,
}) {
  const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;
  const isLowTime = timeLeft !== undefined && timeLeft <= 15;

  return (
    <header className="sticky top-0 z-20 bg-[#F8FAFC]/95 backdrop-blur-md border-b border-slate-200/70 safe-top">
      <div className="max-w-4xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Thoát</span>
            </button>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-800 truncate">{title}</div>
              <div className="text-xs font-medium text-slate-500">
                {progressLabel || `${Math.min(current, total)} / ${total}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {extra}
            {timeLeft !== undefined && (
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold tabular-nums border ${
                  isLowTime
                    ? 'bg-rose-50 text-rose-600 border-rose-200 animate-pulse'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <Clock size={14} />
                {formatTimer(timeLeft)}
              </div>
            )}
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 active:scale-95 transition-all"
              title="Chơi lại"
            >
              <RotateCcw size={15} />
              <span className="hidden sm:inline">Chơi lại</span>
            </button>
          </div>
        </div>

        <div className="mt-2.5 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </header>
  );
}

export function GameSummaryScreen({
  title,
  score,
  total,
  elapsedSeconds = 0,
  subtitle,
  onReplay,
  onExit,
}) {
  const accuracy = total > 0 ? Math.round((score / total) * 100) : 0;
  const Icon = accuracy >= 80 ? Trophy : accuracy >= 50 ? Sparkles : CheckCircle2;
  const badgeColor =
    accuracy >= 80
      ? 'bg-amber-50 text-amber-500 border-amber-200'
      : accuracy >= 50
      ? 'bg-violet-50 text-violet-600 border-violet-200'
      : 'bg-sky-50 text-sky-600 border-sky-200';

  return (
    <div className="min-h-[calc(100vh-2rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-card border border-slate-100 p-7 text-center animate-pop">
        <div
          className={`mx-auto h-20 w-20 rounded-2xl border flex items-center justify-center mb-5 ${badgeColor}`}
        >
          <Icon size={38} />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900">Hoàn thành!</h2>
        <p className="text-sm text-slate-500 mt-1">{subtitle || title}</p>

        <div className="grid grid-cols-3 gap-3 mt-6">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-3">
            <div className="text-2xl font-extrabold text-emerald-600">
              {score}/{total}
            </div>
            <div className="text-xs font-medium text-emerald-700 mt-0.5">Đúng</div>
          </div>
          <div className="rounded-2xl bg-sky-50 border border-sky-100 p-3">
            <div className="text-2xl font-extrabold text-sky-600">{accuracy}%</div>
            <div className="text-xs font-medium text-sky-700 mt-0.5">Chính xác</div>
          </div>
          <div className="rounded-2xl bg-orange-50 border border-orange-100 p-3">
            <div className="text-2xl font-extrabold text-orange-500 tabular-nums">
              {formatTimer(elapsedSeconds)}
            </div>
            <div className="text-xs font-medium text-orange-700 mt-0.5">Thời gian</div>
          </div>
        </div>

        <p className="text-xs text-slate-400 mt-5">
          Kết quả đã được lưu vào Lịch sử luyện tập và Chuỗi ngày học.
        </p>

        <div className="flex items-center gap-3 mt-6">
          <button
            type="button"
            onClick={onExit}
            className="flex-1 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors"
          >
            Quay lại
          </button>
          <button
            type="button"
            onClick={onReplay}
            className="flex-1 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm shadow-lg shadow-emerald-200 transition-colors inline-flex items-center justify-center gap-2"
          >
            <RotateCcw size={16} />
            Chơi lại
          </button>
        </div>
      </div>
    </div>
  );
}
