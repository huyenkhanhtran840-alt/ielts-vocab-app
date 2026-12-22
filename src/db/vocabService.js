import { db, generateId } from './db';

function normalizePos(value) {
  return String(value || '')
    .trim()
    .toUpperCase();
}

export async function getAllVocabs() {
  const rows = await db.vocabs.toArray();
  return rows.filter((v) => !v.isDeleted).sort((a, b) => b.createdAt - a.createdAt);
}

export async function getVocabsByDeck(deckId) {
  const rows = await db.vocabs.where('deckId').equals(deckId).toArray();
  return rows.filter((v) => !v.isDeleted).sort((a, b) => b.createdAt - a.createdAt);
}

export async function addVocab(data) {
  const word = String(data.word || '').trim();
  const meaning = String(data.meaning || '').trim();
  if (!word || !meaning) throw new Error('Từ vựng và nghĩa tiếng Việt là bắt buộc.');
  if (!data.deckId) throw new Error('Vui lòng chọn bộ từ.');
  const now = Date.now();
  const vocab = {
    id: generateId(),
    deckId: data.deckId,
    word,
    pronunciation: String(data.pronunciation || '').trim(),
    meaning,
    partOfSpeech: normalizePos(data.partOfSpeech),
    example: String(data.example || '').trim(),
    notes: String(data.notes || '').trim(),
    isMastered: false,
    repetition: 0,
    interval: 0,
    easeFactor: 2.5,
    nextReviewDate: null,
    createdAt: now,
    updatedAt: now,
    isDeleted: false,
  };
  await db.vocabs.add(vocab);
  return vocab;
}

export async function addManyVocabs(deckId, items) {
  if (!deckId) throw new Error('Vui lòng chọn bộ từ đích.');
  const validItems = (items || []).filter(
    (item) => String(item.word || '').trim() && String(item.meaning || '').trim()
  );
  if (validItems.length === 0) {
    throw new Error('Không có từ hợp lệ nào để lưu (cần có cả Từ vựng và Nghĩa).');
  }
  const now = Date.now();
  const records = validItems.map((item, idx) => ({
    id: generateId(),
    deckId,
    word: String(item.word || '').trim(),
    pronunciation: String(item.pronunciation || '').trim(),
    meaning: String(item.meaning || '').trim(),
    partOfSpeech: normalizePos(item.partOfSpeech),
    example: String(item.example || '').trim(),
    notes: String(item.notes || '').trim(),
    isMastered: Boolean(item.isMastered),
    repetition: 0,
    interval: 0,
    easeFactor: 2.5,
    nextReviewDate: null,
    createdAt: now + idx,
    updatedAt: now + idx,
    isDeleted: false,
  }));
  await db.vocabs.bulkAdd(records);
  return records;
}

export async function updateVocab(id, updates) {
  const now = Date.now();
  const clean = { updatedAt: now };
  if (updates.deckId !== undefined) clean.deckId = updates.deckId;
  if (updates.word !== undefined) clean.word = String(updates.word).trim();
  if (updates.pronunciation !== undefined) clean.pronunciation = String(updates.pronunciation).trim();
  if (updates.meaning !== undefined) clean.meaning = String(updates.meaning).trim();
  if (updates.partOfSpeech !== undefined) clean.partOfSpeech = normalizePos(updates.partOfSpeech);
  if (updates.example !== undefined) clean.example = String(updates.example).trim();
  if (updates.notes !== undefined) clean.notes = String(updates.notes).trim();
  if (updates.isMastered !== undefined) clean.isMastered = Boolean(updates.isMastered);
  if (updates.repetition !== undefined) clean.repetition = updates.repetition;
  if (updates.interval !== undefined) clean.interval = updates.interval;
  if (updates.easeFactor !== undefined) clean.easeFactor = updates.easeFactor;
  if (updates.nextReviewDate !== undefined) clean.nextReviewDate = updates.nextReviewDate;

  await db.vocabs.update(id, clean);
  return db.vocabs.get(id);
}

export async function toggleMastered(id, nextState) {
  const now = Date.now();
  await db.vocabs.update(id, { isMastered: Boolean(nextState), updatedAt: now });
}

export async function deleteVocab(id) {
  const now = Date.now();
  await db.vocabs.update(id, { isDeleted: true, updatedAt: now });
}

export function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function filterVocabsForStudy(
  vocabs,
  { deckId = 'all', statusFilter = 'unmastered', sortOrder = 'random', limit = 'all' } = {}
) {
  let list = (vocabs || []).filter((v) => !v.isDeleted);

  if (deckId && deckId !== 'all') {
    list = list.filter((v) => v.deckId === deckId);
  }

  if (statusFilter === 'unmastered') {
    list = list.filter((v) => !v.isMastered);
  } else if (statusFilter === 'mastered') {
    list = list.filter((v) => Boolean(v.isMastered));
  }

  if (sortOrder === 'random') {
    list = shuffleArray(list);
  } else if (sortOrder === 'newest') {
    list = [...list].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } else if (sortOrder === 'oldest') {
    list = [...list].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  } else if (sortOrder === 'az') {
    list = [...list].sort((a, b) => (a.word || '').localeCompare(b.word || '', 'en'));
  }

  if (limit !== 'all') {
    const max = Number(limit);
    if (Number.isFinite(max) && max > 0) {
      list = list.slice(0, max);
    }
  }

  return list;
}
