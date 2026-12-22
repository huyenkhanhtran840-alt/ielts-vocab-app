const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,

  saveBackupFile: (payload) => ipcRenderer.invoke('backup:save-file', payload),
  openBackupFile: () => ipcRenderer.invoke('backup:open-file'),

  startLanServer: () => ipcRenderer.invoke('sync:start-server'),
  stopLanServer: () => ipcRenderer.invoke('sync:stop-server'),
  getLanServerStatus: () => ipcRenderer.invoke('sync:server-status'),

  onSyncRequestExport: (callback) => {
    const listener = async (_event, { reqId }) => {
      try {
        const data = await callback();
        ipcRenderer.send('sync:export-response', { reqId, data });
      } catch (err) {
        ipcRenderer.send('sync:export-response', {
          reqId,
          error: err?.message || 'Lỗi xuất dữ liệu.',
        });
      }
    };
    ipcRenderer.on('sync:request-export', listener);
    return () => ipcRenderer.removeListener('sync:request-export', listener);
  },

  onSyncIncomingImport: (callback) => {
    const listener = async (_event, { reqId, payload }) => {
      try {
        const result = await callback(payload);
        ipcRenderer.send('sync:import-response', { reqId, result });
      } catch (err) {
        ipcRenderer.send('sync:import-response', {
          reqId,
          error: err?.message || 'Lỗi nhập dữ liệu.',
        });
      }
    };
    ipcRenderer.on('sync:incoming-import', listener);
    return () => ipcRenderer.removeListener('sync:incoming-import', listener);
  },
});
