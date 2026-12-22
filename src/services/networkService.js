import { Network } from '@capacitor/network';
import { isCapacitorNative } from './platformBridge';

export async function getNetworkStatus() {
  if (isCapacitorNative()) {
    try {
      const status = await Network.getStatus();
      return {
        connected: Boolean(status.connected),
        connectionType: status.connectionType || 'unknown',
      };
    } catch {
      // Fallback below
    }
  }
  return {
    connected: typeof navigator !== 'undefined' ? navigator.onLine : true,
    connectionType: 'unknown',
  };
}

export function subscribeNetworkStatus(callback) {
  let listenerHandle = null;
  let active = true;

  const emit = (connected, connectionType = 'unknown') => {
    if (active) callback({ connected: Boolean(connected), connectionType });
  };

  if (isCapacitorNative()) {
    Network.addListener('networkStatusChange', (status) => {
      emit(status.connected, status.connectionType);
    })
      .then((handle) => {
        if (!active) {
          handle.remove();
        } else {
          listenerHandle = handle;
        }
      })
      .catch(() => {});
  }

  const handleOnline = () => emit(true, 'online');
  const handleOffline = () => emit(false, 'none');

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
  }

  getNetworkStatus().then((status) => emit(status.connected, status.connectionType));

  return () => {
    active = false;
    if (listenerHandle && typeof listenerHandle.remove === 'function') {
      listenerHandle.remove();
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    }
  };
}
