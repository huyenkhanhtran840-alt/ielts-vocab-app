import axios from 'axios';

const BASE_URL_STORAGE_KEY = 'ielts_vocab_api_base_url';

export function getApiBaseUrl() {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(BASE_URL_STORAGE_KEY);
    if (saved) return saved.replace(/\/+$/, '');
  }
  const envUrl = import.meta.env.VITE_API_BASE_URL || '';
  return String(envUrl).replace(/\/+$/, '');
}

export function setApiBaseUrl(url) {
  if (typeof window === 'undefined') return;
  const cleaned = String(url || '').trim().replace(/\/+$/, '');
  if (cleaned) {
    window.localStorage.setItem(BASE_URL_STORAGE_KEY, cleaned);
  } else {
    window.localStorage.removeItem(BASE_URL_STORAGE_KEY);
  }
}

export function isApiConfigured() {
  return Boolean(getApiBaseUrl());
}

export const apiClient = axios.create({
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const baseUrl = getApiBaseUrl();
  if (baseUrl) {
    config.baseURL = baseUrl;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.message ||
      error?.message ||
      'Không thể kết nối tới máy chủ. Vui lòng kiểm tra đường truyền.';
    return Promise.reject(new Error(message));
  }
);
