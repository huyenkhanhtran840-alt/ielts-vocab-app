import React, { useEffect, useState } from 'react';
import { HashRouter } from 'react-router-dom';
import { FolderKanban, Sparkles, CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { seedInitialData } from './db/db';
import { subscribeNetworkStatus } from './services/networkService';
import {
  subscribeElectronSyncExport,
  subscribeElectronSyncImport,
} from './services/platformBridge';
import { exportBackupData, importBackupData } from './utils/backupHandler';
import { useAppStore } from './store/useAppStore';

import Sidebar from './components/layout/Sidebar';
import BottomNav from './components/layout/BottomNav';
import AddVocabModal from './components/modals/AddVocabModal';
import ImportGuideModal from './components/modals/ImportGuideModal';
import BackupSyncModal from './components/modals/BackupSyncModal';

import HomePage from './pages/HomePage';
import MyDecksPage from './pages/MyDecksPage';
import DeckDetailPage from './pages/DeckDetailPage';
import StudyHubPage from './pages/StudyHubPage';

import FlashcardGame from './pages/games/FlashcardGame';
import QuizGame from './pages/games/QuizGame';
import MatchingGame from './pages/games/MatchingGame';
import TypingGame from './pages/games/TypingGame';
import DictationGame from './pages/games/DictationGame';

function ToastBanner() {
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);

  if (!toast) return null;

  const styles = {
    success: 'bg-emerald-600 text-white shadow-emerald-200',
    error: 'bg-rose-600 text-white shadow-rose-200',
    info: 'bg-slate-800 text-white shadow-slate-300',
  };
  const Icon =
    toast.type === 'error' ? AlertCircle : toast.type === 'info' ? Info : CheckCircle2;

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:max-w-sm z-[100] animate-pop safe-top">
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl text-sm font-semibold ${
          styles[toast.type] || styles.info
        }`}
      >
        <Icon size={18} className="shrink-0" />
        <span className="flex-1 leading-snug">{toast.message}</span>
        <button
          type="button"
          onClick={clearToast}
          className="p-0.5 rounded-full hover:bg-white/20 shrink-0"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}

function AppShell() {
  const activeNav = useAppStore((s) => s.activeNav);
  const vocabSubTab = useAppStore((s) => s.vocabSubTab);
  const setVocabSubTab = useAppStore((s) => s.setVocabSubTab);
  const selectedDeckId = useAppStore((s) => s.selectedDeckId);
  const activeGame = useAppStore((s) => s.activeGame);
  const exitGame = useAppStore((s) => s.exitGame);
  const setIsOnline = useAppStore((s) => s.setIsOnline);
  const showToast = useAppStore((s) => s.showToast);

  const [ready, setReady] = useState(false);
  const [pendingImportedRows, setPendingImportedRows] = useState([]);

  useEffect(() => {
    seedInitialData()
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const unsubNetwork = subscribeNetworkStatus((status) => {
      setIsOnline(status.connected);
    });

    const unsubExport = subscribeElectronSyncExport(async () => {
      return exportBackupData();
    });

    const unsubImport = subscribeElectronSyncImport(async ({ mode, data }) => {
      const result = await importBackupData(data, mode || 'merge');
      showToast(
        `Đã nhận dữ liệu đồng bộ từ Wi-Fi LAN (${result.changedCount} thay đổi).`,
        'success'
      );
      return result;
    });

    return () => {
      unsubNetwork();
      unsubExport();
      unsubImport();
    };
  }, [setIsOnline, showToast]);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="mx-auto h-10 w-10 rounded-full border-4 border-violet-200 border-t-violet-600 animate-spin" />
          <p className="text-sm font-semibold text-slate-500">Đang khởi tạo kho từ vựng...</p>
        </div>
      </div>
    );
  }

  // Full-screen game view
  if (activeGame) {
    const renderGame = () => {
      switch (activeGame.mode) {
        case 'flashcard':
          return (
            <FlashcardGame
              words={activeGame.words}
              deckName={activeGame.deckName}
              srsMode={Boolean(activeGame.srsMode)}
              onExit={exitGame}
            />
          );
        case 'quiz':
          return (
            <QuizGame
              words={activeGame.words}
              quizMode={activeGame.quizMode || 'en-vn'}
              deckName={activeGame.deckName}
              onExit={exitGame}
            />
          );
        case 'matching':
          return (
            <MatchingGame
              words={activeGame.words}
              deckName={activeGame.deckName}
              onExit={exitGame}
            />
          );
        case 'typing':
          return (
            <TypingGame
              words={activeGame.words}
              deckName={activeGame.deckName}
              onExit={exitGame}
            />
          );
        case 'dictation':
          return (
            <DictationGame
              words={activeGame.words}
              deckName={activeGame.deckName}
              onExit={exitGame}
            />
          );
        default:
          return null;
      }
    };

    return (
      <>
        {renderGame()}
        <ToastBanner />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      <Sidebar />

      <main className="flex-1 min-w-0 pb-mobile-nav">
        {activeNav === 'home' ? (
          <HomePage />
        ) : (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 safe-top">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Học từ vựng
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Quản lý bộ từ cá nhân và luyện tập với 5 chế độ tương tác
                </p>
              </div>

              {/* 2 Sub-tabs */}
              <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setVocabSubTab('decks')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                    vocabSubTab === 'decks'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FolderKanban size={16} />
                  Bộ từ của tôi
                </button>
                <button
                  type="button"
                  onClick={() => setVocabSubTab('study')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                    vocabSubTab === 'study'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles size={16} />
                  Học từ của tôi
                </button>
              </div>
            </div>

            {vocabSubTab === 'decks' ? (
              selectedDeckId ? (
                <DeckDetailPage deckId={selectedDeckId} />
              ) : (
                <MyDecksPage />
              )
            ) : (
              <StudyHubPage />
            )}
          </div>
        )}
      </main>

      <BottomNav />

      <AddVocabModal
        pendingImportedRows={pendingImportedRows}
        onClearPendingRows={() => setPendingImportedRows([])}
      />
      <ImportGuideModal onImportedRows={(rows) => setPendingImportedRows(rows)} />
      <BackupSyncModal />
      <ToastBanner />
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppShell />
    </HashRouter>
  );
}
