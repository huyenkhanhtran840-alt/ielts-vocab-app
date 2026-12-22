import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Check } from 'lucide-react';
import { shuffleArray } from '../../db/vocabService';
import { recordStudySession } from '../../db/statsService';
import GameHeader, { GameSummaryScreen } from '../../components/common/GameHeader';
import { speakWord } from '../../utils/ttsHandler';

const MAX_HEARTS = 5;
const PAIRS_PER_ROUND = 8;

function chunkRounds(words) {
  const rounds = [];
  for (let i = 0; i < words.length; i += PAIRS_PER_ROUND) {
    rounds.push(words.slice(i, i + PAIRS_PER_ROUND));
  }
  return rounds;
}

export default function MatchingGame({ words = [], deckName, onExit }) {
  const [sessionSeed, setSessionSeed] = useState(0);
  const rounds = useMemo(
    () => chunkRounds(shuffleArray(words)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionSeed]
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [selectedLeft, setSelectedLeft] = useState(null);
  const [selectedRight, setSelectedRight] = useState(null);
  const [matchedIds, setMatchedIds] = useState([]);
  const [wrongPair, setWrongPair] = useState(null); // { left, right }
  const [totalMatched, setTotalMatched] = useState(0);
  const [finished, setFinished] = useState(false);

  const currentRound = rounds[roundIdx] || [];
  const leftItems = useMemo(() => shuffleArray(currentRound), [currentRound]);
  const rightItems = useMemo(() => shuffleArray(currentRound), [currentRound]);

  const roundDuration = Math.max(45, currentRound.length * 10);
  const [timeLeft, setTimeLeft] = useState(roundDuration);
  const startTimeRef = useRef(Date.now());
  const recordedRef = useRef(false);

  useEffect(() => {
    setTimeLeft(Math.max(45, currentRound.length * 10));
  }, [roundIdx, currentRound.length]);

  useEffect(() => {
    if (finished || !currentRound.length) return undefined;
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
  }, [finished, currentRound.length, roundIdx]);

  const finishSession = async (finalScore) => {
    setFinished(true);
    if (recordedRef.current) return;
    recordedRef.current = true;
    await recordStudySession({
      mode: 'matching',
      deckName: deckName || 'Bộ từ',
      score: finalScore,
      total: words.length,
    });
  };

  useEffect(() => {
    if (timeLeft === 0 && !finished && currentRound.length > 0) {
      finishSession(totalMatched);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  const checkPair = (leftId, rightId) => {
    if (leftId === rightId) {
      const nextMatched = [...matchedIds, leftId];
      const nextTotal = totalMatched + 1;
      setMatchedIds(nextMatched);
      setTotalMatched(nextTotal);
      setSelectedLeft(null);
      setSelectedRight(null);

      if (nextMatched.length === currentRound.length) {
        setTimeout(() => {
          if (roundIdx < rounds.length - 1) {
            setRoundIdx((r) => r + 1);
            setMatchedIds([]);
            setSelectedLeft(null);
            setSelectedRight(null);
          } else {
            finishSession(nextTotal);
          }
        }, 420);
      }
    } else {
      setWrongPair({ left: leftId, right: rightId });
      const nextHearts = Math.max(0, hearts - 1);
      setHearts(nextHearts);
      setTimeout(() => {
        setWrongPair(null);
        setSelectedLeft(null);
        setSelectedRight(null);
        if (nextHearts === 0) {
          finishSession(totalMatched);
        }
      }, 450);
    }
  };

  const handleSelectLeft = (item) => {
    if (wrongPair || matchedIds.includes(item.id)) return;
    speakWord(item.word);
    setSelectedLeft(item.id);
    if (selectedRight) {
      checkPair(item.id, selectedRight);
    }
  };

  const handleSelectRight = (item) => {
    if (wrongPair || matchedIds.includes(item.id)) return;
    setSelectedRight(item.id);
    if (selectedLeft) {
      checkPair(selectedLeft, item.id);
    }
  };

  const handleReplay = () => {
    recordedRef.current = false;
    startTimeRef.current = Date.now();
    setRoundIdx(0);
    setHearts(MAX_HEARTS);
    setSelectedLeft(null);
    setSelectedRight(null);
    setMatchedIds([]);
    setWrongPair(null);
    setTotalMatched(0);
    setFinished(false);
    setSessionSeed((s) => s + 1);
  };

  if (finished) {
    const elapsed = Math.round((Date.now() - startTimeRef.current) / 1000);
    return (
      <GameSummaryScreen
        title="Nối từ với nghĩa"
        subtitle={
          hearts === 0
            ? 'Bạn đã hết tim! Thử lại để ghép trọn bộ.'
            : `${deckName} • Hoàn thành ${totalMatched}/${words.length} cặp`
        }
        score={totalMatched}
        total={words.length}
        elapsedSeconds={elapsed}
        onReplay={handleReplay}
        onExit={onExit}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <GameHeader
        title={`VÒNG ${roundIdx + 1}/${Math.max(1, rounds.length)}`}
        current={matchedIds.length}
        total={currentRound.length}
        progressLabel={`Đã ghép ${matchedIds.length} / ${currentRound.length}`}
        timeLeft={timeLeft}
        onReplay={handleReplay}
        onExit={onExit}
        extra={
          <div className="inline-flex items-center gap-0.5 px-2 py-1 rounded-xl bg-rose-50 border border-rose-100">
            {Array.from({ length: MAX_HEARTS }).map((_, idx) => (
              <Heart
                key={idx}
                size={14}
                className={
                  idx < hearts ? 'text-rose-500 fill-rose-500' : 'text-rose-200 fill-rose-100'
                }
              />
            ))}
          </div>
        }
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          {/* Left column: English words */}
          <div className="space-y-2.5 sm:space-y-3">
            <div className="text-center text-xs font-extrabold uppercase tracking-wider text-sky-600 mb-1">
              Tiếng Anh
            </div>
            {leftItems.map((item) => {
              const isMatched = matchedIds.includes(item.id);
              const isSelected = selectedLeft === item.id;
              const isWrong = wrongPair?.left === item.id;

              let cardClass =
                'bg-white border-slate-200 text-slate-900 hover:border-sky-300 shadow-soft';
              if (isMatched) {
                cardClass =
                  'bg-emerald-50 border-emerald-300 text-emerald-600 opacity-50 pointer-events-none';
              } else if (isWrong) {
                cardClass = 'bg-rose-50 border-rose-500 text-rose-700 animate-shake';
              } else if (isSelected) {
                cardClass = 'bg-sky-50 border-sky-500 text-sky-900 ring-2 ring-sky-200';
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleSelectLeft(item)}
                  className={`w-full min-h-[60px] px-3 sm:px-4 py-3 rounded-2xl border-2 text-sm sm:text-base font-extrabold flex items-center justify-between gap-2 transition-all active:scale-[0.98] ${cardClass}`}
                >
                  <span className="text-left break-words">{item.word}</span>
                  {isMatched && <Check size={16} className="shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Right column: Vietnamese meanings */}
          <div className="space-y-2.5 sm:space-y-3">
            <div className="text-center text-xs font-extrabold uppercase tracking-wider text-emerald-600 mb-1">
              Tiếng Việt
            </div>
            {rightItems.map((item) => {
              const isMatched = matchedIds.includes(item.id);
              const isSelected = selectedRight === item.id;
              const isWrong = wrongPair?.right === item.id;

              let cardClass =
                'bg-white border-slate-200 text-slate-800 hover:border-emerald-300 shadow-soft';
              if (isMatched) {
                cardClass =
                  'bg-emerald-50 border-emerald-300 text-emerald-600 opacity-50 pointer-events-none';
              } else if (isWrong) {
                cardClass = 'bg-rose-50 border-rose-500 text-rose-700 animate-shake';
              } else if (isSelected) {
                cardClass =
                  'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-200';
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleSelectRight(item)}
                  className={`w-full min-h-[60px] px-3 sm:px-4 py-3 rounded-2xl border-2 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition-all active:scale-[0.98] ${cardClass}`}
                >
                  <span className="text-left break-words">{item.meaning}</span>
                  {isMatched && <Check size={16} className="shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
