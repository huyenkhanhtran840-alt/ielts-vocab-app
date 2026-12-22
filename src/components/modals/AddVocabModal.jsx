import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  X,
  Plus,
  Trash2,
  Upload,
  HelpCircle,
  Zap,
  ChevronDown,
  Paperclip,
  Download,
} from 'lucide-react';
import { db } from '../../db/db';
import { createDeck } from '../../db/deckService';
import { addManyVocabs } from '../../db/vocabService';
import { useAppStore } from '../../store/useAppStore';
import { parseImportFile, parseQuickPasteText } from '../../utils/excelHandler';

function createEmptyRow() {
  return {
    tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    word: '',
    pronunciation: '',
    meaning: '',
    partOfSpeech: '',
    example: '',
    notes: '',
  };
}

export default function AddVocabModal({ pendingImportedRows = [], onClearPendingRows }) {
  const isOpen = useAppStore((s) => s.isAddVocabOpen);
  const presetDeckId = useAppStore((s) => s.addVocabDeckId);
  const closeModal = useAppStore((s) => s.closeAddVocabModal);
  const openImportGuideModal = useAppStore((s) => s.openImportGuideModal);
  const showToast = useAppStore((s) => s.showToast);

  const decks =
    useLiveQuery(async () => {
      const all = await db.decks.toArray();
      return all.filter((d) => !d.isDeleted).sort((a, b) => b.createdAt - a.createdAt);
    }, []) || [];

  const [targetDeckId, setTargetDeckId] = useState('');
  const [rows, setRows] = useState([createEmptyRow()]);
  const [showImportMenu, setShowImportMenu] = useState(false);
  const [showQuickPaste, setShowQuickPaste] = useState(false);
  const [quickText, setQuickText] = useState('');
  const [showCreateDeckModal, setShowCreateDeckModal] = useState(false);
  const [newDeckName, setNewDeckName] = useState('');
  const [creatingDeck, setCreatingDeck] = useState(false);
  const [saving, setSaving] = useState(false);

  const csvInputRef = useRef(null);
  const xlsxInputRef = useRef(null);
  const importMenuRef = useRef(null);
  const newDeckInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    if (presetDeckId && presetDeckId !== 'ALL') {
      setTargetDeckId(presetDeckId);
    } else if (decks.length > 0) {
      setTargetDeckId((prev) =>
        prev && decks.some((d) => d.id === prev) ? prev : decks[0].id
      );
    }
  }, [isOpen, presetDeckId, decks]);

  useEffect(() => {
    if (!isOpen || !pendingImportedRows?.length) return;
    const mapped = pendingImportedRows.map((item) => ({
      ...createEmptyRow(),
      ...item,
    }));
    setRows((prev) => {
      const hasData = prev.some((r) => r.word.trim() || r.meaning.trim());
      return hasData ? [...prev, ...mapped] : mapped;
    });
    if (onClearPendingRows) onClearPendingRows();
  }, [isOpen, pendingImportedRows, onClearPendingRows]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (importMenuRef.current && !importMenuRef.current.contains(e.target)) {
        setShowImportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (showCreateDeckModal) {
      setTimeout(() => newDeckInputRef.current?.focus(), 40);
    }
  }, [showCreateDeckModal]);

  if (!isOpen) return null;

  const validRowsCount = rows.filter(
    (r) => r.word.trim() !== '' && r.meaning.trim() !== ''
  ).length;

  const updateRowField = (tempId, field, value) => {
    setRows((prev) =>
      prev.map((row) => (row.tempId === tempId ? { ...row, [field]: value } : row))
    );
  };

  const removeRow = (tempId) => {
    setRows((prev) => {
      if (prev.length === 1) return [createEmptyRow()];
      return prev.filter((r) => r.tempId !== tempId);
    });
  };

  const appendParsedRows = (parsedItems) => {
    const mapped = parsedItems.map((item) => ({
      ...createEmptyRow(),
      ...item,
    }));
    setRows((prev) => {
      const hasData = prev.some((r) => r.word.trim() || r.meaning.trim());
      return hasData ? [...prev, ...mapped] : mapped;
    });
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setShowImportMenu(false);
    if (!file) return;
    try {
      const { rows: parsed, hasHeader } = await parseImportFile(file);
      appendParsedRows(parsed);
      showToast(
        `Đã nhập ${parsed.length} dòng từ ${file.name} (${
          hasHeader ? 'có' : 'không có'
        } dòng tiêu đề).`,
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Lỗi đọc file.', 'error');
    }
  };

  const handleApplyQuickPaste = () => {
    const parsed = parseQuickPasteText(quickText);
    if (!parsed.length) {
      showToast('Không tách được dòng hợp lệ. Dùng dấu | ngăn cách các cột.', 'error');
      return;
    }
    appendParsedRows(parsed);
    setQuickText('');
    setShowQuickPaste(false);
    showToast(`Đã điền nhanh ${parsed.length} dòng vào bảng.`, 'success');
  };

  const handleCreateDeckSubmit = async (e) => {
    e.preventDefault();
    const trimmed = newDeckName.trim();
    if (!trimmed) {
      showToast('Vui lòng nhập tên bộ từ mới.', 'error');
      return;
    }
    setCreatingDeck(true);
    try {
      const created = await createDeck({
        name: trimmed,
        color: '#7C3AED',
        icon: 'BookOpen',
      });
      setTargetDeckId(created.id);
      setNewDeckName('');
      setShowCreateDeckModal(false);
      showToast(`Đã tạo bộ từ "${created.name}".`, 'success');
    } catch (err) {
      showToast(err.message || 'Không thể tạo bộ từ.', 'error');
    } finally {
      setCreatingDeck(false);
    }
  };

  const handleResetAndClose = () => {
    setRows([createEmptyRow()]);
    setShowQuickPaste(false);
    setQuickText('');
    setShowCreateDeckModal(false);
    setNewDeckName('');
    setShowImportMenu(false);
    closeModal();
  };

  const handleSave = async () => {
    if (!targetDeckId) {
      showToast('Vui lòng chọn hoặc tạo mới một bộ từ trước khi lưu.', 'error');
      return;
    }
    if (validRowsCount === 0) {
      showToast('Cần ít nhất 1 dòng có đầy đủ Từ vựng và Nghĩa.', 'error');
      return;
    }
    setSaving(true);
    try {
      const saved = await addManyVocabs(targetDeckId, rows);
      showToast(`Đã lưu thành công ${saved.length} từ vựng!`, 'success');
      handleResetAndClose();
    } catch (err) {
      showToast(err.message || 'Không thể lưu từ vựng.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="relative w-full max-w-[97vw] xl:max-w-[1400px] bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col min-h-[70vh] max-h-[92vh] overflow-hidden animate-pop">
        {/* Close button top-right */}
        <button
          type="button"
          onClick={handleResetAndClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 z-10 h-9 w-9 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition-colors"
        >
          <X size={20} strokeWidth={2} />
        </button>

        {/* Top controls */}
        <div className="px-5 sm:px-7 pt-5 sm:pt-6 pb-4 space-y-3.5 pr-14">
          {/* Row 1: Deck selector + Tạo mới pill */}
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-[15px] font-bold text-slate-800 shrink-0">
              Thêm vào bộ từ:
            </label>
            <div className="relative min-w-[210px] max-w-full sm:max-w-xs flex-1 sm:flex-none">
              <select
                value={targetDeckId}
                onChange={(e) => setTargetDeckId(e.target.value)}
                className="w-full appearance-none pl-4 pr-9 py-2 rounded-full bg-white border border-slate-200 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 transition-all cursor-pointer"
              >
                {decks.length === 0 && <option value="">Chưa có bộ từ</option>}
                {decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deck.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setNewDeckName('');
                setShowCreateDeckModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-sm font-bold transition-colors shrink-0"
            >
              <Plus size={15} strokeWidth={2.5} />
              Tạo mới
            </button>
          </div>

          {/* Row 2: 3 Pill action buttons matching reference screenshot */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative" ref={importMenuRef}>
              <button
                type="button"
                onClick={() => setShowImportMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#0284C7] via-[#0E9A8A] to-[#1DA83E] hover:brightness-105 text-white text-sm font-bold shadow-sm transition-all active:scale-[0.98]"
              >
                <Upload size={15} strokeWidth={2.4} />
                <span>Nhập file</span>
                <ChevronDown size={14} strokeWidth={2.6} />
              </button>

              {showImportMenu && (
                <div className="absolute left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 py-1.5 z-30 animate-pop">
                  <button
                    type="button"
                    onClick={() => {
                      setShowImportMenu(false);
                      csvInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
                  >
                    <Paperclip size={16} className="text-slate-600" />
                    Nhập file CSV (.csv)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowImportMenu(false);
                      xlsxInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
                  >
                    <Download size={16} className="text-slate-600" />
                    Nhập file Excel (.xlsx)
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={openImportGuideModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-bold transition-colors"
            >
              <HelpCircle size={15} strokeWidth={2.2} />
              <span>Hướng dẫn</span>
            </button>

            <button
              type="button"
              onClick={() => setShowQuickPaste((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-white text-sm font-bold shadow-sm transition-all active:scale-[0.98] ${
                showQuickPaste
                  ? 'bg-[#15803D] ring-2 ring-emerald-200'
                  : 'bg-[#1FA83D] hover:bg-[#1A9434]'
              }`}
            >
              <Zap size={15} strokeWidth={2.4} />
              <span>Thêm nhanh</span>
            </button>

            <input
              ref={csvInputRef}
              type="file"
              accept=".csv"
              onChange={handleImportFile}
              className="hidden"
            />
            <input
              ref={xlsxInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          {showQuickPaste && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-emerald-200 space-y-2.5 animate-pop">
              <div className="text-xs font-semibold text-slate-700">
                Dán nhiều dòng theo mẫu:{' '}
                <code className="px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-800">
                  word | pronunciation | meaning | partOfSpeech | example | notes
                </code>
              </div>
              <textarea
                rows={4}
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder={'hello | /həˈləʊ/ | Xin chào | noun | Hello world | Đồng/trái nghĩa...\nsustain | /səˈsteɪn/ | duy trì | verb | Sustain economic growth | Trang trọng'}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuickPaste(false)}
                  className="px-4 py-1.5 rounded-full text-sky-600 hover:bg-sky-50 text-xs font-bold"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handleApplyQuickPaste}
                  className="px-4 py-1.5 rounded-full bg-[#1FA83D] hover:bg-[#1A9434] text-white text-xs font-bold"
                >
                  Điền vào bảng
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Multi-row table */}
        <div className="flex-1 overflow-auto px-5 sm:px-7 pb-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse">
              <thead>
                <tr className="bg-slate-100/90 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                  <th className="px-3 py-3 text-center w-10 rounded-tl-xl">#</th>
                  <th className="px-2 py-3 text-left w-[16%]">
                    TỪ VỰNG <span className="text-rose-500">*</span>
                  </th>
                  <th className="px-2 py-3 text-left w-[14%]">PHIÊN ÂM</th>
                  <th className="px-2 py-3 text-left w-[18%]">
                    NGHĨA <span className="text-rose-500">*</span>
                  </th>
                  <th className="px-2 py-3 text-left w-[11%]">LOẠI TỪ</th>
                  <th className="px-2 py-3 text-left w-[20%]">VÍ DỤ</th>
                  <th className="px-2 py-3 text-left w-[16%]">GHI CHÚ</th>
                  <th className="px-3 py-3 text-center w-11 rounded-tr-xl"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((row, index) => (
                  <tr key={row.tempId} className="group">
                    <td className="px-2 py-3 text-center text-xs font-semibold text-slate-500">
                      {index + 1}
                    </td>
                    <td className="px-1.5 py-2.5">
                      <input
                        type="text"
                        value={row.word}
                        onChange={(e) => updateRowField(row.tempId, 'word', e.target.value)}
                        placeholder="Hello"
                        className="w-full px-4 py-2 rounded-full border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all"
                      />
                    </td>
                    <td className="px-1.5 py-2.5">
                      <input
                        type="text"
                        value={row.pronunciation}
                        onChange={(e) =>
                          updateRowField(row.tempId, 'pronunciation', e.target.value)
                        }
                        placeholder="/həˈləʊ/"
                        className="w-full px-4 py-2 rounded-full border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all"
                      />
                    </td>
                    <td className="px-1.5 py-2.5">
                      <input
                        type="text"
                        value={row.meaning}
                        onChange={(e) => updateRowField(row.tempId, 'meaning', e.target.value)}
                        placeholder="Xin chào"
                        className="w-full px-4 py-2 rounded-full border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all"
                      />
                    </td>
                    <td className="px-1.5 py-2.5">
                      <input
                        type="text"
                        value={row.partOfSpeech}
                        onChange={(e) =>
                          updateRowField(row.tempId, 'partOfSpeech', e.target.value)
                        }
                        placeholder="noun"
                        className="w-full px-4 py-2 rounded-full border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all"
                      />
                    </td>
                    <td className="px-1.5 py-2.5">
                      <input
                        type="text"
                        value={row.example}
                        onChange={(e) => updateRowField(row.tempId, 'example', e.target.value)}
                        placeholder="Hello world"
                        className="w-full px-4 py-2 rounded-full border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all"
                      />
                    </td>
                    <td className="px-1.5 py-2.5">
                      <input
                        type="text"
                        value={row.notes}
                        onChange={(e) => updateRowField(row.tempId, 'notes', e.target.value)}
                        placeholder="Đồng/trái nghĩa..."
                        className="w-full px-4 py-2 rounded-full border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all"
                      />
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => removeRow(row.tempId)}
                        title="Xóa dòng"
                        className="h-8 w-8 rounded-full inline-flex items-center justify-center text-sky-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Full-width dashed "+ Thêm dòng" pill button */}
          <button
            type="button"
            onClick={() => setRows((prev) => [...prev, createEmptyRow()])}
            className="mt-4 w-full py-3 rounded-full border border-dashed border-slate-300 hover:border-emerald-400 hover:bg-emerald-50/30 text-slate-700 text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all"
          >
            <Plus size={16} strokeWidth={2.5} />
            Thêm dòng
          </button>
        </div>

        {/* Clean footer aligned right */}
        <div className="px-5 sm:px-7 py-4 border-t border-slate-100 bg-white flex items-center justify-end gap-4">
          <button
            type="button"
            onClick={handleResetAndClose}
            className="px-3 py-2 text-[#0284C7] hover:text-[#0369A1] text-sm font-bold transition-colors"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || validRowsCount === 0}
            className="px-6 py-2.5 rounded-full bg-[#1FA83D] hover:bg-[#1A9434] text-white text-sm font-bold shadow-sm transition-all disabled:opacity-90 disabled:cursor-not-allowed active:scale-[0.98]"
          >
            {saving ? 'Đang lưu...' : `Lưu ${validRowsCount} từ`}
          </button>
        </div>
      </div>

      {/* Nested "Tạo bộ từ" popup modal matching screenshot 1 */}
      {showCreateDeckModal && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-md">
          <form
            onSubmit={handleCreateDeckSubmit}
            className="w-full max-w-[380px] bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 animate-pop"
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">Tạo bộ từ</h3>
              <button
                type="button"
                onClick={() => setShowCreateDeckModal(false)}
                aria-label="Đóng"
                className="h-8 w-8 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition-colors"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-800">Tên bộ từ</label>
              <input
                ref={newDeckInputRef}
                type="text"
                value={newDeckName}
                onChange={(e) => setNewDeckName(e.target.value)}
                placeholder="VD: Từ vựng IELTS"
                className="w-full px-4 py-2.5 rounded-full border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all"
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-4">
              <button
                type="button"
                onClick={() => setShowCreateDeckModal(false)}
                className="px-2 py-2 text-[#0284C7] hover:text-[#0369A1] text-sm font-bold transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={creatingDeck}
                className="px-6 py-2.5 rounded-full bg-[#1FA83D] hover:bg-[#1A9434] text-white text-sm font-bold shadow-sm transition-all disabled:opacity-70 active:scale-[0.98]"
              >
                {creatingDeck ? 'Đang tạo...' : 'Tạo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
