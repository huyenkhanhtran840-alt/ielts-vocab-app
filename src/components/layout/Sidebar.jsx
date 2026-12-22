import React from 'react';
import { Home, BookOpen, RefreshCw, Wifi, WifiOff, GraduationCap } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export default function Sidebar() {
  const activeNav = useAppStore((s) => s.activeNav);
  const setActiveNav = useAppStore((s) => s.setActiveNav);
  const setSelectedDeckId = useAppStore((s) => s.setSelectedDeckId);
  const openBackupModal = useAppStore((s) => s.openBackupModal);
  const isOnline = useAppStore((s) => s.isOnline);
  const ttsAccent = useAppStore((s) => s.ttsAccent);
  const setTtsAccent = useAppStore((s) => s.setTtsAccent);

  const navItems = [
    { id: 'home', label: 'Trang chủ', icon: Home },
    { id: 'vocab', label: 'Học từ vựng', icon: BookOpen },
  ];

  const handleNav = (id) => {
    setActiveNav(id);
    if (id === 'vocab') {
      setSelectedDeckId(null);
    }
  };

  return (
    <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 shrink-0 bg-white border-r border-slate-200/80 min-h-screen sticky top-0 h-screen px-4 py-6">
      <div className="flex items-center gap-3 px-2 mb-8">
        <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-violet-600 to-purple-500 text-white flex items-center justify-center shadow-lg shadow-violet-200">
          <GraduationCap size={22} />
        </div>
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 leading-tight">IELTS Vocab</h1>
          <p className="text-xs text-slate-400 font-medium">Offline-First Study</p>
        </div>
      </div>

      <nav className="space-y-1.5 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                active
                  ? 'bg-violet-50 text-violet-700 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon size={19} className={active ? 'text-violet-600' : 'text-slate-400'} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="space-y-3 pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between px-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
            {isOnline ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <Wifi size={13} className="text-emerald-600" />
                <span className="text-emerald-700">Online</span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                <WifiOff size={13} className="text-slate-500" />
                <span className="text-slate-500">Offline</span>
              </>
            )}
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setTtsAccent('en-US')}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                ttsAccent === 'en-US' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500'
              }`}
            >
              US
            </button>
            <button
              type="button"
              onClick={() => setTtsAccent('en-GB')}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                ttsAccent === 'en-GB' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500'
              }`}
            >
              UK
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={openBackupModal}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-sm font-bold shadow-lg shadow-violet-200 active:scale-[0.98] transition-all"
        >
          <RefreshCw size={16} />
          <span>Sao lưu / Đồng bộ</span>
        </button>
      </div>
    </aside>
  );
}
