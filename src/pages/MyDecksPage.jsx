import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus,
  FolderPlus,
  Library,
  Eye,
  Play,
  Pencil,
  Trash2,
  Folder,
  X,
  BookOpen,
  GraduationCap,
  Globe,
  Briefcase,
  Leaf,
  Cpu,
  Heart,
  Star,
  Lightbulb,
  Layers,
} from 'lucide-react';
import { db } from '../db/db';
import {
  createDeck,
  updateDeck,
  deleteDeck,
  createFolder,
  updateFolder,
  deleteFolder,
} from '../db/deckService';
import { useAppStore } from '../store/useAppStore';

const ICON_MAP = {
  BookOpen,
  GraduationCap,
  Globe,
  Briefcase,
  Leaf,
  Cpu,
  Heart,
  Star,
  Lightbulb,
  Layers,
};

const ICON_OPTIONS = Object.keys(ICON_MAP);
const COLOR_OPTIONS = ['#7C3AED', '#10B981', '#F97316', '#0EA5E9', '#EC4899', '#6366F1', '#14B8A6', '#EAB308'];

export default function MyDecksPage() {
  const goToDeckDetail = useAppStore((s) => s.goToDeckDetail);
  const goToAllWords = useAppStore((s) => s.goToAllWords);
  const goToStudyHub = useAppStore((s) => s.goToStudyHub);
  const showToast = useAppStore((s) => s.showToast);

  const folders = useLiveQuery(async () => {
    const rows = await db.folders.toArray();
    return rows.filter((f) => !f.isDeleted).sort((a, b) => a.createdAt - b.createdAt);
  }, []) || [];

  const decks = useLiveQuery(async () => {
    const rows = await db.decks.toArray();
    return rows.filter((d) => !d.isDeleted).sort((a, b) => b.createdAt - a.createdAt);
  }, []) || [];

  const vocabs = useLiveQuery(async () => {
    const rows = await db.vocabs.toArray();
    return rows.filter((v) => !v.isDeleted);
  }, []) || [];

  const [selectedFolder, setSelectedFolder] = useState('ALL'); // 'ALL' | 'NONE' | folderId

  // Deck Modal state
  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState(null);
  const [deckForm, setDeckForm] = useState({
    name: '',
    description: '',
    folderID: '',
    icon: 'BookOpen',
    color: '#7C3AED',
  });

  // Folder Modal state
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const [folderName, setFolderName] = useState('');

  const vocabStatsByDeck = useMemo(() => {
    const map = new Map();
    for (const v of vocabs) {
      const entry = map.get(v.deckId) || { total: 0, mastered: 0 };
      entry.total += 1;
      if (v.isMastered) entry.mastered += 1;
      map.set(v.deckId, entry);
    }
    return map;
  }, [vocabs]);

  const filteredDecks = useMemo(() => {
    if (selectedFolder === 'ALL') return decks;
    if (selectedFolder === 'NONE') return decks.filter((d) => !d.folderID);
    return decks.filter((d) => d.folderID === selectedFolder);
  }, [decks, selectedFolder]);

  const folderNameMap = useMemo(() => {
    const map = new Map();
    folders.forEach((f) => map.set(f.id, f.name));
    return map;
  }, [folders]);

  const openCreateDeck = () => {
    setEditingDeck(null);
    setDeckForm({
      name: '',
      description: '',
      folderID: selectedFolder !== 'ALL' && selectedFolder !== 'NONE' ? selectedFolder : '',
      icon: 'BookOpen',
      color: COLOR_OPTIONS[0],
    });
    setDeckModalOpen(true);
  };

  const openEditDeck = (deck) => {
    setEditingDeck(deck);
    setDeckForm({
      name: deck.name || '',
      description: deck.description || '',
      folderID: deck.folderID || '',
      icon: deck.icon || 'BookOpen',
      color: deck.color || '#7C3AED',
    });
    setDeckModalOpen(true);
  };

  const handleSaveDeck = async (e) => {
    e.preventDefault();
    try {
      if (editingDeck) {
        await updateDeck(editingDeck.id, {
          ...deckForm,
          folderID: deckForm.folderID || null,
        });
        showToast('Đã cập nhật bộ từ.', 'success');
      } else {
        await createDeck({
          ...deckForm,
          folderID: deckForm.folderID || null,
        });
        showToast('Đã tạo bộ từ mới.', 'success');
      }
      setDeckModalOpen(false);
    } catch (err) {
      showToast(err.message || 'Không thể lưu bộ từ.', 'error');
    }
  };

  const handleDeleteDeck = async (deck) => {
    const count = vocabStatsByDeck.get(deck.id)?.total || 0;
    const confirmed = window.confirm(
      `Xóa bộ từ "${deck.name}"${count ? ` cùng ${count} từ vựng bên trong` : ''}?`
    );
    if (!confirmed) return;
    await deleteDeck(deck.id);
    showToast(`Đã xóa bộ từ "${deck.name}".`, 'info');
  };

  const openCreateFolder = () => {
    setEditingFolder(null);
    setFolderName('');
    setFolderModalOpen(true);
  };

  const openEditFolder = (folder) => {
    setEditingFolder(folder);
    setFolderName(folder.name);
    setFolderModalOpen(true);
  };

  const handleSaveFolder = async (e) => {
    e.preventDefault();
    try {
      if (editingFolder) {
        await updateFolder(editingFolder.id, folderName);
        showToast('Đã đổi tên folder.', 'success');
      } else {
        await createFolder(folderName);
        showToast('Đã tạo folder mới.', 'success');
      }
      setFolderModalOpen(false);
    } catch (err) {
      showToast(err.message || 'Không thể lưu folder.', 'error');
    }
  };

  const handleDeleteFolder = async (folder) => {
    if (!window.confirm(`Xóa folder "${folder.name}"? Các bộ từ bên trong sẽ được giữ nguyên.`)) {
      return;
    }
    await deleteFolder(folder.id);
    if (selectedFolder === folder.id) setSelectedFolder('ALL');
    showToast(`Đã xóa folder "${folder.name}".`, 'info');
  };

  return (
    <div className="space-y-6">
      {/* Top action row */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={openCreateDeck}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-extrabold shadow-lg shadow-emerald-200 active:scale-95 transition-all"
        >
          <Plus size={17} strokeWidth={2.8} />
          TẠO BỘ TỪ
        </button>

        <button
          type="button"
          onClick={openCreateFolder}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-extrabold shadow-lg shadow-sky-200 active:scale-95 transition-all"
        >
          <FolderPlus size={17} />
          TẠO FOLDER
        </button>

        <button
          type="button"
          onClick={goToAllWords}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-extrabold shadow-lg shadow-amber-200 active:scale-95 transition-all"
        >
          <Library size={17} />
          TẤT CẢ TỪ ({vocabs.length})
        </button>
      </div>

      {/* Folder filter pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedFolder('ALL')}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all border ${
            selectedFolder === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          Tất cả bộ từ ({decks.length})
        </button>

        {folders.map((folder) => {
          const active = selectedFolder === folder.id;
          const count = decks.filter((d) => d.folderID === folder.id).length;
          return (
            <div
              key={folder.id}
              className={`inline-flex items-center rounded-xl border transition-all whitespace-nowrap ${
                active
                  ? 'bg-sky-50 border-sky-400 text-sky-800'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedFolder(folder.id)}
                className="inline-flex items-center gap-1.5 pl-3 pr-2 py-2 text-xs sm:text-sm font-bold"
              >
                <Folder size={14} className={active ? 'text-sky-600' : 'text-slate-400'} />
                {folder.name} ({count})
              </button>
              <button
                type="button"
                onClick={() => openEditFolder(folder)}
                title="Đổi tên folder"
                className="p-1.5 text-slate-400 hover:text-sky-600"
              >
                <Pencil size={12} />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteFolder(folder)}
                title="Xóa folder"
                className="p-1.5 pr-2.5 text-slate-400 hover:text-rose-500"
              >
                <Trash2 size={12} />
              </button>
            </div>
          );
        })}

        {decks.some((d) => !d.folderID) && folders.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedFolder('NONE')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all border ${
              selectedFolder === 'NONE'
                ? 'bg-slate-700 text-white border-slate-700'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Chưa phân loại ({decks.filter((d) => !d.folderID).length})
          </button>
        )}
      </div>

      {/* Deck cards grid */}
      {filteredDecks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
            <BookOpen size={26} />
          </div>
          <h4 className="text-base font-bold text-slate-700">Chưa có bộ từ nào</h4>
          <p className="text-sm text-slate-500 mt-1">
            Nhấn &quot;+ TẠO BỘ TỪ&quot; để tạo bộ từ đầu tiên của bạn.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDecks.map((deck) => {
            const Icon = ICON_MAP[deck.icon] || BookOpen;
            const stats = vocabStatsByDeck.get(deck.id) || { total: 0, mastered: 0 };
            const pct = stats.total > 0 ? Math.round((stats.mastered / stats.total) * 100) : 0;
            const folderLabel = deck.folderID ? folderNameMap.get(deck.folderID) : null;

            return (
              <article
                key={deck.id}
                className="bg-white rounded-2xl shadow-card border border-slate-100 p-5 flex flex-col justify-between hover:shadow-lg transition-shadow"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="h-12 w-12 rounded-2xl text-white flex items-center justify-center shadow-sm shrink-0"
                      style={{ backgroundColor: deck.color || '#7C3AED' }}
                    >
                      <Icon size={23} />
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold shrink-0">
                      {stats.total} từ
                    </span>
                  </div>

                  <div className="mt-4">
                    <h4 className="text-base font-extrabold text-slate-900 line-clamp-1">
                      {deck.name}
                    </h4>
                    {folderLabel && (
                      <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-md">
                        <Folder size={11} />
                        {folderLabel}
                      </span>
                    )}
                    <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 min-h-[2rem]">
                      {deck.description || 'Không có mô tả'}
                    </p>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-600">
                        {stats.mastered}/{stats.total} đã thuộc
                      </span>
                      <span className="font-bold text-slate-500">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Action row */}
                <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => goToDeckDetail(deck.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                  >
                    <Eye size={14} />
                    Xem
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStudyHub(deck.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-colors"
                  >
                    <Play size={14} className="fill-current" />
                    Học
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditDeck(deck)}
                    title="Sửa bộ từ"
                    className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-sky-100 text-slate-600 hover:text-sky-600 inline-flex items-center justify-center transition-colors shrink-0"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDeck(deck)}
                    title="Xóa bộ từ"
                    className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 inline-flex items-center justify-center transition-colors shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create/Edit Deck Modal */}
      {deckModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
          <form
            onSubmit={handleSaveDeck}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4 animate-pop"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingDeck ? 'Sửa bộ từ' : 'Tạo bộ từ mới'}
              </h3>
              <button
                type="button"
                onClick={() => setDeckModalOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase">Tên bộ từ *</label>
              <input
                type="text"
                required
                value={deckForm.name}
                onChange={(e) => setDeckForm((s) => ({ ...s, name: e.target.value }))}
                placeholder="VD: IELTS Environment"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase">Mô tả</label>
              <textarea
                rows={2}
                value={deckForm.description}
                onChange={(e) => setDeckForm((s) => ({ ...s, description: e.target.value }))}
                placeholder="Không có mô tả"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase">Folder</label>
              <select
                value={deckForm.folderID}
                onChange={(e) => setDeckForm((s) => ({ ...s, folderID: e.target.value }))}
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                <option value="">Không thuộc folder nào</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase">Biểu tượng</label>
              <div className="mt-1.5 grid grid-cols-5 gap-2">
                {ICON_OPTIONS.map((name) => {
                  const IconComp = ICON_MAP[name];
                  const selected = deckForm.icon === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setDeckForm((s) => ({ ...s, icon: name }))}
                      className={`h-10 rounded-xl border flex items-center justify-center transition-all ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <IconComp size={18} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase">Màu sắc</label>
              <div className="mt-1.5 flex items-center flex-wrap gap-2">
                {COLOR_OPTIONS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setDeckForm((s) => ({ ...s, color }))}
                    className={`h-8 w-8 rounded-full transition-transform ${
                      deckForm.color === color
                        ? 'ring-2 ring-offset-2 ring-slate-800 scale-110'
                        : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeckModalOpen(false)}
                className="flex-1 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-lg shadow-emerald-200"
              >
                {editingDeck ? 'Lưu thay đổi' : 'Tạo bộ từ'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create/Edit Folder Modal */}
      {folderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
          <form
            onSubmit={handleSaveFolder}
            className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4 animate-pop"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingFolder ? 'Đổi tên folder' : 'Tạo folder mới'}
              </h3>
              <button
                type="button"
                onClick={() => setFolderModalOpen(false)}
                className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 uppercase">Tên folder *</label>
              <input
                type="text"
                required
                autoFocus
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="VD: IELTS Writing Task 2"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setFolderModalOpen(false)}
                className="flex-1 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-bold shadow-lg shadow-sky-200"
              >
                {editingFolder ? 'Lưu' : 'Tạo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
