import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { isCapacitorNative } from '../services/platformBridge';

const ACCENT_STORAGE_KEY = 'ielts_vocab_tts_accent';
const RATE_STORAGE_KEY = 'ielts_vocab_tts_rate';

export function getTtsPreferences() {
  if (typeof window === 'undefined') return { accent: 'en-US', rate: 1 };
  const accent = window.localStorage.getItem(ACCENT_STORAGE_KEY) || 'en-US';
  const savedRate = Number(window.localStorage.getItem(RATE_STORAGE_KEY));
  const rate = [0.75, 1, 1.25].includes(savedRate) ? savedRate : 1;
  return { accent, rate };
}

export function setTtsPreferences({ accent, rate }) {
  if (typeof window === 'undefined') return;
  if (accent && ['en-US', 'en-GB'].includes(accent)) {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, accent);
  }
  if (rate !== undefined && [0.75, 1, 1.25].includes(Number(rate))) {
    window.localStorage.setItem(RATE_STORAGE_KEY, String(rate));
  }
}

function pickWebVoice(preferredLang = 'en-US') {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const exact = voices.find((v) => v.lang.toLowerCase() === preferredLang.toLowerCase());
  if (exact) return exact;

  const prefix = preferredLang.slice(0, 2).toLowerCase();
  const byPrefix = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  return byPrefix || voices[0];
}

export async function stopSpeaking() {
  if (isCapacitorNative()) {
    try {
      await TextToSpeech.stop();
    } catch {
      // Ignore if nothing playing
    }
    return;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export async function speakWord(text, options = {}) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return;

  const prefs = getTtsPreferences();
  const lang = options.lang || prefs.accent || 'en-US';
  const rate = options.rate !== undefined ? Number(options.rate) : prefs.rate || 1;

  if (isCapacitorNative()) {
    try {
      await TextToSpeech.stop().catch(() => {});
      await TextToSpeech.speak({
        text: cleanText,
        lang,
        rate,
        pitch: 1.0,
        volume: 1.0,
        category: 'ambient',
      });
      return;
    } catch {
      // Fall back to Web Speech API if plugin unavailable
    }
  }

  if (typeof window === 'undefined' || !window.speechSynthesis) return;

  return new Promise((resolve) => {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = lang;
      utterance.rate = rate;
      const voice = pickWebVoice(lang);
      if (voice) utterance.voice = voice;
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}
