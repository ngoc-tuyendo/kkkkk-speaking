import type { TtsRate } from '../types/presentation';

export interface EnglishVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  regionLabel: string;
  localService: boolean;
  isRecommended: boolean;
}

let cachedAutoVoice: SpeechSynthesisVoice | null = null;
let voicesListenerAttached = false;
const voiceChangeSubscribers = new Set<() => void>();
let globalSpeechRate: TtsRate = 1;
let globalVoiceUri = '';
let audioUnlocked = false;
let activeRunId = 0;
let activeUtteranceRef: SpeechSynthesisUtterance | null = null;
let activeSafetyTimer: number | null = null;

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function setGlobalSpeechRate(rate: TtsRate): void {
  if (rate === 0.75 || rate === 1 || rate === 1.2) {
    globalSpeechRate = rate;
  }
}

export function getGlobalSpeechRate(): TtsRate {
  return globalSpeechRate;
}

export function setGlobalVoiceUri(voiceUri: string): void {
  globalVoiceUri = typeof voiceUri === 'string' ? voiceUri.trim() : '';
}

export function getGlobalVoiceUri(): string {
  return globalVoiceUri;
}

function getRegionLabel(lang: string): string {
  const normalized = (lang || '').replace('_', '-').toUpperCase();
  const parts = normalized.split('-');
  const region = parts[1] || '';
  if (region === 'US') return 'US';
  if (region === 'GB' || region === 'UK') return 'UK';
  if (region === 'AU') return 'AU';
  if (region === 'CA') return 'CA';
  if (region === 'IE') return 'IE';
  if (region === 'IN') return 'IN';
  if (region === 'NZ') return 'NZ';
  if (region === 'ZA') return 'ZA';
  return region || 'EN';
}

function scoreEnglishVoice(v: SpeechSynthesisVoice): number {
  const lang = (v.lang || '').toLowerCase();
  const name = (v.name || '').toLowerCase();
  let score = 0;

  if (lang === 'en-us' || lang === 'en_us') score += 100;
  else if (lang === 'en-gb' || lang === 'en_gb') score += 80;
  else if (lang.startsWith('en-') || lang.startsWith('en_') || lang === 'en') score += 45;
  else return -1;

  // Prefer high-quality iOS / macOS / Chrome English voices
  if (name.includes('samantha') && name.includes('enhanced')) score += 60;
  else if (name.includes('samantha') || name.includes('ava') || name.includes('allison')) score += 45;
  else if (name.includes('google us english')) score += 50;
  else if (name.includes('google uk english')) score += 46;
  else if (name.includes('natural') || name.includes('enhanced') || name.includes('premium')) score += 42;
  else if (
    name.includes('daniel') ||
    name.includes('serena') ||
    name.includes('nicky') ||
    name.includes('alex') ||
    name.includes('aria') ||
    name.includes('jenny') ||
    name.includes('zoe')
  ) {
    score += 32;
  }

  // Demote novelty / robotic voices on macOS
  if (
    name.includes('zarvox') ||
    name.includes('trinoids') ||
    name.includes('boing') ||
    name.includes('whisper') ||
    name.includes('bubbles') ||
    name.includes('cellos') ||
    name.includes('bells') ||
    name.includes('bad news') ||
    name.includes('good news') ||
    name.includes('bahh') ||
    name.includes('albert') ||
    name.includes('jester') ||
    name.includes('organ') ||
    name.includes('superstar') ||
    name.includes('wobble')
  ) {
    score -= 120;
  }

  if (v.localService) score += 12;
  if (v.default && (lang === 'en-us' || lang === 'en_us')) score += 8;
  return score;
}

function attachVoicesChangedListener(): void {
  if (!isSpeechSupported() || voicesListenerAttached) return;
  voicesListenerAttached = true;

  const notify = () => {
    cachedAutoVoice = null;
    resolveBestEnglishVoice();
    voiceChangeSubscribers.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore subscriber error
      }
    });
  };

  try {
    window.speechSynthesis.addEventListener('voiceschanged', notify);
  } catch {
    try {
      window.speechSynthesis.onvoiceschanged = notify;
    } catch {
      // ignore WebKit quirk
    }
  }
}

export function subscribeVoicesChanged(listener: () => void): () => void {
  attachVoicesChangedListener();
  voiceChangeSubscribers.add(listener);
  return () => {
    voiceChangeSubscribers.delete(listener);
  };
}

function resolveBestEnglishVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  attachVoicesChangedListener();

  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return cachedAutoVoice;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;
  for (const voice of voices) {
    const score = scoreEnglishVoice(voice);
    if (score >= 0 && score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  cachedAutoVoice = best;
  return cachedAutoVoice;
}

function resolveVoiceByUri(voiceUri: string): SpeechSynthesisVoice | null {
  if (!isSpeechSupported() || !voiceUri) return null;
  attachVoicesChangedListener();
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  return (
    voices.find((v) => v.voiceURI === voiceUri) ??
    voices.find((v) => v.name === voiceUri) ??
    null
  );
}

export function getAutoEnglishVoiceName(): string | null {
  const best = resolveBestEnglishVoice();
  return best?.name ?? null;
}

export function getAvailableEnglishVoices(): EnglishVoiceOption[] {
  if (!isSpeechSupported()) return [];
  attachVoicesChangedListener();

  const rawVoices = window.speechSynthesis.getVoices();
  if (!rawVoices || rawVoices.length === 0) return [];

  const seen = new Set<string>();
  const scored: { option: EnglishVoiceOption; score: number }[] = [];
  const bestAuto = resolveBestEnglishVoice();

  for (const voice of rawVoices) {
    const lang = (voice.lang || '').toLowerCase();
    if (!lang.startsWith('en')) continue;
    const key = voice.voiceURI || `${voice.name}::${voice.lang}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const score = scoreEnglishVoice(voice);
    if (score < -20) continue; // Filter out macOS novelty sound-effect voices

    scored.push({
      score,
      option: {
        voiceURI: voice.voiceURI || voice.name,
        name: voice.name,
        lang: voice.lang || 'en-US',
        regionLabel: getRegionLabel(voice.lang || 'en-US'),
        localService: Boolean(voice.localService),
        isRecommended: Boolean(bestAuto && bestAuto.voiceURI === voice.voiceURI),
      },
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.option.name.localeCompare(b.option.name);
  });

  return scored.map((item) => item.option);
}

/**
 * Unlocks audio & speech synthesis inside iOS Safari / Capacitor WKWebView.
 * Must be invoked directly inside a user tap/click handler.
 */
export function unlockIosAudio(): void {
  if (audioUnlocked || typeof window === 'undefined') return;
  audioUnlocked = true;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 300);
    }
  } catch {
    // ignore audio context failure
  }

  if (isSpeechSupported()) {
    try {
      resolveBestEnglishVoice();
      const primer = new SpeechSynthesisUtterance(' ');
      primer.lang = 'en-US';
      primer.volume = 0;
      primer.rate = 2;
      window.speechSynthesis.speak(primer);
    } catch {
      // ignore primer failure
    }
  }
}

function clearActiveSafetyTimer(): void {
  if (activeSafetyTimer !== null) {
    window.clearTimeout(activeSafetyTimer);
    activeSafetyTimer = null;
  }
}

export function stopSpeaking(): void {
  activeRunId += 1;
  clearActiveSafetyTimer();
  activeUtteranceRef = null;
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore WebKit cancel error
  }
}

function normalizeSpokenEnglish(text: string): string {
  return text
    .replace(/\[([A-Za-z0-9_ ]+)\]/g, '$1')
    .replace(/\bone's\b/gi, 'your')
    .replace(/\bsb\b/gi, 'someone')
    .replace(/\bsth\b/gi, 'something')
    .replace(/\s+/g, ' ')
    .trim();
}

export function estimateSpeechFallbackMs(text: string, rate: number): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const effectiveRate = Math.max(0.6, rate || 1);
  const estimatedMs = Math.round((words / (1.85 * effectiveRate)) * 1000) + 3200;
  return Math.max(3800, Math.min(28000, estimatedMs));
}

export interface SpeakEnglishOptions {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
  rate?: number;
  voiceUri?: string;
  enableSafetyTimeout?: boolean;
}

export function speakEnglish(text: string, callbacks?: SpeakEnglishOptions): boolean {
  const naturalText = normalizeSpokenEnglish(text);
  if (!isSpeechSupported() || !naturalText) {
    callbacks?.onError?.();
    return false;
  }

  unlockIosAudio();

  const runId = ++activeRunId;
  clearActiveSafetyTimer();

  try {
    // Always cancel prior queue to prevent iOS WKWebView speech queue lockups
    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    const rate = callbacks?.rate ?? globalSpeechRate;
    const utterance = new SpeechSynthesisUtterance(naturalText);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    utterance.pitch = 1;

    const requestedUri =
      callbacks?.voiceUri !== undefined ? callbacks.voiceUri : globalVoiceUri;
    const voice = (requestedUri ? resolveVoiceByUri(requestedUri) : null) ?? resolveBestEnglishVoice();
    if (voice) {
      utterance.voice = voice;
      if (voice.lang) {
        utterance.lang = voice.lang;
      }
    }

    let settled = false;
    let started = false;

    const finishSuccess = () => {
      if (settled || runId !== activeRunId) return;
      settled = true;
      clearActiveSafetyTimer();
      activeUtteranceRef = null;
      callbacks?.onEnd?.();
    };

    const finishError = () => {
      if (settled || runId !== activeRunId) return;
      settled = true;
      clearActiveSafetyTimer();
      activeUtteranceRef = null;
      callbacks?.onError?.();
    };

    utterance.onstart = () => {
      if (runId !== activeRunId) return;
      started = true;
      callbacks?.onStart?.();
    };

    utterance.onend = () => {
      finishSuccess();
    };

    utterance.onerror = (event) => {
      if (runId !== activeRunId) return;
      const errCode = (event as SpeechSynthesisErrorEvent | undefined)?.error;
      if (errCode === 'canceled' || errCode === 'interrupted') {
        finishError();
        return;
      }
      finishError();
    };

    activeUtteranceRef = utterance;

    window.setTimeout(() => {
      if (!started && !settled && runId === activeRunId) {
        started = true;
        callbacks?.onStart?.();
      }
    }, 180);

    if (callbacks?.enableSafetyTimeout !== false) {
      const timeoutMs = estimateSpeechFallbackMs(naturalText, rate);
      activeSafetyTimer = window.setTimeout(() => {
        if (!settled && runId === activeRunId) {
          try {
            window.speechSynthesis.cancel();
          } catch {
            // ignore
          }
          finishSuccess();
        }
      }, timeoutMs);
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    clearActiveSafetyTimer();
    activeUtteranceRef = null;
    callbacks?.onError?.();
    return false;
  }
}
