import { db, generateId, getTodayKey } from './db';

const WEEKDAY_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function computeOverviewStats(vocabs) {
  const active = (vocabs || []).filter((v) => !v.isDeleted);
  const total = active.length;
  const mastered = active.filter((v) => Boolean(v.isMastered)).length;
  const unmastered = total - mastered;
  const progress = total > 0 ? Math.round((mastered / total) * 100) : 0;
  return { total, mastered, unmastered, progress };
}

export async function recordStudySession({ mode, deckName = 'Tất cả bộ từ', score = 0, total = 0 }) {
  const now = Date.now();
  const safeTotal = Math.max(0, Number(total) || 0);
  const safeScore = Math.max(0, Math.min(safeTotal, Number(score) || 0));
  const accuracy = safeTotal > 0 ? Math.round((safeScore / safeTotal) * 100) : 0;
  const todayKey = getTodayKey(new Date(now));

  await db.transaction('rw', db.gameHistory, db.studyLogs, async () => {
    await db.gameHistory.add({
      id: generateId(),
      mode,
      deckName,
      score: safeScore,
      total: safeTotal,
      accuracy,
      playedAt: now,
    });

    const existing = await db.studyLogs.get(todayKey);
    const addedCount = safeTotal > 0 ? safeTotal : 1;
    if (existing) {
      await db.studyLogs.update(todayKey, {
        wordsPracticed: (Number(existing.wordsPracticed) || 0) + addedCount,
        updatedAt: now,
      });
    } else {
      await db.studyLogs.add({
        date: todayKey,
        wordsPracticed: addedCount,
        updatedAt: now,
      });
    }
  });
}

export function calculateStreak(studyLogs) {
  const practicedDates = new Set(
    (studyLogs || [])
      .filter((log) => (Number(log.wordsPracticed) || 0) > 0)
      .map((log) => log.date)
  );

  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  const todayKey = getTodayKey(cursor);
  if (!practicedDates.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (practicedDates.has(getTodayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getLast7DaysActivity(studyLogs) {
  const logMap = new Map();
  (studyLogs || []).forEach((log) => {
    logMap.set(log.date, Number(log.wordsPracticed) || 0);
  });

  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const dateKey = getTodayKey(d);
    const wordsPracticed = logMap.get(dateKey) || 0;
    days.push({
      date: dateKey,
      label: WEEKDAY_VI[d.getDay()],
      isToday: offset === 0,
      studied: wordsPracticed > 0,
      wordsPracticed,
    });
  }
  return days;
}

export async function getRecentGameHistory(limit = 20) {
  const rows = await db.gameHistory.orderBy('playedAt').reverse().limit(limit).toArray();
  return rows;
}
