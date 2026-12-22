import React from 'react';
import { Home, BookOpen, RefreshCw } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export default function BottomNav() {
  const activeNav = useAppStore((s) => s.activeNav);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const setSelectedDeckId = useAppStore((s) => s.setSelectedDeckId);
  const openBackupModal = useAppStore((s) => s.openBackupModal);
  const isOnline = useAppStore((s) => s.isOnline);

  const handleNav = (id) => {
    setActiveNav(id);
    if (id === 'vocab') {
      setSelectedDeckId(null);
    }
  };

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-lg border-t border-slate-200/80 safe-bottom shadow-[0_-4px_20px_rgba(15,23,42,0.05)]">
      <div className="grid grid-cols-3 items-center px-3 pt-2 pb-2">
        <button
          type="button"
          onClick={() => handleNav('home')}
          className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors ${
            activeNav === 'home' ? 'text-violet-600' : 'text-slate-400'
          }`}
        >
          <Home size={21} strokeWidth={activeNav === 'home' ? 2.4 : 2} />
          <span className="text-[11px] font-semibold">Trang chủ</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav('vocab')}
          className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors ${
            activeNav === 'vocab' ? 'text-violet-600' : 'text-slate-400'
          }`}
        >
          <BookOpen size={21} strokeWidth={activeNav === 'vocab' ? 2.4 : 2} />
          <span className="text-[11px] font-semibold">Học từ vựng</span>
        </button>

        <button
          type="button"
          onClick={openBackupModal}
          className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-violet-600 active:scale-95 transition-transform relative"
        >
          <div className="relative">
            <div className="h-7 w-7 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-violet-200">
              <RefreshCw size={14} />
            </div>
            <span
              title={isOnline ? 'Online' : 'Offline'}
              className={`absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                isOnline ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
          </div>
          <span className="text-[11px] font-semibold">Sao lưu</span>
        </button>
      </div>
    </nav>
  );
}
