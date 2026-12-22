import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Layers,
  ListChecks,
  Link2,
  Keyboard,
  Headphones,
  Brain,
  History,
  Play,
} from 'lucide-react';
import { db } from '../db/db';
import { filterVocabsForStudy, shuffleArray } from '../db/vocabService';
import { getDueVocabs } from '../db/srsService';
import { useAppStore } from '../store/useAppStore';
import QuizModeModal from '../components/modals/QuizModeModal';

const STUDY_MODES = [
  {
    id: 'flashcard',
    title: 'Flashcard',
    desc: 'Lật thẻ học từ vựng',
    icon: Layers,
    gradient: 'from-violet-500 to-purple-600',
    shadow: 'shadow-violet-200',
  },
  {
    id: 'quiz',
    title: 'Trắc nghiệm',
    desc: 'Chọn đáp án đúng',
    icon: ListChecks,
    gradient: 'from-orange-500 to-amber-500',
    shadow: 'shadow-orange-200',
  },
  {
    id: 'matching',
    title: 'Nối từ với nghĩa',
    desc: 'Ghép đôi từ vựng và nghĩa',
    icon: Link2,
    gradient: 'from-sky-500 to-blue-600',
    shadow: 'shadow-sky-200',
  },
  {
    id: 'typing',
    title: 'Gõ từ vựng',
    desc: 'Nhìn nghĩa và gõ từ tiếng Anh',
    icon: Keyboard,
    gradient: 'from-emerald-500 to-green-600',
    shadow: 'shadow-emerald-200',
  },
  {
    id: 'dictation',
    title: 'Nghe viết',
    desc: 'Nghe phát âm và viết từ',
    icon: Headphones,
    gradient: 'from-teal-500 to-cyan-600',
    shadow: 'shadow-teal-200',
  },
];

const MODE_LABELS = {
  flashcard: 'Flashcard',
  srs: 'Ôn tập SRS',
  quiz: 'Trắc nghiệm',
  'quiz-en-vn': 'Trắc nghiệm (Từ → Nghĩa)',
  'quiz-context': 'Trắc nghiệm (Ngữ cảnh)',
  'quiz-vn-en': 'Trắc nghiệm (Nghĩa → Từ)',
  matching: 'Nối từ với nghĩa',
  typing: 'Gõ từ vựng',
  dictation: 'Nghe viết',
};

function formatPlayedAt(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StudyHubPage() {
  const studyConfig = useAppStore((s) => s.studyConfig);
  const updateStudyConfig = useAppStore((s) => s.updateStudyConfig);
  const openQuizModeModal = useAppStore((s) => s.openQuizModeModal);
  const startGame = useAppStore((s) => s.startGame);
  const showToast = useAppStore((s) => s.showToast);

  const decks = useLiveQuery(async () => {
    const rows = await db.decks.toArray();
    return rows.filter((d) => !d.isDeleted).sort((a, b) => b.createdAt - a.createdAt);
  }, []) || [];

  const allVocabs = useLiveQuery(async () => {
    const rows = await db.vocabs.toArray();
    return rows.filter((v) => !v.isDeleted);
  }, []) || [];

  const history = useLiveQuery(async () => {
    return db.gameHistory.orderBy('playedAt').reverse().limit(15).toArray();
  }, []) || [];

  const readyWords = useMemo(
    () => filterVocabsForStudy(allVocabs, studyConfig),
    [allVocabs, studyConfig]
  );

  const dueSrsWords = useMemo(() => getDueVocabs(allVocabs), [allVocabs]);

  const currentDeckName = useMemo(() => {
    if (studyConfig.deckId === 'all') return 'Tất cả bộ từ';
    return decks.find((d) => d.id === studyConfig.deckId)?.name || 'Bộ từ';
  }, [decks, studyConfig.deckId]);

  const ensureWords = (words) => {
    if (!words || words.length === 0) {
      showToast('Không có từ nào sẵn sàng với bộ lọc hiện tại.', 'error');
      return false;
    }
    return true;
  };

  const launchMode = (modeId) => {
    if (modeId === 'quiz') {
      if (!ensureWords(readyWords)) return;
      openQuizModeModal();
      return;
    }
    const prepared = filterVocabsForStudy(allVocabs, studyConfig);
    if (!ensureWords(prepared)) return;
    startGame({
      mode: modeId,
      deckName: currentDeckName,
      words: prepared,
      srsMode: false,
    });
  };

  const handleSelectQuizMode = (quizMode) => {
    const prepared = filterVocabsForStudy(allVocabs, studyConfig);
    if (!ensureWords(prepared)) return;
    startGame({
      mode: 'quiz',
      quizMode,
      deckName: currentDeckName,
      words: prepared,
      srsMode: false,
    });
  };

  const handleStartSrs = () => {
    if (dueSrsWords.length === 0) {
      showToast('Chưa có từ nào đến lịch ôn SM-2 lúc này!', 'info');
      return;
    }
    startGame({
      mode: 'flashcard',
      srsMode: true,
      deckName: 'Ôn tập ngắt quãng (SRS)',
      words: shuffleArray(dueSrsWords),
    });
  };

  return (
    <div className="space-y-6">
      {/* Filter bar (4 dropdowns + green ready count badge) */}
      <section className="bg-white rounded-2xl shadow-card border border-slate-100 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">
            Cấu hình phiên học
          </h3>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold">
            {readyWords.length} TỪ SẴN SÀNG
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
              Bộ từ vựng
            </label>
            <select
              value={studyConfig.deckId}
              onChange={(e) => updateStudyConfig({ deckId: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-400"
            >
              <option value="all">Tất cả bộ từ</option>
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
              Bộ lọc
            </label>
            <select
              value={studyConfig.statusFilter}
              onChange={(e) => updateStudyConfig({ statusFilter: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-400"
            >
              <option value="unmastered">Chưa thuộc</option>
              <option value="mastered">Đã thuộc</option>
              <option value="all">Tất cả</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
              Thứ tự
            </label>
            <select
              value={studyConfig.sortOrder}
              onChange={(e) => updateStudyConfig({ sortOrder: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-400"
            >
              <option value="random">Ngẫu nhiên</option>
              <option value="newest">Mới nhất</option>
              <option value="oldest">Cũ nhất</option>
              <option value="az">A-Z</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
              Số lượng
            </label>
            <select
              value={String(studyConfig.limit)}
              onChange={(e) => updateStudyConfig({ limit: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-400"
            >
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="30">30</option>
              <option value="50">50</option>
              <option value="all">Tất cả</option>
            </select>
          </div>
        </div>
      </section>

      {/* 5 Study Mode Cards (NO Special card!) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {STUDY_MODES.map((mode) => {
          const Icon = mode.icon;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => launchMode(mode.id)}
              className={`group rounded-2xl bg-gradient-to-br ${mode.gradient} text-white p-5 text-left shadow-lg ${mode.shadow} hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-between gap-4`}
            >
              <div className="space-y-2">
                <div className="h-11 w-11 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <Icon size={22} />
                </div>
                <div>
                  <div className="text-lg font-extrabold leading-tight">{mode.title}</div>
                  <div className="text-xs text-white/90 mt-0.5">{mode.desc}</div>
                </div>
              </div>
              <div className="h-9 w-9 rounded-full bg-white/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                <Play size={16} className="fill-current ml-0.5" />
              </div>
            </button>
          );
        })}
      </section>

      {/* SRS Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-pink-500 text-white p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
            <Brain size={26} />
          </div>
          <div>
            <h3 className="text-lg font-extrabold">Ôn tập ngắt quãng (SRS)</h3>
            <p className="text-xs sm:text-sm text-purple-100 mt-0.5">
              Thuật toán SM-2 tự động lọc các từ đến lịch ôn ({dueSrsWords.length} từ cần ôn tập).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleStartSrs}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white text-violet-700 hover:bg-purple-50 font-extrabold text-sm shadow-md shrink-0 active:scale-95 transition-all"
        >
          <Play size={16} className="fill-current" />
          Bắt đầu ôn tập
        </button>
      </section>

      {/* Game History */}
      <section className="bg-white rounded-2xl shadow-card border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <History size={18} className="text-slate-500" />
          <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
            Lịch sử luyện tập
          </h3>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Chưa có phiên luyện tập nào. Hãy chọn một chế độ ở trên để bắt đầu!
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 truncate">
                    {MODE_LABELS[item.mode] || item.mode}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {item.deckName} • {formatPlayedAt(item.playedAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-xs font-bold text-slate-700 tabular-nums">
                    {item.score}/{item.total}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold tabular-nums ${
                      item.accuracy >= 80
                        ? 'bg-emerald-50 text-emerald-700'
                        : item.accuracy >= 50
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {item.accuracy}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <QuizModeModal onSelectMode={handleSelectQuizMode} />
    </div>
  );
}
