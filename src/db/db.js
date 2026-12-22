import Dexie from 'dexie';

export const db = new Dexie('IeltsVocabDB');

db.version(1).stores({
  folders: 'id, name, createdAt, updatedAt',
  decks: 'id, folderID, name, createdAt, updatedAt',
  vocabs: 'id, deckId, word, nextReviewDate, createdAt, updatedAt',
  studyLogs: 'date, updatedAt',
  gameHistory: 'id, mode, playedAt',
});

export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getTodayKey(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const SAMPLE_WORDS = [
  {
    word: 'mitigate',
    pronunciation: '/ˈmɪt.ɪ.ɡeɪt/',
    meaning: 'giảm nhẹ, làm dịu bớt',
    partOfSpeech: 'VERB',
    example: 'Strict emission laws help mitigate the effects of climate change.',
    notes: 'Đồng nghĩa: alleviate, reduce',
  },
  {
    word: 'ubiquitous',
    pronunciation: '/juːˈbɪk.wɪ.təs/',
    meaning: 'phổ biến ở khắp nơi',
    partOfSpeech: 'ADJECTIVE',
    example: 'Smartphones have become ubiquitous in modern urban life.',
    notes: 'Đồng nghĩa: omnipresent, pervasive',
  },
  {
    word: 'paradigm',
    pronunciation: '/ˈpær.ə.daɪm/',
    meaning: 'mô hình, hệ quy chiếu',
    partOfSpeech: 'NOUN',
    example: 'Online education created a new paradigm for lifelong learning.',
    notes: 'Collocation: paradigm shift',
  },
  {
    word: 'crucially',
    pronunciation: '/ˈkruː.ʃəl.i/',
    meaning: 'một cách then chốt, quan trọng',
    partOfSpeech: 'ADVERB',
    example: 'Crucially, the survey focused on students from rural areas.',
    notes: 'Thường dùng đầu câu trong Writing Task 2',
  },
  {
    word: 'take into account',
    pronunciation: '/teɪk ˈɪn.tuː əˈkaʊnt/',
    meaning: 'tính đến, xem xét',
    partOfSpeech: 'PHRASE',
    example: 'Planners must take into account the rising cost of housing.',
    notes: 'Đồng nghĩa: consider, factor in',
  },
  {
    word: 'deteriorate',
    pronunciation: '/dɪˈtɪə.ri.ə.reɪt/',
    meaning: 'xấu đi, suy giảm',
    partOfSpeech: 'VERB',
    example: 'Air quality continues to deteriorate in heavily industrialized cities.',
    notes: 'Trái nghĩa: improve, ameliorate',
  },
  {
    word: 'resilience',
    pronunciation: '/rɪˈzɪl.jəns/',
    meaning: 'khả năng phục hồi, sự kiên cường',
    partOfSpeech: 'NOUN',
    example: 'Economic resilience helps communities recover quickly from crises.',
    notes: 'Tính từ: resilient',
  },
];

let seedPromise = null;

export function seedInitialData() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const existingDecks = await db.decks.count();
      const existingVocabs = await db.vocabs.count();
      if (existingDecks > 0 || existingVocabs > 0) return;

      const now = Date.now();
      const folderId = generateId();
      const deckId = generateId();

      await db.transaction('rw', db.folders, db.decks, db.vocabs, async () => {
        const recheck = await db.decks.count();
        if (recheck > 0) return;

        await db.folders.add({
          id: folderId,
          name: 'IELTS Cơ bản',
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
        });

        await db.decks.add({
          id: deckId,
          folderID: folderId,
          name: 'IELTS Core Academic',
          description: 'Bộ từ vựng mẫu học thuật để thử nhanh giao diện và 5 trò chơi',
          icon: 'BookOpen',
          color: '#7C3AED',
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
        });

        const vocabRows = SAMPLE_WORDS.map((item, idx) => ({
          id: generateId(),
          deckId,
          word: item.word,
          pronunciation: item.pronunciation,
          meaning: item.meaning,
          partOfSpeech: item.partOfSpeech,
          example: item.example,
          notes: item.notes,
          isMastered: false,
          repetition: 0,
          interval: 0,
          easeFactor: 2.5,
          nextReviewDate: null,
          createdAt: now + idx,
          updatedAt: now + idx,
          isDeleted: false,
        }));

        await db.vocabs.bulkAdd(vocabRows);
      });
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
