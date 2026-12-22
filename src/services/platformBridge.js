import { Capacitor } from '@capacitor/core';

export function isElectron() {
  return typeof window !== 'undefined' && Boolean(window.electronAPI?.isElectron);
}

export function isCapacitorNative() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isIOS() {
  try {
    return Capacitor.getPlatform() === 'ios';
  } catch {
    return false;
  }
}

export function getPlatformLabel() {
  if (isElectron()) return 'macOS (Desktop)';
  if (isIOS()) return 'iOS';
  if (isCapacitorNative()) return 'Mobile';
  return 'Web';
}

export async function electronSaveBackup(content, defaultName) {
  if (!isElectron()) return null;
  return window.electronAPI.saveBackupFile({ content, defaultName });
}

export async function electronOpenBackup() {
  if (!isElectron()) return null;
  return window.electronAPI.openBackupFile();
}

export async function electronStartLanServer() {
  if (!isElectron()) {
    throw new Error('Máy chủ Wi-Fi LAN chỉ hoạt động trên bản macOS (Electron).');
  }
  return window.electronAPI.startLanServer();
}

export async function electronStopLanServer() {
  if (!isElectron()) return { running: false };
  return window.electronAPI.stopLanServer();
}

export async function electronGetLanServerStatus() {
  if (!isElectron()) return { running: false };
  return window.electronAPI.getLanServerStatus();
}

export function subscribeElectronSyncExport(handler) {
  if (!isElectron() || !window.electronAPI?.onSyncRequestExport) return () => {};
  return window.electronAPI.onSyncRequestExport(handler);
}

export function subscribeElectronSyncImport(handler) {
  if (!isElectron() || !window.electronAPI?.onSyncIncomingImport) return () => {};
  return window.electronAPI.onSyncIncomingImport(handler);
}
