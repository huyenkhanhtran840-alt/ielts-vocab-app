const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const os = require('os');
const crypto = require('crypto');

const isDev = process.argv.includes('--dev');
const DEFAULT_SYNC_PORT = 45678;
const MAX_BODY_BYTES = 25 * 1024 * 1024;

let mainWindow = null;
let lanServer = null;
let lanState = {
  running: false,
  ip: '',
  port: DEFAULT_SYNC_PORT,
  pin: '',
  url: '',
};

const pendingSyncRequests = new Map();

function getLocalLanIp() {
  const interfaces = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        candidates.push(iface.address);
      }
    }
  }
  const preferred = candidates.find(
    (ip) => ip.startsWith('192.168.') || ip.startsWith('10.') || /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
  );
  return preferred || candidates[0] || '127.0.0.1';
}

function generatePin() {
  return String(crypto.randomInt(1000, 10000));
}

function safeComparePin(provided, expected) {
  const a = Buffer.from(String(provided || '').trim(), 'utf8');
  const b = Buffer.from(String(expected || '').trim(), 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-sync-pin');
}

function sendJson(res, statusCode, payload) {
  setCorsHeaders(res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function askRenderer(channel, payload = {}, timeoutMs = 12000) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return Promise.reject(new Error('Cửa sổ ứng dụng không khả dụng.'));
  }
  const reqId = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingSyncRequests.delete(reqId);
      reject(new Error('Hết thời gian phản hồi từ ứng dụng macOS.'));
    }, timeoutMs);

    pendingSyncRequests.set(reqId, {
      resolve: (data) => {
        clearTimeout(timer);
        resolve(data);
      },
      reject: (err) => {
        clearTimeout(timer);
        reject(err);
      },
    });

    mainWindow.webContents.send(channel, { reqId, payload });
  });
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Dữ liệu tải lên quá lớn (tối đa 25MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

function handleSyncRequest(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${lanState.port}`);
  const pathname = parsedUrl.pathname;

  if (req.method === 'GET' && pathname === '/api/sync/ping') {
    sendJson(res, 200, { ok: true, app: 'ielts-vocab-app' });
    return;
  }

  const providedPin = req.headers['x-sync-pin'] || parsedUrl.searchParams.get('pin') || '';
  if (!safeComparePin(providedPin, lanState.pin)) {
    sendJson(res, 403, { error: 'Mã PIN không chính xác.' });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/sync/export') {
    askRenderer('sync:request-export')
      .then((backupData) => {
        sendJson(res, 200, backupData);
      })
      .catch((err) => {
        sendJson(res, 500, { error: err.message || 'Không thể xuất dữ liệu từ Mac.' });
      });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/sync/import') {
    readRequestBody(req)
      .then((bodyStr) => {
        let parsed;
        try {
          parsed = JSON.parse(bodyStr);
        } catch {
          sendJson(res, 400, { error: 'Dữ liệu JSON không hợp lệ.' });
          return null;
        }
        const mode = parsed?.mode || parsedUrl.searchParams.get('mode') || 'merge';
        const data = parsed?.data || parsed;
        return askRenderer('sync:incoming-import', { mode, data });
      })
      .then((result) => {
        if (result !== null) {
          sendJson(res, 200, { ok: true, result });
        }
      })
      .catch((err) => {
        sendJson(res, 500, { error: err.message || 'Không thể nhập dữ liệu vào Mac.' });
      });
    return;
  }

  sendJson(res, 404, { error: 'Không tìm thấy endpoint.' });
}

function startLanServer() {
  if (lanServer && lanState.running) {
    return Promise.resolve({ ...lanState });
  }

  return new Promise((resolve, reject) => {
    const server = http.createServer(handleSyncRequest);

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        server.listen(0, '0.0.0.0');
      } else {
        reject(err);
      }
    });

    server.listen(DEFAULT_SYNC_PORT, '0.0.0.0', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : DEFAULT_SYNC_PORT;
      const ip = getLocalLanIp();
      const pin = generatePin();
      lanServer = server;
      lanState = {
        running: true,
        ip,
        port,
        pin,
        url: `http://${ip}:${port}`,
      };
      resolve({ ...lanState });
    });
  });
}

function stopLanServer() {
  return new Promise((resolve) => {
    if (!lanServer) {
      lanState = { running: false, ip: '', port: DEFAULT_SYNC_PORT, pin: '', url: '' };
      resolve({ ...lanState });
      return;
    }
    const closing = lanServer;
    lanServer = null;
    closing.close(() => {
      lanState = { running: false, ip: '', port: DEFAULT_SYNC_PORT, pin: '', url: '' };
      resolve({ ...lanState });
    });
    // Close keep-alive connections promptly
    if (typeof closing.closeAllConnections === 'function') {
      closing.closeAllConnections();
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#F8FAFC',
    title: 'IELTS Vocab',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('backup:save-file', async (_event, { content, defaultName }) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Lưu tệp',
    defaultPath: defaultName || 'ielts-vocab-backup.json',
    filters: defaultName && defaultName.endsWith('.xlsx')
      ? [{ name: 'Excel Workbook', extensions: ['xlsx'] }]
      : [{ name: 'JSON Backup', extensions: ['json'] }],
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  if (content && typeof content === 'object' && content.isBinary && content.base64) {
    fs.writeFileSync(result.filePath, Buffer.from(content.base64, 'base64'));
  } else {
    fs.writeFileSync(result.filePath, String(content || ''), 'utf8');
  }

  return { canceled: false, filePath: result.filePath };
});

ipcMain.handle('backup:open-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Chọn file sao lưu JSON',
    properties: ['openFile'],
    filters: [{ name: 'JSON Backup', extensions: ['json'] }],
  });

  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { canceled: true };
  }

  const filePath = result.filePaths[0];
  const content = fs.readFileSync(filePath, 'utf8');
  return { canceled: false, filePath, content };
});

ipcMain.handle('sync:start-server', () => startLanServer());
ipcMain.handle('sync:stop-server', () => stopLanServer());
ipcMain.handle('sync:server-status', () => ({ ...lanState }));

ipcMain.on('sync:export-response', (_event, { reqId, data, error }) => {
  const pending = pendingSyncRequests.get(reqId);
  if (!pending) return;
  pendingSyncRequests.delete(reqId);
  if (error) pending.reject(new Error(error));
  else pending.resolve(data);
});

ipcMain.on('sync:import-response', (_event, { reqId, result, error }) => {
  const pending = pendingSyncRequests.get(reqId);
  if (!pending) return;
  pendingSyncRequests.delete(reqId);
  if (error) pending.reject(new Error(error));
  else pending.resolve(result);
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  stopLanServer();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
