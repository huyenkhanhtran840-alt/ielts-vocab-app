import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Eye, Lightbulb, Check, ChevronRight, XCircle, Gauge } from 'lucide-react';
import { recordStudySession } from '../../db/statsService';
import GameHeader, { GameSummaryScreen } from '../../components/common/GameHeader';
import { getPosBadgeClass } from '../DeckDetailPage';
import { maskWordInSentence } from './QuizGame';
import { getTtsPreferences, setTtsPreferences, speakWord, stopSpeaking } from '../../utils/ttsHandler';
import { useGameShortcuts } from '../../utils/shortcutHandler';

const SPEEDS = [0.75, 1, 1.25];

function normalizeAnswer(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function buildHintText(target, hintsUsed) {
  const clean = String(target || '').trim();
  if (!clean || hintsUsed <= 0) return '';
  const letters = clean.split('');
  const nonSpaceCount = letters.filter((ch) => ch !== ' ').length;
  const revealCount = Math.min(
    nonSpaceCount,
    Math.ceil((nonSpaceCount * hintsUsed) / 4) + (hintsUsed === 3 ? 1 : 0)
  );
  let shown = 0;
  return letters
    .map((ch) => {
      if (ch === ' ') return '  ';
      if (shown < revealCount) {
        shown += 1;
        return ch;
      }
      return '_';
    })
    .join(' ');
}

export default function DictationGame({ words = [], deckName, onExit }) {
  const [index, setIndex] = useState(0);
  const [speed, setSpeed] = useState(() => getTtsPreferences().rate || 1);
  const [inputValue, setInputValue] = useState('');
  const [showExample, setShowExample] = useState(false);
  const [hintsLeft, setHintsLeft] = useState(3);
  const [status, setStatus] = useState(null); // null | 'correct' | 'wrong'
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [playing, setPlaying] = useState(false);

  const totalTime = Math.max(60, words.length * 45);
  const [timeLeft, setTimeLeft] = useState(totalTime);
  const startTimeRef = useRef(Date.now());
  const recordedRef = useRef(false);
  const inputRef = useRef(null);

  const current = words[index];
  const hintsUsed = 3 - hintsLeft;

  const playAudio = async (wordText, overrideRate) => {
    if (!wordText) return;
    setPlaying(true);
    try {
      await speakWord(wordText, { rate: overrideRate ?? speed });
    } finally {
      setPlaying(false);
    }
  };

  // Auto-play audio on new question
  useEffect(() => {
    if (!finished && current?.word) {
      const t = setTimeout(() => {
        playAudio(current.word);
      }, 220);
      inputRef.current?.focus();
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, finished, current?.id]);

  useEffect(() => {
    if (finished || !words.length) return undefined;
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [finished, words.length]);

  useEffect(() => () => stopSpeaking(), []);

  const cycleSpeed = () => {
    setSpeed((prev) => {
      const nextIdx = (SPEEDS.indexOf(prev) + 1) % SPEEDS.length;
      const next = SPEEDS[nextIdx];
      setTtsPreferences({ rate: next });
      return next;
    });
  };

  const finishSession = async (finalScore) => {
    setFinished(true);
    if (recordedRef.current) return;
    recordedRef.current = true;
    await recordStudySession({
      mode: 'dictation',
      deckName: deckName || 'Bộ từ',
      score: finalScore,
      total: words.length,
    });
  };

  const resetQuestion = () => {
    setInputValue('');
    setShowExample(false);
    setHintsLeft(3);
    setStatus(null);
  };

  const handleCheck = () => {
    if (!current || status !== null) return;
    const userVal = normalizeAnswer(inputValue);
    if (!userVal) return;
    const ok = userVal === normalizeAnswer(current.word);
    setStatus(ok ? 'correct' : 'wrong');
    if (ok) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (index < words.length - 1) {
      setIndex((i) => i + 1);
      resetQuestion();
    } else {
      finishSession(score);
    }
  };

  const handleUseHint = () => {
    if (status !== null || hintsLeft <= 0) return;
    setHintsLeft((h) => Math.max(0, h - 1));
  };

  const handleReplay = () => {
    recordedRef.current = false;
    startTimeRef.current = Date.now();
    setIndex(0);
    setScore(0);
    setFinished(false);
    setTimeLeft(Math.max(60, words.length * 45));
    resetQuestion();
  };

  useGameShortcuts(
    {
      'ctrl+h': cycleSpeed,
      'ctrl+x': () => current && playAudio(current.word),
      'ctrl+e': () => setShowExample((v) => !v),
      'ctrl+space': handleUseHint,
      enter: () => {
        if (status === null) handleCheck();
        else handleNext();
      },
    },
    !finished
  );

  if (finished) {
    const elapsed = Math.round((Date.now() - startTimeRef.current) / 1000);
    return (
      <GameSummaryScreen
        title="Nghe viết"
        subtitle={deckName}
        score={score}
        total={words.length}
        elapsedSeconds={elapsed}
        onReplay={handleReplay}
        onExit={onExit}
      />
    );
  }

  if (!current) return null;

  const maskedExample = maskWordInSentence(current.example, current.word).masked;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <GameHeader
        title="Nghe viết"
        current={index + 1}
        total={words.length}
        progressLabel={`Từ ${index + 1} / ${words.length} • Đúng: ${score}`}
        timeLeft={timeLeft}
        onReplay={handleReplay}
        onExit={onExit}
        extra={
          <button
            type="button"
            onClick={cycleSpeed}
            title="Đổi tốc độ nghe (Ctrl+H)"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 text-xs font-extrabold"
          >
            <Gauge size={13} />
            {speed}x
          </button>
        }
      />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 flex flex-col gap-5">
        <section className="bg-white rounded-3xl shadow-card border border-slate-100 p-7 sm:p-9 text-center space-y-4">
          <button
            type="button"
            onClick={() => playAudio(current.word)}
            title="Nghe lại (Ctrl+X)"
            className={`mx-auto h-24 w-24 rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white shadow-xl shadow-emerald-200 flex items-center justify-center active:scale-95 transition-all ${
              playing ? 'ring-8 ring-emerald-200/70 scale-105' : ''
            }`}
          >
            <Volume2 size={42} className={playing ? 'animate-pulse' : ''} />
          </button>

          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Nghe và gõ từ tiếng Anh
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Ctrl+X để nghe lại • Ctrl+H để đổi tốc độ ({speed}x)
            </p>
          </div>

          <div className="flex items-center justify-center gap-2">
            {current.partOfSpeech && (
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border uppercase ${getPosBadgeClass(
                  current.partOfSpeech
                )}`}
              >
                {current.partOfSpeech}
              </span>
            )}
          </div>

          {hintsUsed > 0 && (
            <div className="inline-block px-4 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 font-mono text-base sm:text-lg font-bold tracking-wider">
              {buildHintText(current.word, hintsUsed)}
            </div>
          )}

          {showExample && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs sm:text-sm text-slate-700 italic">
              {maskedExample || 'Chưa có câu ví dụ cho từ này.'}
            </div>
          )}
        </section>

        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (status === null) handleCheck();
              else handleNext();
            }
          }}
          disabled={status !== null}
          placeholder="Gõ từ bạn nghe được..."
          className={`w-full px-5 py-4 rounded-2xl bg-white border-2 text-center text-lg sm:text-xl font-bold focus:outline-none transition-all ${
            status === 'correct'
              ? 'border-emerald-500 bg-emerald-50/50 text-emerald-900'
              : status === 'wrong'
              ? 'border-rose-500 bg-rose-50/50 text-rose-900 animate-shake'
              : 'border-slate-200 focus:border-teal-500'
          }`}
        />

        {status !== null && (
          <div
            className={`p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              status === 'correct'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border border-rose-200 text-rose-800'
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-bold">
                {status === 'correct' ? <Check size={18} /> : <XCircle size={18} />}
                <span>
                  {status === 'correct' ? 'Chính xác!' : `Đáp án đúng: ${current.word}`}
                </span>
              </div>
              <div className="text-xs opacity-85">
                {current.pronunciation ? `${current.pronunciation} • ` : ''}
                {current.meaning}
              </div>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold shrink-0"
            >
              {index < words.length - 1 ? 'Tiếp theo' : 'Hoàn thành'}
              <ChevronRight size={15} />
            </button>
          </div>
        )}

        {/* 3 buttons: Xem ví dụ (Ctrl+E), Gợi ý (3) (Ctrl+Space), Kiểm tra (Enter) */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setShowExample((v) => !v)}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold active:scale-95 transition-all"
          >
            <Eye size={16} />
            <span>Xem ví dụ</span>
            <span className="hidden md:inline text-[10px] text-slate-400">(Ctrl+E)</span>
          </button>

          <button
            type="button"
            onClick={handleUseHint}
            disabled={hintsLeft <= 0 || status !== null}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-800 text-xs sm:text-sm font-bold disabled:opacity-45 active:scale-95 transition-all"
          >
            <Lightbulb size={16} />
            <span>Gợi ý ({hintsLeft})</span>
            <span className="hidden md:inline text-[10px] text-amber-600">(Ctrl+Space)</span>
          </button>

          <button
            type="button"
            onClick={status === null ? handleCheck : handleNext}
            className="flex flex-col sm:flex-row items-center justify-center gap-1.5 py-3 px-2 rounded-2xl bg-teal-500 hover:bg-teal-600 text-white text-xs sm:text-sm font-bold shadow-lg shadow-teal-200 active:scale-95 transition-all"
          >
            <Check size={16} />
            <span>{status === null ? 'Kiểm tra' : 'Tiếp'}</span>
            <span className="hidden md:inline text-[10px] text-teal-100">(Enter)</span>
          </button>
        </div>
      </main>
    </div>
  );
}
