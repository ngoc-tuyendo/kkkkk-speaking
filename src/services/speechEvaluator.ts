import {
  buildSpeechEvalPrompt,
  normalizeAudioMimeType,
  normalizeSpeechEvalResult,
  SPEECH_EVAL_JSON_SCHEMA,
  SPEECH_EVAL_MODEL,
  SPEECH_EVAL_SYSTEM_INSTRUCTION,
  type SpeechEvaluationPayload,
  type SpeechEvaluationResult,
} from '../types/speechEval';

const GEMINI_KEY_STORAGE = 'kkkkk_gemini_api_key_v1';

export class SpeechEvalConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SpeechEvalConfigError';
  }
}

export function getStoredGeminiApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredGeminiApiKey(apiKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = apiKey.trim();
    if (clean) {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    } else {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // Ignore storage errors
  }
}

export function isMicRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      // ignore unsupported check
    }
  }
  return '';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export async function checkServerSpeechAiStatus(): Promise<{
  available: boolean;
  configured: boolean;
}> {
  if (
    typeof window === 'undefined' ||
    (window.location.protocol !== 'http:' && window.location.protocol !== 'https:')
  ) {
    return { available: false, configured: false };
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1400);
  try {
    const res = await fetch('/api/speech/status', { signal: controller.signal });
    if (!res.ok) return { available: false, configured: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return { available: false, configured: false };
    const data = (await res.json()) as { configured?: boolean };
    return { available: true, configured: Boolean(data.configured) };
  } catch {
    return { available: false, configured: false };
  } finally {
    window.clearTimeout(timer);
  }
}

async function evaluateViaClientGemini(
  apiKey: string,
  payload: SpeechEvaluationPayload
): Promise<SpeechEvaluationResult> {
  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey });
  const promptText = buildSpeechEvalPrompt({
    referenceText: payload.referenceText,
    targetPhrase: payload.targetPhrase,
    contextLabel: payload.contextLabel,
  });

  const interaction = await ai.interactions.create({
    model: SPEECH_EVAL_MODEL,
    system_instruction: SPEECH_EVAL_SYSTEM_INSTRUCTION,
    store: false,
    input: [
      {
        type: 'text',
        text: promptText,
      },
      {
        type: 'audio',
        data: payload.audioBase64,
        mime_type: normalizeAudioMimeType(payload.mimeType),
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: SPEECH_EVAL_JSON_SCHEMA as unknown as Record<string, unknown>,
    },
  });

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error('Gemini did not return an evaluation response.');
  }
  return normalizeSpeechEvalResult(rawText, 'client');
}

/**
 * Hybrid speech evaluation:
 * 1. Tries backend `POST /api/speech/evaluate` (uses `.env` GEMINI_API_KEY) when served over HTTP/HTTPS.
 * 2. Automatically falls back to direct browser Gemini call using the key saved in Settings
 *    (ideal for static builds, Safari, or iPhone/Capacitor without a running server).
 */
export async function evaluateRecordedSpeech(
  payload: SpeechEvaluationPayload
): Promise<SpeechEvaluationResult> {
  const localApiKey = getStoredGeminiApiKey();
  const canTryServer =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:');

  if (canTryServer) {
    try {
      const res = await fetch('/api/speech/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as {
          ok?: boolean;
          result?: SpeechEvaluationResult;
          code?: string;
          error?: string;
        };

        if (res.ok && data.ok && data.result) {
          return { ...data.result, source: 'server' };
        }

        // If server has no GEMINI_API_KEY configured, seamlessly fall back to Settings key
        if (res.status === 503 && data.code === 'NO_SERVER_KEY') {
          if (localApiKey) {
            return await evaluateViaClientGemini(localApiKey, payload);
          }
          throw new SpeechEvalConfigError(
            'Chưa cấu hình GEMINI_API_KEY. Hãy thêm key vào .env hoặc nhập trong Settings → AI Coach.'
          );
        }

        if (res.status >= 400 && res.status !== 404) {
          throw new Error(data.error || 'AI scoring failed on server.');
        }
      }
    } catch (err) {
      if (err instanceof SpeechEvalConfigError) throw err;
      // Network error / static hosting (no Express backend) -> fall through to client Gemini
      if (!localApiKey) {
        if (err instanceof Error && !err.message.toLowerCase().includes('fetch')) {
          throw err;
        }
        throw new SpeechEvalConfigError(
          'Chưa kết nối được server AI. Hãy nhập Gemini API Key trong Settings → AI Coach.'
        );
      }
    }
  }

  if (!localApiKey) {
    throw new SpeechEvalConfigError(
      'Chưa có Gemini API Key. Mở Settings → AI Coach để nhập key và bắt đầu chấm điểm.'
    );
  }

  return await evaluateViaClientGemini(localApiKey, payload);
}
