import React from 'react';
import { X, ArrowRight, FileText, Languages } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const QUIZ_MODES = [
  {
    id: 'en-vn',
    title: 'Từ → Nghĩa',
    desc: 'Nhìn từ tiếng Anh, chọn nghĩa đúng',
    icon: ArrowRight,
    accent: 'bg-orange-50 text-orange-600 border-orange-200 hover:border-orange-400',
  },
  {
    id: 'context',
    title: 'Ngữ cảnh',
    desc: 'Che từ vựng trong câu ví dụ bằng _____, chọn từ phù hợp',
    icon: FileText,
    accent: 'bg-violet-50 text-violet-600 border-violet-200 hover:border-violet-400',
  },
  {
    id: 'vn-en',
    title: 'Nghĩa → Từ',
    desc: 'Nhìn nghĩa tiếng Việt, chọn từ tiếng Anh đúng',
    icon: Languages,
    accent: 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:border-emerald-400',
  },
];

export default function QuizModeModal({ onSelectMode }) {
  const isOpen = useAppStore((s) => s.isQuizModeOpen);
  const closeModal = useAppStore((s) => s.closeQuizModeModal);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 animate-pop">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900">Chọn chế độ Trắc nghiệm</h3>
            <p className="text-xs text-slate-500 mt-0.5">Hỗ trợ phím số 1–4 khi học trên macOS</p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">
          {QUIZ_MODES.map((mode) => {
            const Icon = mode.icon;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  closeModal();
                  onSelectMode(mode.id);
                }}
                className={`w-full flex items-center gap-4 p-4 rounded-2xl border-2 text-left transition-all active:scale-[0.99] bg-white ${mode.accent}`}
              >
                <div className="h-12 w-12 rounded-2xl bg-white shadow-sm flex items-center justify-center shrink-0">
                  <Icon size={22} />
                </div>
                <div>
                  <div className="font-extrabold text-slate-900 text-base">{mode.title}</div>
                  <div className="text-xs sm:text-sm text-slate-600 mt-0.5">{mode.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
