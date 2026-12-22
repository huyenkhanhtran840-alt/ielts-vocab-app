import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, XCircle, ChevronRight } from 'lucide-react';
import { db } from '../../db/db';
import { shuffleArray } from '../../db/vocabService';
import { recordStudySession } from '../../db/statsService';
import GameHeader, { GameSummaryScreen } from '../../components/common/GameHeader';
import AudioButton from '../../components/common/AudioButton';
import { getPosBadgeClass } from '../DeckDetailPage';
import { speakWord, stopSpeaking } from '../../utils/ttsHandler';
import { useGameShortcuts } from '../../utils/shortcutHandler';

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function maskWordInSentence(sentence, targetWord) {
  const cleanSentence = String(sentence || '').trim();
  const cleanTarget = String(targetWord || '').trim();
  if (!cleanSentence || !cleanTarget) return { masked: '', didMask: false };

  const exactRegex = new RegExp(`\\b${escapeRegExp(cleanTarget)}(?:s|es|ed|ing)?\\b`, 'gi');
  if (exactRegex.test(cleanSentence)) {
    return { masked: cleanSentence.replace(exactRegex, '_____'), didMask: true };
  }

  // Fallback substring check for multi-word phrases
  const looseRegex = new RegExp(escapeRegExp(cleanTarget), 'gi');
  if (looseRegex.test(cleanSentence)) {
    return { masked: cleanSentence.replace(looseRegex, '_____'), didMask: true };
  }

  return { masked: cleanSentence, didMask: false };
}

function buildQuestion(word, pool, requestedMode) {
  let effectiveMode = requestedMode;
  let maskedExample = '';

  if (requestedMode === 'context') {
    const { masked, didMask } = maskWordInSentence(word.example, word.word);
    if (didMask) {
      maskedExample = masked;
    } else {
      effectiveMode = 'en-vn'; // Graceful fallback per specification
    }
  }

  const distractors = shuffleArray(pool.filter((p) => p.id !== word.id)).slice(0, 3);
  const options = shuffleArray([word, ...distractors]).map((item) => ({
    id: item.id,
    label: effectiveMode === 'en-vn' ? item.meaning : item.word,
    isCorrect: item.id === word.id,
  }));

  return {
    word,
    effectiveMode,
    maskedExample,
    options,
  };
}

export default function QuizGame({ words = [], quizMode = 'en-vn', deckName, onExit }) {
  const allDbVocabs = useLiveQuery(async () => {
    const rows = await db.vocabs.toArray();
    return rows.filter((v) => !v.isDeleted);
  }, []);

  const pool = useMemo(() => {
    const map = new Map();
    [...(allDbVocabs || []), ...words].forEach((v) => {
      if (v && !v.isDeleted) map.set(v.id, v);
    });
    return Array.from(map.values());
  }, [allDbVocabs, words]);

  const [sessionSeed, setSessionSeed] = useState(0);
  const [questions, setQuestions] = useState([]);
  const [index, setIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const totalTime = Math.max(45, words.length * 20);
  const [timeLeft, setTimeLeft] = useState(totalTime);
  const startTimeRef = useRef(Date.now());
  const recordedRef = useRef(false);

  const dbLoaded = allDbVocabs !== undefined;

  useEffect(() => {
    if (!dbLoaded || !pool.length || !words.length) return;
    setQuestions(words.map((w) => buildQuestion(w, pool, quizMode)));
    // Only rebuild when DB initially loads or session replays
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionSeed, dbLoaded]);

  useEffect(() => {
    if (finished || !questions.length) return undefined;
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
  }, [finished, questions.length]);

  useEffect(() => {
    if (timeLeft === 0 && !finished && questions.length > 0) {
      finishSession(score);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  useEffect(() => () => stopSpeaking(), []);

  const currentQ = questions[index];

  const finishSession = async (finalScore) => {
    setFinished(true);
    if (recordedRef.current) return;
    recordedRef.current = true;
    await recordStudySession({
      mode: `quiz-${quizMode}`,
      deckName: deckName || 'Bộ từ',
      score: finalScore,
      total: questions.length,
    });
  };

  const handleSelectOption = (option) => {
    if (!currentQ || selectedOptionId !== null) return;
    setSelectedOptionId(option.id);
    if (option.isCorrect) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (index < questions.length - 1) {
      setIndex((i) => i + 1);
      setSelectedOptionId(null);
    } else {
      finishSession(score);
    }
  };

  const handleReplay = () => {
    recordedRef.current = false;
    startTimeRef.current = Date.now();
    setIndex(0);
    setSelectedOptionId(null);
    setScore(0);
    setFinished(false);
    setTimeLeft(Math.max(45, words.length * 20));
    setSessionSeed((s) => s + 1);
  };

  useGameShortcuts(
    {
      'ctrl+x': () => currentQ && speakWord(currentQ.word.word),
      1: () => currentQ?.options[0] && handleSelectOption(currentQ.options[0]),
      2: () => currentQ?.options[1] && handleSelectOption(currentQ.options[1]),
      3: () => currentQ?.options[2] && handleSelectOption(currentQ.options[2]),
      4: () => currentQ?.options[3] && handleSelectOption(currentQ.options[3]),
      enter: () => selectedOptionId !== null && handleNext(),
    },
    !finished
  );

  const modeTitle =
    quizMode === 'context'
      ? 'Trắc nghiệm: Ngữ cảnh'
      : quizMode === 'vn-en'
      ? 'Trắc nghiệm: Nghĩa → Từ'
      : 'Trắc nghiệm: Từ → Nghĩa';

  if (finished) {
    const elapsed = Math.round((Date.now() - startTimeRef.current) / 1000);
    return (
      <GameSummaryScreen
        title={modeTitle}
        subtitle={deckName}
        score={score}
        total={questions.length}
        elapsedSeconds={elapsed}
        onReplay={handleReplay}
        onExit={onExit}
      />
    );
  }

  if (!currentQ) return null;

  const { word, effectiveMode, maskedExample, options } = currentQ;
  const answered = selectedOptionId !== null;
  const showIpaAndAudio = effectiveMode === 'en-vn' || answered;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <GameHeader
        title={modeTitle}
        current={index + 1}
        total={questions.length}
        progressLabel={`Câu ${index + 1} / ${questions.length} • Đúng: ${score}`}
        timeLeft={timeLeft}
        onReplay={handleReplay}
        onExit={onExit}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 flex flex-col gap-5">
        {/* Question Card */}
        <section className="bg-white rounded-3xl shadow-card border border-slate-100 p-6 sm:p-8 text-center">
          <div className="flex items-center justify-center gap-2 mb-3">
            <span className="px-3 py-1 rounded-full bg-orange-50 text-orange-600 text-xs font-bold">
              {effectiveMode === 'context'
                ? 'Chọn từ phù hợp vào chỗ trống'
                : effectiveMode === 'vn-en'
                ? 'Chọn từ tiếng Anh đúng'
                : 'Chọn nghĩa tiếng Việt đúng'}
            </span>
            {word.partOfSpeech && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border uppercase ${getPosBadgeClass(
                  word.partOfSpeech
                )}`}
              >
                {word.partOfSpeech}
              </span>
            )}
          </div>

          {effectiveMode === 'context' ? (
            <div className="space-y-3">
              <p className="text-xl sm:text-2xl font-bold text-slate-900 leading-relaxed">
                {maskedExample}
              </p>
              <p className="text-xs text-slate-500 font-medium">Gợi ý nghĩa: {word.meaning}</p>
            </div>
          ) : effectiveMode === 'vn-en' ? (
            <div className="text-2xl sm:text-4xl font-black text-slate-900">{word.meaning}</div>
          ) : (
            <div className="text-3xl sm:text-5xl font-black text-slate-900">{word.word}</div>
          )}

          <div className="mt-4 flex items-center justify-center gap-3">
            {showIpaAndAudio && (
              <>
                <AudioButton text={word.word} size="md" title="Phát âm (Ctrl+X)" />
                {word.pronunciation && (
                  <span className="text-sm sm:text-base text-slate-500 font-medium">
                    {word.pronunciation}
                  </span>
                )}
              </>
            )}
          </div>
          {effectiveMode === 'en-vn' && (
            <div className="mt-2 text-[11px] text-slate-400">
              Nhấn Ctrl+X để nghe lại • Phím 1–4 để chọn đáp án
            </div>
          )}
        </section>

        {/* 2x2 Options Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {options.map((option, idx) => {
            const isSelected = selectedOptionId === option.id;
            let styleClass =
              'bg-white border-slate-200 text-slate-800 hover:border-orange-300 hover:bg-orange-50/40';
            if (answered) {
              if (option.isCorrect) {
                styleClass = 'bg-emerald-50 border-emerald-500 text-emerald-900';
              } else if (isSelected && !option.isCorrect) {
                styleClass = 'bg-rose-50 border-rose-500 text-rose-900 animate-shake';
              } else {
                styleClass = 'bg-slate-50 border-slate-200 text-slate-400';
              }
            }

            return (
              <button
                key={option.id}
                type="button"
                disabled={answered}
                onClick={() => handleSelectOption(option)}
                className={`p-4 sm:p-5 rounded-2xl border-2 text-left flex items-center gap-3.5 transition-all active:scale-[0.99] shadow-soft ${styleClass}`}
              >
                <span
                  className={`h-8 w-8 rounded-xl text-sm font-extrabold flex items-center justify-center shrink-0 ${
                    answered && option.isCorrect
                      ? 'bg-emerald-500 text-white'
                      : answered && isSelected && !option.isCorrect
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="flex-1 text-sm sm:text-base font-bold break-words">
                  {option.label}
                </span>
                {answered && option.isCorrect && (
                  <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
                )}
                {answered && isSelected && !option.isCorrect && (
                  <XCircle size={20} className="text-rose-600 shrink-0" />
                )}
              </button>
            );
          })}
        </section>

        {answered && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-soft animate-pop">
            <div className="text-xs sm:text-sm text-slate-600">
              <strong className="text-slate-900">{word.word}</strong> — {word.meaning}
              {word.example && effectiveMode !== 'context' && (
                <div className="text-xs text-slate-500 italic mt-0.5">{word.example}</div>
              )}
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold shrink-0"
            >
              {index < questions.length - 1 ? 'Câu tiếp' : 'Xem kết quả'}
              <ChevronRight size={17} />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
