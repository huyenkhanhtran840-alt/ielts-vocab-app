import * as XLSX from 'xlsx';
import { isCapacitorNative, isElectron, electronSaveBackup } from '../services/platformBridge';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const TEMPLATE_COLUMNS = [
  'word',
  'pronunciation',
  'meaning',
  'partOfSpeech',
  'example',
  'notes',
];

export const TEMPLATE_SAMPLE_ROW = [
  'apple',
  '/ˈæp.əl/',
  'quả táo',
  'noun',
  'I eat an apple',
  'Đồng nghĩa: fruit',
];

const HEADER_ALIASES = {
  word: ['word', 'tuvung', 'tu', 'vocabulary', 'english', 'term', 'từvựng', 'từ'],
  pronunciation: [
    'pronunciation',
    'ipa',
    'phienam',
    'phonetic',
    'phiênâm',
    'reading',
  ],
  meaning: [
    'meaning',
    'nghia',
    'nghiatiengviet',
    'translation',
    'definition',
    'vietnamese',
    'nghĩa',
    'nghĩatiếngviệt',
  ],
  partOfSpeech: [
    'partofspeech',
    'pos',
    'loaitu',
    'type',
    'wordtype',
    'loạitừ',
    'tuloai',
  ],
  example: ['example', 'vidu', 'sentence', 'cauvidu', 'vídụ', 'câuvídụ'],
  notes: ['notes', 'note', 'ghichu', 'ghichú', 'comment', 'memo', 'remark'],
};

function normalizeHeader(cell) {
  return String(cell || '')
    .toLowerCase()
    .replace(/[\s_*()\-/:]+/g, '')
    .trim();
}

function matchColumnKey(cell) {
  const norm = normalizeHeader(cell);
  if (!norm) return null;
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(norm)) return key;
  }
  return null;
}

export async function parseImportFile(file) {
  if (!file) throw new Error('Chưa chọn tệp để nhập.');

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) throw new Error('Tệp không có trang dữ liệu nào.');

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  const nonEmptyRows = rawRows.filter((row) =>
    Array.isArray(row) && row.some((cell) => String(cell ?? '').trim() !== '')
  );

  if (nonEmptyRows.length === 0) {
    throw new Error('Tệp trống, không tìm thấy dữ liệu từ vựng.');
  }

  const firstRow = nonEmptyRows[0];
  const matchedKeys = firstRow.map((cell) => matchColumnKey(cell));
  const matchedCount = matchedKeys.filter(Boolean).length;
  const hasHeader = matchedCount >= 2;

  const dataRows = hasHeader ? nonEmptyRows.slice(1) : nonEmptyRows;

  const columnMap = {};
  if (hasHeader) {
    matchedKeys.forEach((key, idx) => {
      if (key && columnMap[key] === undefined) {
        columnMap[key] = idx;
      }
    });
  }

  const readField = (row, key, fallbackIdx) => {
    const idx = hasHeader && columnMap[key] !== undefined ? columnMap[key] : fallbackIdx;
    return String(row[idx] ?? '').trim();
  };

  const rows = [];
  let skippedCount = 0;

  for (const row of dataRows) {
    const item = {
      word: readField(row, 'word', 0),
      pronunciation: readField(row, 'pronunciation', 1),
      meaning: readField(row, 'meaning', 2),
      partOfSpeech: readField(row, 'partOfSpeech', 3).toUpperCase(),
      example: readField(row, 'example', 4),
      notes: readField(row, 'notes', 5),
    };

    if (!item.word && !item.meaning) {
      skippedCount += 1;
      continue;
    }
    rows.push(item);
  }

  if (rows.length === 0) {
    throw new Error('Không đọc được dòng từ vựng hợp lệ nào. Hãy kiểm tra thứ tự 6 cột.');
  }

  return { rows, hasHeader, skippedCount };
}

export function parseQuickPasteText(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const items = [];
  for (const line of lines) {
    const sep = line.includes('|') ? '|' : '\t';
    const parts = line.split(sep).map((p) => p.trim());
    if (parts.length < 2) continue;

    // Skip pasted header line automatically
    if (
      normalizeHeader(parts[0]) === 'word' &&
      normalizeHeader(parts[2] || parts[1]) === 'meaning'
    ) {
      continue;
    }

    const item = {
      word: parts[0] || '',
      pronunciation: parts[1] || '',
      meaning: parts[2] || '',
      partOfSpeech: (parts[3] || '').toUpperCase(),
      example: parts[4] || '',
      notes: parts[5] || '',
    };

    if (item.word || item.meaning) {
      items.push(item);
    }
  }
  return items;
}

function buildTemplateWorkbookBuffer() {
  const wsData = [TEMPLATE_COLUMNS, TEMPLATE_SAMPLE_ROW];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [
    { wch: 20 },
    { wch: 18 },
    { wch: 24 },
    { wch: 14 },
    { wch: 36 },
    { wch: 28 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template');
  return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function downloadTemplateFile() {
  const fileName = 'Mau_Import_Tu_Vung.xlsx';
  let fileBytes = null;
  let source = 'generated';

  try {
    const res = await fetch('./templates/Mau_Import_Tu_Vung.xlsx', { cache: 'no-store' });
    if (res.ok) {
      const buf = await res.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 4));
      // Verify genuine XLSX (ZIP magic bytes: 0x50 0x4B)
      if (head[0] === 0x50 && head[1] === 0x4b) {
        fileBytes = new Uint8Array(buf);
        source = 'static';
      }
    }
  } catch {
    // Static template not added yet; fall back to SheetJS generation
  }

  if (!fileBytes) {
    fileBytes = new Uint8Array(buildTemplateWorkbookBuffer());
  }

  if (isCapacitorNative()) {
    const base64 = uint8ToBase64(fileBytes);
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64,
      directory: Directory.Documents,
    });
    try {
      await Share.share({
        title: fileName,
        url: saved.uri,
        dialogTitle: 'Lưu hoặc chia sẻ file mẫu Excel',
      });
    } catch {
      // User dismissed share sheet; file is already saved in Documents
    }
    return { source, fileName, location: 'Documents' };
  }

  if (isElectron()) {
    const base64 = uint8ToBase64(fileBytes);
    const res = await electronSaveBackup({ base64, isBinary: true }, fileName);
    if (res?.canceled) return { canceled: true };
    return { source, fileName, location: res?.filePath || '' };
  }

  const blob = new Blob([fileBytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { source, fileName, location: 'browser' };
}
