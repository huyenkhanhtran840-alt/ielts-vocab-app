import React, { useRef, useState } from 'react';
import { X, Download, HelpCircle, Paperclip } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { downloadTemplateFile, parseImportFile } from '../../utils/excelHandler';

const COLUMNS = [
  { key: 'word', required: true, desc: 'Từ tiếng Anh' },
  { key: 'pronunciation', required: false, desc: 'Phiên âm' },
  { key: 'meaning', required: true, desc: 'Nghĩa tiếng Việt' },
  { key: 'partOfSpeech', required: false, desc: 'Loại từ' },
  { key: 'example', required: false, desc: 'Câu ví dụ' },
  { key: 'notes', required: false, desc: 'Ghi chú mở rộng' },
];

export default function ImportGuideModal({ onImportedRows }) {
  const isOpen = useAppStore((s) => s.isImportGuideOpen);
  const closeModal = useAppStore((s) => s.closeImportGuideModal);
  const showToast = useAppStore((s) => s.showToast);
  const openAddVocabModal = useAppStore((s) => s.openAddVocabModal);
  const isAddVocabOpen = useAppStore((s) => s.isAddVocabOpen);

  const fileInputRef = useRef(null);
  const [downloading, setDownloading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setSelectedFileName('');
    closeModal();
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await downloadTemplateFile();
      if (!res?.canceled) {
        showToast(
          res?.source === 'static'
            ? 'Đã tải file mẫu Mau_Import_Tu_Vung.xlsx.'
            : 'Đã tạo và tải file mẫu Mau_Import_Tu_Vung.xlsx.',
          'success'
        );
      }
    } catch (err) {
      showToast(err.message || 'Không thể tải file mẫu.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSelectedFileName(file.name);
    setImporting(true);
    try {
      const { rows, hasHeader } = await parseImportFile(file);
      if (onImportedRows) {
        onImportedRows(rows);
      }
      if (!isAddVocabOpen) {
        openAddVocabModal();
      }
      showToast(
        `Đã đọc ${rows.length} từ (${hasHeader ? 'có' : 'không có'} dòng tiêu đề).`,
        'success'
      );
      handleClose();
    } catch (err) {
      setSelectedFileName('');
      showToast(err.message || 'Không thể đọc tệp Excel/CSV.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-md">
      <div className="w-full max-w-[490px] bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-pop">
        {/* Header with circular sky-bordered close button */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h3 className="text-xl font-bold text-slate-900">Hướng dẫn nhập từ vựng</h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng"
            className="h-9 w-9 rounded-full border-2 border-sky-200 hover:border-sky-300 bg-white text-slate-700 hover:text-slate-900 flex items-center justify-center transition-colors shrink-0"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 pb-6 space-y-5">
          {/* Light blue instruction box */}
          <div className="rounded-2xl bg-[#EEF8FD] border border-sky-100/80 p-5 space-y-3 text-[#18587A]">
            <div className="flex items-center gap-2 text-[15px] font-bold text-[#0F5D83]">
              <HelpCircle size={17} strokeWidth={2.2} />
              <span>Hướng dẫn:</span>
            </div>

            <ul className="space-y-1.5 text-[13.5px] leading-relaxed pl-5 list-disc marker:text-[#18587A]">
              <li>
                <strong className="font-bold text-[#0D4D6E]">Định dạng file:</strong> Excel (.xlsx,
                .xls) hoặc CSV
              </li>
              <li>
                <strong className="font-bold text-[#0D4D6E]">Cấu trúc bảng:</strong> Mỗi cột tương
                ứng với một trường thông tin
              </li>
              <li>
                <strong className="font-bold text-[#0D4D6E]">Thứ tự cột:</strong>
                <ol className="mt-1 space-y-1 pl-5 list-decimal marker:font-medium">
                  {COLUMNS.map((col) => (
                    <li key={col.key}>
                      <strong className="font-bold text-[#0D4D6E]">{col.key}</strong>
                      {col.required ? ' (bắt buộc)' : ''} - {col.desc}
                    </li>
                  ))}
                </ol>
              </li>
              <li>
                <strong className="font-bold text-[#0D4D6E]">Dòng đầu tiên:</strong> Có thể có hoặc
                không có header
              </li>
            </ul>

            <div className="pt-1.5">
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1FA83D] hover:bg-[#1A9434] text-white text-sm font-bold shadow-sm transition-all disabled:opacity-65 active:scale-[0.98]"
              >
                <Download size={16} strokeWidth={2.4} />
                {downloading ? 'Đang tải...' : 'Tải file mẫu'}
              </button>
            </div>
          </div>

          {/* File picker row matching screenshot 2 */}
          <div className="space-y-2">
            <label className="block text-sm font-bold text-slate-800">Chọn file Excel/CSV:</label>
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border border-slate-200 bg-white focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-100 transition-all">
              <Paperclip size={16} className="text-slate-500 shrink-0" />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
                className="px-3 py-1 rounded-md border border-slate-400 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-medium shrink-0 transition-colors disabled:opacity-60"
              >
                {importing ? 'Đang đọc...' : 'Chọn tệp'}
              </button>
              <span className="text-sm text-slate-700 truncate">
                {selectedFileName || 'Không có tệp nào được chọn'}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
