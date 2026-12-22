import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { db, getTodayKey } from '../db/db';
import {
  isElectron,
  isCapacitorNative,
  electronSaveBackup,
  electronOpenBackup,
} from '../services/platformBridge';

export async function exportBackupData() {
  const [folders, decks, vocabs, studyLogs, gameHistory] = await Promise.all([
    db.folders.toArray(),
    db.decks.toArray(),
    db.vocabs.toArray(),
    db.studyLogs.toArray(),
    db.gameHistory.toArray(),
  ]);

  return {
    version: 1,
    app: 'ielts-vocab-app',
    exportedAt: Date.now(),
    folders,
    decks,
    vocabs,
    studyLogs,
    gameHistory,
  };
}

export async function serializeBackup() {
  const payload = await exportBackupData();
  return JSON.stringify(payload, null, 2);
}

export function validateBackupData(raw) {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('File sao lưu không đúng định dạng JSON.');
    }
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Dữ liệu sao lưu không hợp lệ.');
  }
  if (!Array.isArray(parsed.folders) || !Array.isArray(parsed.decks) || !Array.isArray(parsed.vocabs)) {
    throw new Error('File sao lưu thiếu bảng dữ liệu bắt buộc (folders, decks, vocabs).');
  }
  return {
    version: parsed.version || 1,
    exportedAt: parsed.exportedAt || Date.now(),
    folders: parsed.folders,
    decks: parsed.decks,
    vocabs: parsed.vocabs,
    studyLogs: Array.isArray(parsed.studyLogs) ? parsed.studyLogs : [],
    gameHistory: Array.isArray(parsed.gameHistory) ? parsed.gameHistory : [],
  };
}

async function mergeById(table, incomingItems) {
  if (!incomingItems.length) return 0;
  let changed = 0;
  const existingRows = await table.toArray();
  const existingMap = new Map(existingRows.map((row) => [row.id, row]));
  const toPut = [];

  for (const item of incomingItems) {
    if (!item || !item.id) continue;
    const current = existingMap.get(item.id);
    if (!current) {
      toPut.push({
        ...item,
        isDeleted: Boolean(item.isDeleted),
        updatedAt: Number(item.updatedAt) || Number(item.createdAt) || Date.now(),
      });
      changed += 1;
    } else {
      const incomingTime = Number(item.updatedAt) || 0;
      const currentTime = Number(current.updatedAt) || 0;
      if (incomingTime > currentTime) {
        toPut.push({
          ...current,
          ...item,
          isDeleted: Boolean(item.isDeleted),
          updatedAt: incomingTime,
        });
        changed += 1;
      }
    }
  }

  if (toPut.length > 0) {
    await table.bulkPut(toPut);
  }
  return changed;
}

export async function importBackupData(rawData, mode = 'merge') {
  const data = validateBackupData(rawData);

  if (mode === 'overwrite') {
    await db.transaction(
      'rw',
      db.folders,
      db.decks,
      db.vocabs,
      db.studyLogs,
      db.gameHistory,
      async () => {
        await Promise.all([
          db.folders.clear(),
          db.decks.clear(),
          db.vocabs.clear(),
          db.studyLogs.clear(),
          db.gameHistory.clear(),
        ]);

        if (data.folders.length) await db.folders.bulkPut(data.folders);
        if (data.decks.length) await db.decks.bulkPut(data.decks);
        if (data.vocabs.length) await db.vocabs.bulkPut(data.vocabs);
        if (data.studyLogs.length) await db.studyLogs.bulkPut(data.studyLogs);
        if (data.gameHistory.length) await db.gameHistory.bulkPut(data.gameHistory);
      }
    );

    return {
      mode: 'overwrite',
      folders: data.folders.length,
      decks: data.decks.length,
      vocabs: data.vocabs.length,
      studyLogs: data.studyLogs.length,
      gameHistory: data.gameHistory.length,
      changedCount:
        data.folders.length +
        data.decks.length +
        data.vocabs.length +
        data.studyLogs.length +
        data.gameHistory.length,
    };
  }

  let changedCount = 0;
  await db.transaction(
    'rw',
    db.folders,
    db.decks,
    db.vocabs,
    db.studyLogs,
    db.gameHistory,
    async () => {
      changedCount += await mergeById(db.folders, data.folders);
      changedCount += await mergeById(db.decks, data.decks);
      changedCount += await mergeById(db.vocabs, data.vocabs);

      // Merge studyLogs by date (keep max practiced count and newest updatedAt)
      const existingLogs = await db.studyLogs.toArray();
      const logMap = new Map(existingLogs.map((l) => [l.date, l]));
      const logsToPut = [];
      for (const incoming of data.studyLogs) {
        if (!incoming || !incoming.date) continue;
        const current = logMap.get(incoming.date);
        if (!current) {
          logsToPut.push(incoming);
          changedCount += 1;
        } else {
          const maxWords = Math.max(
            Number(current.wordsPracticed) || 0,
            Number(incoming.wordsPracticed) || 0
          );
          const newerTime = Math.max(
            Number(current.updatedAt) || 0,
            Number(incoming.updatedAt) || 0
          );
          if (
            maxWords !== (Number(current.wordsPracticed) || 0) ||
            (Number(incoming.updatedAt) || 0) > (Number(current.updatedAt) || 0)
          ) {
            logsToPut.push({
              date: incoming.date,
              wordsPracticed: maxWords,
              updatedAt: newerTime,
            });
            changedCount += 1;
          }
        }
      }
      if (logsToPut.length) await db.studyLogs.bulkPut(logsToPut);

      // Union gameHistory by id
      const existingHistory = await db.gameHistory.toArray();
      const historyIds = new Set(existingHistory.map((h) => h.id));
      const newHistory = data.gameHistory.filter((h) => h && h.id && !historyIds.has(h.id));
      if (newHistory.length) {
        await db.gameHistory.bulkPut(newHistory);
        changedCount += newHistory.length;
      }
    }
  );

  return {
    mode: 'merge',
    folders: data.folders.length,
    decks: data.decks.length,
    vocabs: data.vocabs.length,
    studyLogs: data.studyLogs.length,
    gameHistory: data.gameHistory.length,
    changedCount,
  };
}

export function getBackupFilename() {
  return `ielts-vocab-backup-${getTodayKey()}.json`;
}

export async function saveBackupToDevice() {
  const content = await serializeBackup();
  const filename = getBackupFilename();

  if (isCapacitorNative()) {
    const result = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
    return {
      saved: true,
      platform: 'ios',
      filename,
      path: result.uri,
      message: `Đã lưu vào thư mục Documents/${filename}. Bạn có thể kéo thả qua cáp USB-C trong Finder.`,
    };
  }

  if (isElectron()) {
    const res = await electronSaveBackup(content, filename);
    if (res?.canceled) return { canceled: true };
    return {
      saved: true,
      platform: 'macos',
      filename,
      path: res?.filePath,
      message: `Đã lưu file sao lưu tại ${res?.filePath}`,
    };
  }

  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return {
    saved: true,
    platform: 'web',
    filename,
    message: `Đã tải xuống ${filename}.`,
  };
}

export async function openBackupFromDevice() {
  if (isElectron()) {
    const res = await electronOpenBackup();
    if (res?.canceled) return null;
    return res?.content || null;
  }
  return null;
}

export async function shareBackupViaAirDrop() {
  const content = await serializeBackup();
  const filename = getBackupFilename();

  if (isCapacitorNative()) {
    const result = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: 'Sao lưu IELTS Vocab',
      text: 'Dữ liệu học từ vựng IELTS',
      url: result.uri,
      dialogTitle: 'Chia sẻ qua AirDrop / Wi-Fi',
    });
    return { shared: true, filename };
  }

  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    const file = new File([content], filename, { type: 'application/json' });
    if (navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: 'Sao lưu IELTS Vocab',
        files: [file],
      });
      return { shared: true, filename };
    }
  }

  return saveBackupToDevice();
}

export async function listDocumentBackups() {
  if (!isCapacitorNative()) return [];
  try {
    const res = await Filesystem.readdir({
      path: '',
      directory: Directory.Documents,
    });
    return (res.files || [])
      .map((f) => (typeof f === 'string' ? f : f.name))
      .filter((name) => name && name.toLowerCase().endsWith('.json'))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

export async function readDocumentBackup(filename) {
  const res = await Filesystem.readFile({
    path: filename,
    directory: Directory.Documents,
    encoding: Encoding.UTF8,
  });
  return res.data;
}

export function normalizeLanUrl(input) {
  let url = String(input || '').trim();
  if (!url) throw new Error('Vui lòng nhập địa chỉ IP của máy Mac.');
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  return url.replace(/\/+$/, '');
}

export async function pullBackupFromLanMac(rawUrl, pin) {
  const baseUrl = normalizeLanUrl(rawUrl);
  const cleanPin = String(pin || '').trim();
  if (!cleanPin) throw new Error('Vui lòng nhập mã PIN 4 số từ máy Mac.');

  let res;
  try {
    res = await fetch(`${baseUrl}/api/sync/export`, {
      method: 'GET',
      headers: {
        'x-sync-pin': cleanPin,
      },
    });
  } catch {
    throw new Error(
      'Không kết nối được tới máy Mac. Hãy kiểm tra cùng mạng Wi-Fi và địa chỉ IP/cổng.'
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error('Mã PIN không chính xác.');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Lỗi máy chủ (${res.status}).`);
  }

  return res.json();
}

export async function pushBackupToLanMac(rawUrl, pin, mode = 'merge') {
  const baseUrl = normalizeLanUrl(rawUrl);
  const cleanPin = String(pin || '').trim();
  if (!cleanPin) throw new Error('Vui lòng nhập mã PIN 4 số từ máy Mac.');

  const payload = await exportBackupData();

  let res;
  try {
    res = await fetch(`${baseUrl}/api/sync/import?mode=${encodeURIComponent(mode)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sync-pin': cleanPin,
      },
      body: JSON.stringify({ mode, data: payload }),
    });
  } catch {
    throw new Error(
      'Không gửi được dữ liệu tới máy Mac. Hãy kiểm tra cùng mạng Wi-Fi và máy chủ đang bật.'
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error('Mã PIN không chính xác.');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Lỗi máy chủ (${res.status}).`);
  }

  return res.json();
}
