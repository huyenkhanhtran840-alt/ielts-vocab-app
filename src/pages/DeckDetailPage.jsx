import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Search, Plus, Pencil, Trash2, X } from 'lucide-react';
import { db } from '../db/db';
import { toggleMastered, updateVocab, deleteVocab } from '../db/vocabService';
import { useAppStore } from '../store/useAppStore';
import AudioButton from '../components/common/AudioButton';

export function getPosBadgeClass(pos) {
  const normalized = String(pos || '').trim().toUpperCase();
  if (normalized.includes('VERB')) return 'bg-sky-100 text-sky-700 border-sky-200';
  if (normalized.includes('NOUN')) return 'bg-violet-100 text-violet-700 border-violet-200';
  if (normalized.includes('ADJ')) return 'bg-amber-100 text-amber-700 border-amber-200';
  if (normalized.includes('ADV')) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  if (normalized.includes('PHRASE') || normalized.includes('IDIOM')) {
    return 'bg-pink-100 text-pink-700 border-pink-200';
  }
  return 'bg-slate-100 text-slate-600 border-slate-200';
}

export default function DeckDetailPage({ deckId }) {
  const isAllMode = deckId === 'ALL';
  const setSelectedDeckId = useAppStore((s) => s.setSelectedDeckId);
  const openAddVocabModal = useAppStore((s) => s.openAddVocabModal);
  const showToast = useAppStore((s) => s.showToast);

  const decks = useLiveQuery(async () => {
    const rows = await db.decks.toArray();
    return rows.filter((d) => !d.isDeleted);
  }, []) || [];

  const allVocabs = useLiveQuery(async () => {
    const rows = await db.vocabs.toArray();
    return rows.filter((v) => !v.isDeleted).sort((a, b) => b.createdAt - a.createdAt);
  }, []) || [];

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'mastered' | 'unmastered'
  const [editingVocab, setEditingVocab] = useState(null);

  const currentDeck = useMemo(
    () => (isAllMode ? null : decks.find((d) => d.id === deckId) || null),
    [decks, deckId, isAllMode]
  );

  const deckVocabs = useMemo(
    () => (isAllMode ? allVocabs : allVocabs.filter((v) => v.deckId === deckId)),
    [allVocabs, deckId, isAllMode]
  );

  const stats = useMemo(() => {
    const total = deckVocabs.length;
    const mastered = deckVocabs.filter((v) => Boolean(v.isMastered)).length;
    const unmastered = total - mastered;
    const progress = total > 0 ? Math.round((mastered / total) * 100) : 0;
    return { total, mastered, unmastered, progress };
  }, [deckVocabs]);

  const filteredVocabs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deckVocabs.filter((v) => {
      if (statusFilter === 'mastered' && !v.isMastered) return false;
      if (statusFilter === 'unmastered' && v.isMastered) return false;
      if (!q) return true;
      return (
        String(v.word || '').toLowerCase().includes(q) ||
        String(v.meaning || '').toLowerCase().includes(q) ||
        String(v.example || '').toLowerCase().includes(q) ||
        String(v.notes || '').toLowerCase().includes(q)
      );
    });
  }, [deckVocabs, searchQuery, statusFilter]);

  const handleToggle = async (vocab) => {
    await toggleMastered(vocab.id, !vocab.isMastered);
  };

  const handleDelete = async (vocab) => {
    if (!window.confirm(`Xóa từ "${vocab.word}"?`)) return;
    await deleteVocab(vocab.id);
    showToast(`Đã xóa "${vocab.word}".`, 'info');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingVocab) return;
    if (!editingVocab.word.trim() || !editingVocab.meaning.trim()) {
      showToast('Từ vựng và nghĩa không được để trống.', 'error');
      return;
    }
    try {
      await updateVocab(editingVocab.id, editingVocab);
      setEditingVocab(null);
      showToast('Đã cập nhật từ vựng.', 'success');
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật từ vựng.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSelectedDeckId(null)}
          className="h-10 w-10 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-700 shrink-0"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="min-w-0">
          <h3 className="text-xl font-extrabold text-slate-900 truncate">
            {isAllMode ? 'Tất cả từ vựng' : currentDeck?.name || 'Chi tiết bộ từ'}
          </h3>
          <p className="text-xs text-slate-500 truncate">
            {isAllMode
              ? 'Toàn bộ từ vựng từ tất cả các bộ từ của bạn'
              : currentDeck?.description || 'Không có mô tả'}
          </p>
        </div>
      </div>

      {/* Row 1: 4 stat cards with colored bottom borders */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl shadow-soft border border-slate-100 border-b-4 border-b-slate-500 p-4 text-center">
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">{stats.total}</div>
          <div className="text-[11px] font-bold text-slate-500 uppercase mt-0.5">TỔNG</div>
        </div>
        <div className="bg-white rounded-2xl shadow-soft border border-slate-100 border-b-4 border-b-emerald-500 p-4 text-center">
          <div className="text-2xl font-extrabold text-emerald-600 tabular-nums">
            {stats.mastered}
          </div>
          <div className="text-[11px] font-bold text-emerald-600 uppercase mt-0.5">THUỘC</div>
        </div>
        <div className="bg-white rounded-2xl shadow-soft border border-slate-100 border-b-4 border-b-orange-500 p-4 text-center">
          <div className="text-2xl font-extrabold text-orange-500 tabular-nums">
            {stats.unmastered}
          </div>
          <div className="text-[11px] font-bold text-orange-500 uppercase mt-0.5">CHƯA</div>
        </div>
        <div className="bg-white rounded-2xl shadow-soft border border-slate-100 border-b-4 border-b-sky-500 p-4 text-center">
          <div className="text-2xl font-extrabold text-sky-600 tabular-nums">{stats.progress}%</div>
          <div className="text-[11px] font-bold text-sky-600 uppercase mt-0.5">%</div>
        </div>
      </div>

      {/* Row 2: Search, filter, and single green "Thêm nhiều từ" button (NO AI button!) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search
            size={17}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm từ..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-400"
        >
          <option value="all">Tất cả</option>
          <option value="mastered">Đã thuộc</option>
          <option value="unmastered">Chưa thuộc</option>
        </select>

        <button
          type="button"
          onClick={() => openAddVocabModal(isAllMode ? null : deckId)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-lg shadow-emerald-200 shrink-0 active:scale-95 transition-all"
        >
          <Plus size={17} strokeWidth={2.8} />
          Thêm nhiều từ
        </button>
      </div>

      {/* Row 3: Vocab table (scrollable on desktop, neat stacked card on narrow mobile) */}
      <div className="bg-white rounded-2xl shadow-card border border-slate-100 overflow-hidden">
        {filteredVocabs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Không có từ vựng nào khớp bộ lọc.
          </div>
        ) : (
          <>
            {/* Desktop / Tablet Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 text-[11px] uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3.5 font-bold">TỪ VỰNG</th>
                    <th className="px-4 py-3.5 font-bold">NGHĨA</th>
                    <th className="px-4 py-3.5 font-bold">LOẠI TỪ</th>
                    <th className="px-4 py-3.5 font-bold">VÍ DỤ</th>
                    <th className="px-4 py-3.5 font-bold text-center">THUỘC</th>
                    <th className="px-4 py-3.5 font-bold text-right">THAO TÁC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVocabs.map((vocab) => (
                    <tr key={vocab.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 align-top">
                        <div className="flex items-start gap-2.5">
                          <AudioButton text={vocab.word} size="sm" className="mt-0.5" />
                          <div>
                            <div className="font-extrabold text-slate-900 text-base leading-snug">
                              {vocab.word}
                            </div>
                            {vocab.pronunciation && (
                              <div className="text-xs text-slate-500 font-medium mt-0.5">
                                {vocab.pronunciation}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top font-semibold text-slate-800 max-w-[200px]">
                        {vocab.meaning}
                      </td>

                      <td className="px-4 py-4 align-top">
                        {vocab.partOfSpeech ? (
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border uppercase whitespace-nowrap ${getPosBadgeClass(
                              vocab.partOfSpeech
                            )}`}
                          >
                            {vocab.partOfSpeech}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top max-w-[280px]">
                        {vocab.example && (
                          <div className="text-slate-700 text-xs sm:text-sm leading-relaxed">
                            {vocab.example}
                          </div>
                        )}
                        {vocab.notes && (
                          <div className="text-xs italic text-violet-600 mt-1">{vocab.notes}</div>
                        )}
                        {!vocab.example && !vocab.notes && <span className="text-slate-300">—</span>}
                      </td>

                      <td className="px-4 py-4 align-top text-center">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(vocab.isMastered)}
                          onClick={() => handleToggle(vocab)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                            vocab.isMastered ? 'bg-emerald-500' : 'bg-slate-200'
                          }`}
                        >
                          <span
                            className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition-transform ${
                              vocab.isMastered ? 'translate-x-[22px]' : 'translate-x-[3px]'
                            }`}
                          />
                        </button>
                      </td>

                      <td className="px-4 py-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingVocab({ ...vocab })}
                            title="Sửa từ"
                            className="h-8 w-8 rounded-lg bg-slate-100 hover:bg-sky-100 text-slate-600 hover:text-sky-600 inline-flex items-center justify-center"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(vocab)}
                            title="Xóa từ"
                            className="h-8 w-8 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 inline-flex items-center justify-center"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredVocabs.map((vocab) => (
                <div key={vocab.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <AudioButton text={vocab.word} size="sm" className="mt-0.5" />
                      <div className="min-w-0">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span className="font-extrabold text-slate-900 text-base">
                            {vocab.word}
                          </span>
                          {vocab.partOfSpeech && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${getPosBadgeClass(
                                vocab.partOfSpeech
                              )}`}
                            >
                              {vocab.partOfSpeech}
                            </span>
                          )}
                        </div>
                        {vocab.pronunciation && (
                          <div className="text-xs text-slate-500">{vocab.pronunciation}</div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(vocab.isMastered)}
                      onClick={() => handleToggle(vocab)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        vocab.isMastered ? 'bg-emerald-500' : 'bg-slate-200'
                      }`}
                    >
                      <span
                        className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition-transform ${
                          vocab.isMastered ? 'translate-x-[22px]' : 'translate-x-[3px]'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="text-sm font-semibold text-slate-800">{vocab.meaning}</div>
                  {vocab.example && <div className="text-xs text-slate-600">{vocab.example}</div>}
                  {vocab.notes && (
                    <div className="text-xs italic text-violet-600">{vocab.notes}</div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingVocab({ ...vocab })}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold"
                    >
                      <Pencil size={12} /> Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(vocab)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold"
                    >
                      <Trash2 size={12} /> Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Edit Single Vocab Modal */}
      {editingVocab && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-3.5 animate-pop max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Sửa từ vựng</h3>
              <button
                type="button"
                onClick={() => setEditingVocab(null)}
                className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Từ vựng *</label>
                <input
                  type="text"
                  required
                  value={editingVocab.word}
                  onChange={(e) => setEditingVocab((s) => ({ ...s, word: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Phiên âm</label>
                <input
                  type="text"
                  value={editingVocab.pronunciation || ''}
                  onChange={(e) =>
                    setEditingVocab((s) => ({ ...s, pronunciation: e.target.value }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Nghĩa *</label>
                <input
                  type="text"
                  required
                  value={editingVocab.meaning}
                  onChange={(e) => setEditingVocab((s) => ({ ...s, meaning: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">Loại từ</label>
                <input
                  type="text"
                  value={editingVocab.partOfSpeech || ''}
                  onChange={(e) =>
                    setEditingVocab((s) => ({ ...s, partOfSpeech: e.target.value }))
                  }
                  placeholder="NOUN / VERB / ADJECTIVE..."
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase">Bộ từ</label>
              <select
                value={editingVocab.deckId}
                onChange={(e) => setEditingVocab((s) => ({ ...s, deckId: e.target.value }))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase">Ví dụ</label>
              <textarea
                rows={2}
                value={editingVocab.example || ''}
                onChange={(e) => setEditingVocab((s) => ({ ...s, example: e.target.value }))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase">Ghi chú</label>
              <textarea
                rows={2}
                value={editingVocab.notes || ''}
                onChange={(e) => setEditingVocab((s) => ({ ...s, notes: e.target.value }))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingVocab(null)}
                className="flex-1 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-lg shadow-emerald-200"
              >
                Lưu cập nhật
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
