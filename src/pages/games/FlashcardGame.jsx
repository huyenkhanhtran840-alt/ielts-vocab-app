import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Check,
  X,
  ArrowLeftRight,
  Volume2,
} from 'lucide-react';
import GameHeader, { GameSummaryScreen } from '../../components/common/GameHeader';
import AudioButton from '../../components/common/AudioButton';
import { getPosBadgeClass } from '../DeckDetailPage';
import { toggleMastered } from '../../db/vocabService';
import { applySrsReview, formatIntervalLabel } from '../../db/srsService';
import { recordStudySession } from '../../db/statsService';
import { speakWord, stopSpeaking } from '../../utils/ttsHandler';
import { useGameShortcuts } from '../../utils/shortcutHandler';
import { useAppStore } from '../../store/useAppStore';

function normalizeCompare(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[.,!?;:()"'`’“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLenientMatch(input, target) {
  const userVal = normalizeCompare(input);
  if (!userVal) return false;
  const targetVal = normalizeCompare(target);
  if (userVal === targetVal) return true;
  if (targetVal.includes(userVal) && userVal.length >= Math.min(3, targetVal.length)) {
    return true;
  }
  const segments = String(target || '')
    .split(/[,;/]/)
    .map((s) => normalizeCompare(s))
    .filter(Boolean);
  return segments.some((seg) => seg === userVal || (seg.includes(userVal) && userVal.length >= 3));
}

export default function FlashcardGame({ words = [], deckName, srsMode = false, onExit }) {
  const showToast = useAppStore((s) => s.showToast);

  const [sessionWords, setSessionWords] = useState(words);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState('EN_VN'); // 'EN_VN' | 'VN_EN'
  const [isFlipped, setIsFlipped] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [checkResult, setCheckResult] = useState(null); // null | 'correct' | 'wrong'
  const [resultsMap, setResultsMap] = useState({}); // { [id]: true/false }
  const [finished, setFinished] = useState(false);
  const [srsFeedback, setSrsFeedback] = useState('');

  const totalTime = Math.max(60, sessionWords.length * 45);
  const [timeLeft, setTimeLeft] = useState(totalTime);
  const startTimeRef = useRef(Date.now());
  const recordedRef = useRef(false);

  const current = sessionWords[index];

  useEffect(() => {
    if (finished || !sessionWords.length) return undefined;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [finished, sessionWords.length]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const finishSession = async (finalMap) => {
    setFinished(true);
    if (recordedRef.current) return;
    recordedRef.current = true;
    const values = Object.values(finalMap);
    const score = values.filter(Boolean).length;
    await recordStudySession({
      mode: srsMode ? 'srs' : 'flashcard',
      deckName: deckName || 'Bộ từ',
      score,
      total: sessionWords.length,
    });
  };

  const resetCardState = () => {
    setIsFlipped(false);
    setTypedAnswer('');
    setCheckResult(null);
    setSrsFeedback('');
  };

  const handlePrev = () => {
    if (index > 0) {
      setIndex((i) => i - 1);
      resetCardState();
    }
  };

  const handleNext = () => {
    if (index < sessionWords.length - 1) {
      setIndex((i) => i + 1);
      resetCardState();
    } else {
      finishSession(resultsMap);
    }
  };

  const handleMark = async (remembered) => {
    if (!current) return;
    const nextMap = { ...resultsMap, [current.id]: remembered };
    setResultsMap(nextMap);

    try {
      if (srsMode) {
        const updated = await applySrsReview(current.id, remembered ? 4 : 1);
        if (updated) {
          const msg = formatIntervalLabel(updated.interval);
          setSrsFeedback(msg);
          showToast(`${current.word}: ${msg}`, remembered ? 'success' : 'info');
        }
      } else {
        await toggleMastered(current.id, remembered);
      }
    } catch {
      // Non-fatal UI fallback
    }

    if (index < sessionWords.length - 1) {
      setTimeout(() => {
        setIndex((i) => i + 1);
        resetCardState();
      }, srsMode ? 320 : 120);
    } else {
      finishSession(nextMap);
    }
  };

  const handleCheckTyped = (e) => {
    if (e) e.preventDefault();
    if (!current || !typedAnswer.trim()) return;
    const target = direction === 'EN_VN' ? current.meaning : current.word;
    const ok = isLenientMatch(typedAnswer, target);
    setCheckResult(ok ? 'correct' : 'wrong');
    if (ok) {
      setIsFlipped(true);
    }
  };

  const handleReplay = () => {
    recordedRef.current = false;
    startTimeRef.current = Date.now();
    setSessionWords([...words]);
    setIndex(0);
    setResultsMap({});
    setFinished(false);
    setTimeLeft(Math.max(60, words.length * 45));
    resetCardState();
  };

  useGameShortcuts(
    {
      space: () => setIsFlipped((f) => !f),
      'ctrl+left': handlePrev,
      'ctrl+right': handleNext,
      'ctrl+s': () => current && speakWord(current.word),
      'ctrl+1': () => handleMark(false),
      'ctrl+2': () => handleMark(true),
    },
    !finished
  );

  if (finished) {
    const score = Object.values(resultsMap).filter(Boolean).length;
    const elapsed = Math.round((Date.now() - startTimeRef.current) / 1000);
    return (
      <GameSummaryScreen
        title={srsMode ? 'Ôn tập ngắt quãng (SRS)' : 'Flashcard'}
        subtitle={deckName}
        score={score}
        total={sessionWords.length}
        elapsedSeconds={elapsed}
        onReplay={handleReplay}
        onExit={onExit}
      />
    );
  }

  if (!current) return null;

  const isEnFront = direction === 'EN_VN';
  const scoreSoFar = Object.values(resultsMap).filter(Boolean).length;
  const targetHint = isEnFront ? 'Gõ nghĩa tiếng Việt...' : 'Gõ từ tiếng Anh...';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <GameHeader
        title={srsMode ? 'Ôn tập SRS' : 'Flashcard'}
        current={index + 1}
        total={sessionWords.length}
        progressLabel={`Thẻ ${index + 1} / ${sessionWords.length} • Thuộc: ${scoreSoFar}`}
        timeLeft={timeLeft}
        onReplay={handleReplay}
        onExit={onExit}
        extra={
          <button
            type="button"
            onClick={() => {
              setDirection((d) => (d === 'EN_VN' ? 'VN_EN' : 'EN_VN'));
              resetCardState();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-violet-50 border border-violet-200 text-violet-700 text-xs font-extrabold hover:bg-violet-100"
          >
            <ArrowLeftRight size={13} />
            {direction === 'EN_VN' ? 'EN→VN' : 'VN→EN'}
          </button>
        }
      />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 flex flex-col gap-5">
        {/* 3D Flip Card */}
        <div
          onClick={() => setIsFlipped((f) => !f)}
          className="perspective-1200 cursor-pointer select-none"
        >
          <div
            className={`relative w-full min-h-[300px] sm:min-h-[340px] transition-transform duration-500 preserve-3d ${
              isFlipped ? 'rotate-y-180' : ''
            }`}
          >
            {/* Front face */}
            <div className="absolute inset-0 backface-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-600 text-white shadow-xl shadow-violet-200/70 p-7 flex flex-col items-center justify-center text-center">
              <div className="flex items-center gap-2 mb-3">
                {current.partOfSpeech && (
                  <span className="px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-bold uppercase tracking-wide">
                    {current.partOfSpeech}
                  </span>
                )}
                {srsMode && (
                  <span className="px-2.5 py-1 rounded-full bg-pink-400/30 text-[11px] font-bold">
                    SM-2 • Lần {current.repetition || 0}
                  </span>
                )}
              </div>

              <div className="text-3xl sm:text-5xl font-black tracking-tight break-words max-w-full">
                {isEnFront ? current.word : current.meaning}
              </div>

              {isEnFront && current.pronunciation && (
                <div className="mt-3 text-base sm:text-lg text-purple-100 font-medium">
                  {current.pronunciation}
                </div>
              )}

              <div className="mt-4" onClick={(e) => e.stopPropagation()}>
                <AudioButton text={current.word} variant="ghost" size="md" />
              </div>

              <div className="mt-auto pt-6 text-xs text-purple-100/80 font-medium flex items-center gap-1.5">
                <RotateCw size={13} />
                Nhấn Space hoặc click để lật
              </div>
            </div>

            {/* Back face */}
            <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl bg-white border-2 border-violet-200 shadow-card p-7 flex flex-col items-center justify-center text-center">
              <div className="flex items-center gap-2 mb-2">
                {current.partOfSpeech && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border uppercase ${getPosBadgeClass(
                      current.partOfSpeech
                    )}`}
                  >
                    {current.partOfSpeech}
                  </span>
                )}
              </div>

              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 break-words max-w-full">
                {isEnFront ? current.meaning : current.word}
              </div>

              {!isEnFront && current.pronunciation && (
                <div className="mt-1.5 text-sm text-slate-500 font-medium">
                  {current.pronunciation}
                </div>
              )}

              {current.example && (
                <div className="mt-5 p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-sm text-slate-700 leading-relaxed max-w-md">
                  “{current.example}”
                </div>
              )}

              {current.notes && (
                <div className="mt-2.5 text-xs italic text-violet-600 font-medium">
                  {current.notes}
                </div>
              )}

              {srsFeedback && (
                <div className="mt-3 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                  {srsFeedback}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Typing quick check */}
        <form onSubmit={handleCheckTyped} className="flex items-center gap-2">
          <input
            type="text"
            value={typedAnswer}
            onChange={(e) => {
              setTypedAnswer(e.target.value);
              setCheckResult(null);
            }}
            placeholder={targetHint}
            className={`flex-1 px-4 py-3 rounded-2xl bg-white border-2 text-sm font-medium focus:outline-none transition-colors ${
              checkResult === 'correct'
                ? 'border-emerald-400 bg-emerald-50/40'
                : checkResult === 'wrong'
                ? 'border-rose-400 bg-rose-50/40'
                : 'border-slate-200 focus:border-violet-400'
            }`}
          />
          <button
            type="submit"
            className="px-5 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shrink-0 active:scale-95 transition-all"
          >
            Check
          </button>
        </form>

        {checkResult && (
          <div
            className={`text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-2 ${
              checkResult === 'correct'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            {checkResult === 'correct' ? (
              <>
                <Check size={15} /> Chính xác!
              </>
            ) : (
              <>
                <X size={15} /> Chưa khớp. Đáp án: {isEnFront ? current.meaning : current.word}
              </>
            )}
          </div>
        )}

        {/* Bottom action row */}
        <div className="grid grid-cols-5 gap-2 sm:gap-3 pt-1">
          <button
            type="button"
            onClick={handlePrev}
            disabled={index === 0}
            className="flex flex-col items-center justify-center gap-1 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 text-xs font-bold active:scale-95 transition-all"
          >
            <ChevronLeft size={18} />
            <span>Trước</span>
            <span className="hidden sm:inline text-[10px] text-slate-400 font-medium">Ctrl+←</span>
          </button>

          <button
            type="button"
            onClick={() => speakWord(current.word)}
            className="flex flex-col items-center justify-center gap-1 py-3 rounded-2xl bg-violet-50 border border-violet-200 text-violet-700 hover:bg-violet-100 text-xs font-bold active:scale-95 transition-all"
          >
            <Volume2 size={18} />
            <span>Loa</span>
            <span className="hidden sm:inline text-[10px] text-violet-400 font-medium">Ctrl+S</span>
          </button>

          <button
            type="button"
            onClick={() => handleMark(false)}
            className="flex flex-col items-center justify-center gap-1 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white shadow-md shadow-rose-200 text-xs font-bold active:scale-95 transition-all"
          >
            <X size={18} />
            <span>Quên</span>
            <span className="hidden sm:inline text-[10px] text-rose-100 font-medium">Ctrl+1</span>
          </button>

          <button
            type="button"
            onClick={() => handleMark(true)}
            className="flex flex-col items-center justify-center gap-1 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white shadow-md shadow-emerald-200 text-xs font-bold active:scale-95 transition-all"
          >
            <Check size={18} />
            <span>Thuộc</span>
            <span className="hidden sm:inline text-[10px] text-emerald-100 font-medium">Ctrl+2</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            className="flex flex-col items-center justify-center gap-1 py-3 rounded-2xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold active:scale-95 transition-all"
          >
            <ChevronRight size={18} />
            <span>Tiếp</span>
            <span className="hidden sm:inline text-[10px] text-slate-400 font-medium">Ctrl+→</span>
          </button>
        </div>
      </main>
    </div>
  );
}
