import { db } from './db';

const DAY_MS = 24 * 60 * 60 * 1000;
const TEN_MIN_MS = 10 * 60 * 1000;

/**
 * SM-2 Spaced Repetition calculation.
 * quality: 0-5 (1 = forgot, 3 = hard, 4 = remembered, 5 = easy)
 */
export function calculateSM2(vocab, quality) {
  const q = Math.max(0, Math.min(5, Number(quality) || 0));
  const now = Date.now();
  const prevRep = Number(vocab.repetition) || 0;
  const prevInterval = Number(vocab.interval) || 0;
  const prevEF = Number(vocab.easeFactor) || 2.5;

  let repetition;
  let interval;
  let nextReviewDate;

  if (q < 3) {
    repetition = 0;
    interval = 0;
    nextReviewDate = now + TEN_MIN_MS;
  } else {
    if (prevRep === 0) {
      interval = 1;
    } else if (prevRep === 1) {
      interval = 6;
    } else {
      interval = Math.max(1, Math.round(prevInterval * prevEF));
    }
    repetition = prevRep + 1;
    nextReviewDate = now + interval * DAY_MS;
  }

  const nextEF = Math.max(
    1.3,
    Number((prevEF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2))
  );

  return {
    repetition,
    interval,
    easeFactor: nextEF,
    nextReviewDate,
    isMastered: q >= 4,
    updatedAt: now,
  };
}

export async function applySrsReview(vocabId, quality) {
  const current = await db.vocabs.get(vocabId);
  if (!current || current.isDeleted) return null;
  const updates = calculateSM2(current, quality);
  await db.vocabs.update(vocabId, updates);
  return { ...current, ...updates };
}

export function getDueVocabs(vocabs) {
  const now = Date.now();
  return (vocabs || []).filter((v) => {
    if (v.isDeleted) return false;
    return !v.nextReviewDate || v.nextReviewDate <= now;
  });
}

export function formatIntervalLabel(intervalDays) {
  if (!intervalDays || intervalDays <= 0) return 'Ôn lại sau 10 phút';
  if (intervalDays === 1) return 'Ôn lại sau 1 ngày';
  return `Ôn lại sau ${intervalDays} ngày`;
}
