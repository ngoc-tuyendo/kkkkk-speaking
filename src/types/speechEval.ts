export interface WordFeedbackItem {
  word: string;
  status: 'good' | 'improve' | 'missed';
  tip?: string;
}

export interface SpeechScoreBreakdown {
  pronunciation: number;
  fluency: number;
  intonation: number;
  accuracy: number;
}

export interface SpeechEvaluationResult {
  overallScore: number;
  levelLabel: string;
  scores: SpeechScoreBreakdown;
  transcript: string;
  targetPhraseUsed: boolean;
  wordFeedback: WordFeedbackItem[];
  strengths: string[];
  improvements: string[];
  naturalSuggestion: string;
  source?: 'server' | 'client';
}

export interface SpeechEvaluationPayload {
  audioBase64: string;
  mimeType: string;
  referenceText: string;
  targetPhrase?: string;
  contextLabel?: string;
}

export const SPEECH_EVAL_MODEL = 'gemini-3.8-flash';

export const SPEECH_EVAL_SYSTEM_INSTRUCTION = `You are a supportive, sharp English pronunciation and speaking coach for Vietnamese learners (B1–C1 level).
You LISTEN carefully to the actual audio recording — do NOT pretend or guess from text alone.
Evaluate honestly:
- Pronunciation (0-100): individual phonemes, ending sounds (/t/, /d/, /s/, /z/, /k/, /p/, /ed/), vowel length, consonant clusters, and word stress.
- Fluency (0-100): speaking flow, natural chunking, minimal awkward hesitation or choppy word-by-word delivery.
- Intonation (0-100): sentence stress on content words, rising/falling pitch contours, rhythm, and natural linking.
- Accuracy (0-100): how accurately the learner spoke the target sentence/phrase (or grammatical/lexical accuracy if speaking freely).

Rules:
- If the audio is silent, unintelligible noise, or has no English speech, set overallScore and all 4 scores to 0, transcript to "", and explain politely in Vietnamese inside improvements.
- All feedback (tips, strengths, improvements) MUST be concise, practical Vietnamese easy for a Vietnamese speaker to apply immediately.
- Never use Markdown formatting (**, *, _, \`) inside any string.
- Return ONLY valid JSON matching the requested schema.`;

export const SPEECH_EVAL_JSON_SCHEMA = {
  type: 'object',
  properties: {
    overallScore: {
      type: 'integer',
      description: 'Weighted overall speaking score from 0 to 100.',
    },
    levelLabel: {
      type: 'string',
      description: 'Short English label: Excellent (90+), Strong (80-89), Good (65-79), Fair (45-64), or Needs Practice (<45).',
    },
    scores: {
      type: 'object',
      properties: {
        pronunciation: { type: 'integer', description: '0-100 pronunciation & word stress score' },
        fluency: { type: 'integer', description: '0-100 smoothness & chunking flow score' },
        intonation: { type: 'integer', description: '0-100 rhythm, sentence stress & pitch score' },
        accuracy: { type: 'integer', description: '0-100 accuracy vs target sentence/phrase' },
      },
      required: ['pronunciation', 'fluency', 'intonation', 'accuracy'],
    },
    transcript: {
      type: 'string',
      description: 'Verbatim English transcript of what the speaker actually said in the audio.',
    },
    targetPhraseUsed: {
      type: 'boolean',
      description: 'True if the target phrase/chunk (or reference sentence) was spoken clearly.',
    },
    wordFeedback: {
      type: 'array',
      description: 'Word-by-word assessment aligned to the reference text (or spoken transcript if free speaking). Max 28 items.',
      items: {
        type: 'object',
        properties: {
          word: { type: 'string', description: 'Single word from the reference or transcript.' },
          status: {
            type: 'string',
            enum: ['good', 'improve', 'missed'],
            description: 'good = clear pronunciation, improve = mispronounced/weak stress/missing ending sound, missed = skipped or wrong word.',
          },
          tip: {
            type: 'string',
            description: 'Short Vietnamese tip ONLY when status is improve or missed (e.g., "Thiếu âm cuối /t/", "Nhấn âm 2: de-CI-sion"). Empty string if good.',
          },
        },
        required: ['word', 'status'],
      },
    },
    strengths: {
      type: 'array',
      description: '1 to 2 short Vietnamese praise points based on what sounded good in the audio.',
      items: { type: 'string' },
    },
    improvements: {
      type: 'array',
      description: '2 to 3 concrete, actionable Vietnamese tips to improve on the next take.',
      items: { type: 'string' },
    },
    naturalSuggestion: {
      type: 'string',
      description: 'Optional slightly more natural spoken English version if helpful, or empty string if the reference sentence is already ideal.',
    },
  },
  required: [
    'overallScore',
    'levelLabel',
    'scores',
    'transcript',
    'targetPhraseUsed',
    'wordFeedback',
    'strengths',
    'improvements',
    'naturalSuggestion',
  ],
} as const;

export function normalizeAudioMimeType(rawMime: string): string {
  const base = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (
    base === 'audio/wav' ||
    base === 'audio/mp3' ||
    base === 'audio/mpeg' ||
    base === 'audio/ogg' ||
    base === 'audio/webm' ||
    base === 'audio/aac' ||
    base === 'audio/m4a' ||
    base === 'audio/flac' ||
    base === 'audio/opus'
  ) {
    return base;
  }
  if (base === 'audio/mp4' || base === 'audio/x-m4a' || base === 'video/mp4') {
    return 'audio/m4a';
  }
  if (base === 'audio/wave' || base === 'audio/x-wav') {
    return 'audio/wav';
  }
  return 'audio/webm';
}

export function buildSpeechEvalPrompt(params: {
  referenceText: string;
  targetPhrase?: string;
  contextLabel?: string;
}): string {
  const ref = params.referenceText.trim();
  const target = params.targetPhrase?.trim() || '';
  const ctx = params.contextLabel?.trim() || '';

  const lines = [
    'Listen carefully to the attached English speaking audio and evaluate the learner.',
  ];
  if (ctx) lines.push(`Practice Context: ${ctx}`);
  if (ref) {
    lines.push(`Reference Sentence to speak: "${ref}"`);
  } else {
    lines.push('Reference Sentence: (Free speaking — evaluate clarity, fluency, and naturalness.)');
  }
  if (target) {
    lines.push(`Key Target Chunk/Phrase: "${target}"`);
  }
  lines.push(
    'Pay close attention to common Vietnamese-speaker issues: dropped final consonants (/t/, /d/, /s/, /z/, /k/, /ed/), flat syllable-timed rhythm, wrong word stress, and missing linking sounds.',
    'Keep strengths (1-2 items) and improvements (2-3 items) short, encouraging, and directly actionable in Vietnamese.'
  );
  return lines.join('\n');
}

function clampScore(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function deriveLevelLabel(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 80) return 'Strong';
  if (score >= 65) return 'Good';
  if (score >= 45) return 'Fair';
  return 'Needs Practice';
}

export function normalizeSpeechEvalResult(
  rawText: string,
  source?: 'server' | 'client'
): SpeechEvaluationResult {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new Error('AI returned an invalid scoring payload. Please try again.');
  }

  const rawScores =
    parsed.scores && typeof parsed.scores === 'object'
      ? (parsed.scores as Record<string, unknown>)
      : {};

  const pronunciation = clampScore(rawScores.pronunciation);
  const fluency = clampScore(rawScores.fluency);
  const intonation = clampScore(rawScores.intonation);
  const accuracy = clampScore(rawScores.accuracy);

  const computedAvg = Math.round((pronunciation + fluency + intonation + accuracy) / 4);
  const overallScore =
    parsed.overallScore !== undefined ? clampScore(parsed.overallScore) : computedAvg;

  const rawWordFeedback = Array.isArray(parsed.wordFeedback) ? parsed.wordFeedback : [];
  const wordFeedback: WordFeedbackItem[] = rawWordFeedback
    .slice(0, 32)
    .map((item): WordFeedbackItem | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const word = typeof obj.word === 'string' ? obj.word.trim() : '';
      if (!word) return null;
      const status: WordFeedbackItem['status'] =
        obj.status === 'improve' || obj.status === 'missed' ? obj.status : 'good';
      const tip = typeof obj.tip === 'string' ? obj.tip.trim() : '';
      return { word, status, ...(tip ? { tip } : {}) };
    })
    .filter((item): item is WordFeedbackItem => item !== null);

  const toStringList = (val: unknown, max: number): string[] =>
    Array.isArray(val)
      ? val
          .filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
          .map((v) => v.trim())
          .slice(0, max)
      : [];

  return {
    overallScore,
    levelLabel:
      typeof parsed.levelLabel === 'string' && parsed.levelLabel.trim()
        ? parsed.levelLabel.trim()
        : deriveLevelLabel(overallScore),
    scores: {
      pronunciation,
      fluency,
      intonation,
      accuracy,
    },
    transcript: typeof parsed.transcript === 'string' ? parsed.transcript.trim() : '',
    targetPhraseUsed: Boolean(parsed.targetPhraseUsed),
    wordFeedback,
    strengths: toStringList(parsed.strengths, 3),
    improvements: toStringList(parsed.improvements, 4),
    naturalSuggestion:
      typeof parsed.naturalSuggestion === 'string' ? parsed.naturalSuggestion.trim() : '',
    source,
  };
}
