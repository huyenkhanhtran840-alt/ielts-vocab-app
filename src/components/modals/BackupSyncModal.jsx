import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  X,
  Download,
  Upload,
  Wifi,
  Share2,
  Copy,
  Check,
  Power,
  FolderOpen,
  ArrowDownCircle,
  ArrowUpCircle,
  Usb,
  Volume2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import {
  isElectron,
  isCapacitorNative,
  electronStartLanServer,
  electronStopLanServer,
  electronGetLanServerStatus,
} from '../../services/platformBridge';
import {
  saveBackupToDevice,
  openBackupFromDevice,
  importBackupData,
  shareBackupViaAirDrop,
  listDocumentBackups,
  readDocumentBackup,
  pullBackupFromLanMac,
  pushBackupToLanMac,
} from '../../utils/backupHandler';

export default function BackupSyncModal() {
  const isOpen = useAppStore((s) => s.isBackupModalOpen);
  const closeModal = useAppStore((s) => s.closeBackupModal);
  const showToast = useAppStore((s) => s.showToast);
  const lanSync = useAppStore((s) => s.lanSync);
  const setLanSync = useAppStore((s) => s.setLanSync);
  const ttsAccent = useAppStore((s) => s.ttsAccent);
  const setTtsAccent = useAppStore((s) => s.setTtsAccent);

  const [tab, setTab] = useState('backup'); // 'backup' | 'wifi'
  const [importMode, setImportMode] = useState('merge'); // 'merge' | 'overwrite'
  const [busy, setBusy] = useState(false);
  const [copiedField, setCopiedField] = useState('');
  const [docFiles, setDocFiles] = useState([]);

  // iOS / Web LAN client inputs
  const [macUrl, setMacUrl] = useState(
    () => (typeof window !== 'undefined' && window.localStorage.getItem('ielts_last_mac_url')) || ''
  );
  const [macPin, setMacPin] = useState('');

  const fileInputRef = useRef(null);
  const onElectron = isElectron();
  const onNative = isCapacitorNative();

  useEffect(() => {
    if (!isOpen) return;
    if (onElectron) {
      electronGetLanServerStatus()
        .then((status) => {
          if (status) setLanSync(status);
        })
        .catch(() => {});
    }
    if (onNative) {
      listDocumentBackups().then(setDocFiles).catch(() => {});
    }
  }, [isOpen, onElectron, onNative, setLanSync]);

  if (!isOpen) return null;

  const handleSaveBackup = async () => {
    setBusy(true);
    try {
      const res = await saveBackupToDevice();
      if (!res?.canceled) {
        showToast(res.message || 'Đã lưu file sao lưu.', 'success');
        if (onNative) {
          listDocumentBackups().then(setDocFiles).catch(() => {});
        }
      }
    } catch (err) {
      showToast(err.message || 'Không thể lưu file sao lưu.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleShareAirDrop = async () => {
    setBusy(true);
    try {
      await shareBackupViaAirDrop();
      showToast('Đã mở hộp thoại chia sẻ qua AirDrop / Wi-Fi.', 'success');
    } catch (err) {
      if (!String(err?.message || '').toLowerCase().includes('cancel')) {
        showToast(err.message || 'Không thể chia sẻ file sao lưu.', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const runImport = async (rawContent) => {
    if (
      importMode === 'overwrite' &&
      !window.confirm('Ghi đè toàn bộ dữ liệu hiện tại bằng bản sao lưu? Thao tác này không thể hoàn tác.')
    ) {
      return;
    }
    const result = await importBackupData(rawContent, importMode);
    showToast(
      importMode === 'merge'
        ? `Gộp thông minh xong (${result.changedCount} bản ghi cập nhật/thêm mới).`
        : `Đã ghi đè toàn bộ (${result.vocabs} từ vựng, ${result.decks} bộ từ).`,
      'success'
    );
  };

  const handlePickImportFile = async () => {
    if (onElectron) {
      setBusy(true);
      try {
        const content = await openBackupFromDevice();
        if (content) {
          await runImport(content);
        }
      } catch (err) {
        showToast(err.message || 'Lỗi nhập file sao lưu.', 'error');
      } finally {
        setBusy(false);
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const handleWebFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const content = await file.text();
      await runImport(content);
    } catch (err) {
      showToast(err.message || 'Lỗi đọc file sao lưu.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleImportDocFile = async (filename) => {
    setBusy(true);
    try {
      const content = await readDocumentBackup(filename);
      await runImport(content);
    } catch (err) {
      showToast(err.message || 'Không thể đọc file từ Documents.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLanServer = async () => {
    setBusy(true);
    try {
      if (lanSync.running) {
        const stopped = await electronStopLanServer();
        setLanSync(stopped);
        showToast('Đã tắt máy chủ đồng bộ Wi-Fi LAN.', 'info');
      } else {
        const started = await electronStartLanServer();
        setLanSync(started);
        showToast(`Máy chủ đồng bộ đang chạy tại ${started.url}`, 'success');
      }
    } catch (err) {
      showToast(err.message || 'Không thể bật/tắt máy chủ Wi-Fi LAN.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (text, field) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(''), 1500);
    } catch {
      showToast('Không thể sao chép tự động.', 'error');
    }
  };

  const handlePullFromMac = async () => {
    setBusy(true);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('ielts_last_mac_url', macUrl.trim());
      }
      const data = await pullBackupFromLanMac(macUrl, macPin);
      await runImport(data);
    } catch (err) {
      showToast(err.message || 'Tải dữ liệu từ máy Mac thất bại.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePushToMac = async () => {
    setBusy(true);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('ielts_last_mac_url', macUrl.trim());
      }
      const res = await pushBackupToLanMac(macUrl, macPin, importMode);
      const changed = res?.result?.changedCount ?? 0;
      showToast(`Đã đẩy dữ liệu lên máy Mac (${changed} thay đổi).`, 'success');
    } catch (err) {
      showToast(err.message || 'Đẩy dữ liệu lên máy Mac thất bại.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const qrPayload = lanSync.running ? `${lanSync.url}` : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden animate-pop max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">Sao lưu & Đồng bộ</h3>
            <p className="text-xs text-slate-500">Đồng bộ giữa macOS và iOS qua USB-C hoặc Wi-Fi LAN</p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => setTab('backup')}
              className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all ${
                tab === 'backup'
                  ? 'bg-white text-violet-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Usb size={16} />
              Tệp JSON / USB-C
            </button>
            <button
              type="button"
              onClick={() => setTab('wifi')}
              className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all ${
                tab === 'wifi'
                  ? 'bg-white text-violet-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Wifi size={16} />
              Wi-Fi LAN
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Shared import mode selector */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
            <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">
              Chế độ khi nhập / đồng bộ dữ liệu
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setImportMode('merge')}
                className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
                  importMode === 'merge'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                    : 'bg-white border-slate-200 text-slate-600 font-medium'
                }`}
              >
                <div>Gộp thông minh (Mặc định)</div>
                <div className="text-[11px] opacity-75 font-normal mt-0.5">
                  Giữ bản mới hơn theo updatedAt
                </div>
              </button>
              <button
                type="button"
                onClick={() => setImportMode('overwrite')}
                className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
                  importMode === 'overwrite'
                    ? 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                    : 'bg-white border-slate-200 text-slate-600 font-medium'
                }`}
              >
                <div>Ghi đè toàn bộ</div>
                <div className="text-[11px] opacity-75 font-normal mt-0.5">
                  Thay thế dữ liệu hiện tại
                </div>
              </button>
            </div>
          </div>

          {tab === 'backup' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleSaveBackup}
                  disabled={busy}
                  className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold shadow-lg shadow-violet-200 transition-colors disabled:opacity-60"
                >
                  <Download size={17} />
                  {onNative ? 'Lưu vào Documents' : 'Xuất file sao lưu (.json)'}
                </button>

                <button
                  type="button"
                  onClick={handlePickImportFile}
                  disabled={busy}
                  className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-white border-2 border-slate-200 hover:border-violet-300 text-slate-800 text-sm font-bold transition-colors disabled:opacity-60"
                >
                  <Upload size={17} />
                  Nhập file sao lưu (.json)
                </button>
              </div>

              <button
                type="button"
                onClick={handleShareAirDrop}
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-sm font-bold transition-colors disabled:opacity-60"
              >
                <Share2 size={17} />
                Chia sẻ qua AirDrop / Wi-Fi
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleWebFileChange}
                className="hidden"
              />

              {onNative && docFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <FolderOpen size={14} />
                    Tệp sao lưu trong Documents (USB-C)
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {docFiles.map((file) => (
                      <div
                        key={file}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                      >
                        <span className="text-xs font-medium text-slate-700 truncate">{file}</span>
                        <button
                          type="button"
                          onClick={() => handleImportDocFile(file)}
                          disabled={busy}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-bold shrink-0"
                        >
                          Khôi phục
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-amber-50/70 border border-amber-100 p-3.5 text-xs text-amber-900 leading-relaxed">
                <strong>Lưu ý USB-C trên iOS:</strong> Khi mở dự án bằng Xcode, thêm{' '}
                <code className="bg-white/80 px-1 rounded">UIFileSharingEnabled = YES</code> và{' '}
                <code className="bg-white/80 px-1 rounded">LSSupportsOpeningDocumentsInPlace = YES</code>{' '}
                vào <code className="bg-white/80 px-1 rounded">ios/App/App/Info.plist</code> để kéo thả trực tiếp file sao lưu trong Finder.
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {onElectron ? (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={handleToggleLanServer}
                    disabled={busy}
                    className={`w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl text-sm font-bold transition-all ${
                      lanSync.running
                        ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-lg shadow-rose-200'
                        : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-200'
                    }`}
                  >
                    <Power size={17} />
                    {lanSync.running ? 'Tắt máy chủ Wi-Fi LAN' : 'Bật máy chủ Wi-Fi LAN'}
                  </button>

                  {lanSync.running && (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 flex flex-col sm:flex-row items-center gap-5">
                      <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-sm shrink-0">
                        <QRCodeSVG value={qrPayload} size={136} level="M" />
                      </div>
                      <div className="flex-1 w-full space-y-3">
                        <div>
                          <div className="text-[11px] font-bold text-slate-500 uppercase">
                            Địa chỉ IP LAN
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <code className="flex-1 text-sm font-bold text-slate-900 bg-white border border-slate-200 px-3 py-2 rounded-xl truncate">
                              {lanSync.url}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleCopy(lanSync.url, 'url')}
                              className="h-9 w-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 shrink-0"
                            >
                              {copiedField === 'url' ? (
                                <Check size={15} className="text-emerald-600" />
                              ) : (
                                <Copy size={15} />
                              )}
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-slate-500 uppercase">
                            Mã PIN 4 số
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex-1 text-2xl font-extrabold tracking-[0.35em] text-violet-700 bg-violet-50 border border-violet-200 px-4 py-1.5 rounded-xl text-center">
                              {lanSync.pin}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopy(lanSync.pin, 'pin')}
                              className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 shrink-0"
                            >
                              {copiedField === 'pin' ? (
                                <Check size={15} className="text-emerald-600" />
                              ) : (
                                <Copy size={15} />
                              )}
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Mở app trên iPhone (cùng Wi-Fi) → mục Wi-Fi LAN → nhập địa chỉ và mã PIN để đồng bộ hai chiều.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-slate-600 uppercase">
                      Địa chỉ IP máy Mac
                    </label>
                    <input
                      type="text"
                      value={macUrl}
                      onChange={(e) => setMacUrl(e.target.value)}
                      placeholder="http://192.168.1.10:45678"
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-400"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 uppercase">
                      Mã PIN 4 số
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={macPin}
                      onChange={(e) => setMacPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="VD: 4829"
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-violet-400"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handlePullFromMac}
                      disabled={busy}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-bold shadow-lg shadow-sky-200 disabled:opacity-60"
                    >
                      <ArrowDownCircle size={17} />
                      Tải về từ Mac
                    </button>
                    <button
                      type="button"
                      onClick={handlePushToMac}
                      disabled={busy}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-bold shadow-lg shadow-emerald-200 disabled:opacity-60"
                    >
                      <ArrowUpCircle size={17} />
                      Đẩy lên Mac
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Voice accent switcher for mobile & desktop convenience */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
              <Volume2 size={15} className="text-violet-600" />
              Giọng phát âm offline
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setTtsAccent('en-US')}
                className={`px-3 py-1 rounded-lg transition-colors ${
                  ttsAccent === 'en-US' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500'
                }`}
              >
                en-US (Mỹ)
              </button>
              <button
                type="button"
                onClick={() => setTtsAccent('en-GB')}
                className={`px-3 py-1 rounded-lg transition-colors ${
                  ttsAccent === 'en-GB' ? 'bg-white text-violet-700 shadow-sm' : 'text-slate-500'
                }`}
              >
                en-GB (Anh)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
