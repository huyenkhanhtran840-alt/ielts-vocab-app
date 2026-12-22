import { apiClient, isApiConfigured } from './apiClient';

/**
 * Ready-to-connect service layer for future HTTPS / Cloudflare Tunnel backend integration.
 * Kept detached from the UI until the user configures their own backend URL.
 */
function ensureConfigured() {
  if (!isApiConfigured()) {
    throw new Error(
      'Chưa cấu hình BASE_URL cho backend (Cloudflare Tunnel). Vui lòng thiết lập VITE_API_BASE_URL trước khi gọi API.'
    );
  }
}

export async function lookupWordWithAI(word) {
  ensureConfigured();
  const { data } = await apiClient.post('/api/ai/lookup', { word });
  return data;
}

export async function generateExamplesWithAI(word, meaning) {
  ensureConfigured();
  const { data } = await apiClient.post('/api/ai/examples', { word, meaning });
  return data;
}

export async function pushBackupToCloud(backupPayload) {
  ensureConfigured();
  const { data } = await apiClient.post('/api/sync/cloud', backupPayload);
  return data;
}

export async function pullBackupFromCloud() {
  ensureConfigured();
  const { data } = await apiClient.get('/api/sync/cloud');
  return data;
}
