import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Flame, PlusCircle, Gamepad2, ArrowRight, CheckCircle2 } from 'lucide-react';
import { db } from '../db/db';
import {
  computeOverviewStats,
  calculateStreak,
  getLast7DaysActivity,
} from '../db/statsService';
import { useAppStore } from '../store/useAppStore';

export default function HomePage() {
  const openAddVocabModal = useAppStore((s) => s.openAddVocabModal);
  const goToStudyHub = useAppStore((s) => s.goToStudyHub);

  const vocabs = useLiveQuery(() => db.vocabs.toArray(), []) || [];
  const studyLogs = useLiveQuery(() => db.studyLogs.toArray(), []) || [];

  const stats = useMemo(() => computeOverviewStats(vocabs), [vocabs]);
  const streak = useMemo(() => calculateStreak(studyLogs), [studyLogs]);
  const weekDays = useMemo(() => getLast7DaysActivity(studyLogs), [studyLogs]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 safe-top">
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Trang chủ
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Theo dõi tiến độ và bắt đầu phiên học từ vựng IELTS hôm nay.
        </p>
      </div>

      {/* Row 1: 2 large cards side by side (stacked on iPhone) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Left card: Thống kê (ONLY 3 sub-items: Tổng từ, Đã thuộc, Tiến độ %) */}
        <section className="bg-white rounded-2xl shadow-card border border-slate-100 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider">
              Thống kê
            </h3>
            <p className="text-xs text-slate-400 mt-1">Tổng quan kho từ vựng của bạn</p>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-6">
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-4 text-center">
              <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 tabular-nums">
                {stats.total}
              </div>
              <div className="text-xs font-bold text-emerald-700 mt-1">Tổng từ</div>
            </div>

            <div className="rounded-2xl bg-orange-50/70 border border-orange-100 p-4 text-center">
              <div className="text-2xl sm:text-3xl font-extrabold text-orange-500 tabular-nums">
                {stats.mastered}
              </div>
              <div className="text-xs font-bold text-orange-600 mt-1">Đã thuộc</div>
            </div>

            <div className="rounded-2xl bg-sky-50/70 border border-sky-100 p-4 text-center">
              <div className="text-2xl sm:text-3xl font-extrabold text-sky-600 tabular-nums">
                {stats.progress}%
              </div>
              <div className="text-xs font-bold text-sky-700 mt-1">Tiến độ</div>
            </div>
          </div>

          <div className="mt-5">
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-500"
                style={{ width: `${stats.progress}%` }}
              />
            </div>
          </div>
        </section>

        {/* Right card: Chuỗi ngày học */}
        <section className="rounded-2xl shadow-card bg-gradient-to-br from-orange-500 via-orange-500 to-amber-500 text-white p-6 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-8 -top-8 h-36 w-36 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute -left-6 -bottom-10 h-28 w-28 rounded-full bg-white/10 pointer-events-none" />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
                <Flame size={20} className="text-yellow-100 fill-yellow-200" />
              </div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-orange-50">
                Chuỗi ngày học
              </h3>
            </div>
          </div>

          <div className="relative my-5">
            <div className="flex items-baseline gap-2.5">
              <span className="text-5xl sm:text-6xl font-black tracking-tight tabular-nums">
                {streak}
              </span>
              <span className="text-xl font-bold text-orange-100">ngày</span>
            </div>
            <p className="text-xs text-orange-100/90 mt-1">
              {streak > 0
                ? 'Tuyệt vời! Duy trì học mỗi ngày để giữ chuỗi.'
                : 'Hoàn thành 1 phiên luyện tập để bắt đầu chuỗi ngày học.'}
            </p>
          </div>

          {/* 7 round dots representing the last 7 days (T2-CN) */}
          <div className="relative flex items-center justify-between gap-2 pt-3 border-t border-white/20">
            {weekDays.map((day) => (
              <div key={day.date} className="flex flex-col items-center gap-1.5">
                <div
                  title={`${day.date}: ${day.wordsPracticed} từ`}
                  className={`h-8 w-8 rounded-full flex items-center justify-center transition-all ${
                    day.studied
                      ? 'bg-white text-orange-500 shadow-md scale-105'
                      : day.isToday
                      ? 'bg-white/25 border-2 border-white/80 text-white'
                      : 'bg-white/15 border border-white/25 text-orange-100/70'
                  }`}
                >
                  {day.studied ? (
                    <CheckCircle2 size={16} strokeWidth={2.6} />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  )}
                </div>
                <span
                  className={`text-[11px] font-bold ${
                    day.studied || day.isToday ? 'text-white' : 'text-orange-100/80'
                  }`}
                >
                  {day.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Row 2: Truy cập nhanh (ONLY 2 cards) */}
      <section className="space-y-4">
        <h3 className="text-lg font-extrabold text-slate-900">Truy cập nhanh</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => openAddVocabModal()}
            className="group bg-white rounded-2xl shadow-card border border-slate-100 hover:border-emerald-300 p-5 text-left flex items-center justify-between gap-4 transition-all active:scale-[0.99]"
          >
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                <PlusCircle size={28} />
              </div>
              <div>
                <div className="text-base font-extrabold text-slate-900">Thêm từ</div>
                <div className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Tạo từ vựng cá nhân
                </div>
              </div>
            </div>
            <ArrowRight
              size={20}
              className="text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all shrink-0"
            />
          </button>

          <button
            type="button"
            onClick={() => goToStudyHub()}
            className="group bg-white rounded-2xl shadow-card border border-slate-100 hover:border-violet-300 p-5 text-left flex items-center justify-between gap-4 transition-all active:scale-[0.99]"
          >
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                <Gamepad2 size={28} />
              </div>
              <div>
                <div className="text-base font-extrabold text-slate-900">Luyện tập</div>
                <div className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Flashcard &amp; Games
                </div>
              </div>
            </div>
            <ArrowRight
              size={20}
              className="text-slate-300 group-hover:text-violet-500 group-hover:translate-x-1 transition-all shrink-0"
            />
          </button>
        </div>
      </section>
    </div>
  );
}
