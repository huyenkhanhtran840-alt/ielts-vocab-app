import { create } from 'zustand';
import { getTtsPreferences, setTtsPreferences } from '../utils/ttsHandler';

let toastTimer = null;

export const useAppStore = create((set) => ({
  activeNav: 'home', // 'home' | 'vocab'
  vocabSubTab: 'decks', // 'decks' | 'study'
  selectedDeckId: null, // null | 'ALL' | deckId

  studyConfig: {
    deckId: 'all',
    statusFilter: 'unmastered',
    sortOrder: 'random',
    limit: 'all',
  },

  activeGame: null,
  // activeGame shape:
  // { mode, quizMode?, srsMode?, deckName, words }

  isAddVocabOpen: false,
  addVocabDeckId: null,
  isImportGuideOpen: false,
  isQuizModeOpen: false,
  isBackupModalOpen: false,

  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  ttsAccent: getTtsPreferences().accent,
  toast: null,
  lanSync: {
    running: false,
    url: '',
    ip: '',
    port: 45678,
    pin: '',
  },

  setActiveNav: (activeNav) => set({ activeNav }),
  setVocabSubTab: (vocabSubTab) => set({ vocabSubTab, selectedDeckId: null }),
  setSelectedDeckId: (selectedDeckId) => set({ selectedDeckId }),

  goToDecks: () => set({ activeNav: 'vocab', vocabSubTab: 'decks', selectedDeckId: null }),
  goToAllWords: () => set({ activeNav: 'vocab', vocabSubTab: 'decks', selectedDeckId: 'ALL' }),
  goToDeckDetail: (deckId) => set({ activeNav: 'vocab', vocabSubTab: 'decks', selectedDeckId: deckId }),
  goToStudyHub: (deckId) =>
    set((state) => ({
      activeNav: 'vocab',
      vocabSubTab: 'study',
      selectedDeckId: null,
      studyConfig: deckId ? { ...state.studyConfig, deckId } : state.studyConfig,
    })),

  updateStudyConfig: (patch) =>
    set((state) => ({
      studyConfig: { ...state.studyConfig, ...patch },
    })),

  startGame: (gameConfig) => set({ activeGame: gameConfig }),
  exitGame: () => set({ activeGame: null }),

  openAddVocabModal: (deckId = null) =>
    set({ isAddVocabOpen: true, addVocabDeckId: deckId || null }),
  closeAddVocabModal: () => set({ isAddVocabOpen: false, addVocabDeckId: null }),

  openImportGuideModal: () => set({ isImportGuideOpen: true }),
  closeImportGuideModal: () => set({ isImportGuideOpen: false }),

  openQuizModeModal: () => set({ isQuizModeOpen: true }),
  closeQuizModeModal: () => set({ isQuizModeOpen: false }),

  openBackupModal: () => set({ isBackupModalOpen: true }),
  closeBackupModal: () => set({ isBackupModalOpen: false }),

  setIsOnline: (isOnline) => set({ isOnline: Boolean(isOnline) }),
  setTtsAccent: (accent) => {
    setTtsPreferences({ accent });
    set({ ttsAccent: accent });
  },
  setLanSync: (lanSync) => set({ lanSync }),

  showToast: (message, type = 'success') => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: { id: Date.now(), message, type } });
    toastTimer = setTimeout(() => {
      set({ toast: null });
    }, 3200);
  },
  clearToast: () => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: null });
  },
}));
