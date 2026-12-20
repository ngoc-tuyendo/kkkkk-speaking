import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  blobToBase64,
  evaluateRecordedSpeech,
  isMicRecordingSupported,
  pickRecorderMimeType,
  SpeechEvalConfigError,
} from '../services/speechEvaluator';
import type { SpeechEvaluationResult } from '../types/speechEval';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';

interface VoiceCoachWidgetProps {
  referenceText: string;
  targetPhrase?: string;
  contextLabel?: string;
  onOpenSettings?: () => void;
  onScored?: (result: SpeechEvaluationResult) => void;
}

const MAX_RECORD_SECONDS = 45;

function scoreTone(score: number): {
  ring: string;
  text: string;
  bar: string;
  badge: string;
} {
  if (score >= 80) {
    return {
      ring: 'stroke-emerald-500 dark:stroke-emerald-400',
      text: 'text-emerald-700 dark:text-emerald-300',
      bar: 'bg-emerald-500 dark:bg-emerald-400',
      badge: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    };
  }
  if (score >= 65) {
    return {
      ring: 'stroke-blue-500 dark:stroke-blue-400',
      text: 'text-blue-700 dark:text-blue-300',
      bar: 'bg-blue-500 dark:bg-blue-400',
      badge: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    };
  }
  if (score >= 45) {
    return {
      ring: 'stroke-amber-500 dark:stroke-amber-400',
      text: 'text-amber-700 dark:text-amber-300',
      bar: 'bg-amber-500 dark:bg-amber-400',
      badge: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    };
  }
  return {
    ring: 'stroke-rose-500 dark:stroke-rose-400',
    text: 'text-rose-700 dark:text-rose-300',
    bar: 'bg-rose-500 dark:bg-rose-400',
    badge: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  };
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const VoiceCoachWidget: React.FC<VoiceCoachWidgetProps> = ({
  referenceText,
  targetPhrase,
  contextLabel,
  onOpenSettings,
  onScored,
}) => {
  const [phase, setPhase] = useState<'idle' | 'recording' | 'scoring'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [result, setResult] = useState<SpeechEvaluationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConfigError, setIsConfigError] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [isPlayingSelf, setIsPlayingSelf] = useState(false);
  const [isSpeakingSuggestion, setIsSpeakingSuggestion] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelledRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const recordedUrlRef = useRef<string | null>(null);

  const micSupported = isMicRecordingSupported();
  const ttsSupported = isSpeechSupported();

  const cleanupRecordingHardware = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (levelRafRef.current !== null) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
    setAudioLevel(0);
  }, []);

  const clearRecordedAudio = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    setIsPlayingSelf(false);
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setRecordedUrl(null);
  }, []);

  // Reset result if reference text switches to another sentence/card
  useEffect(() => {
    setResult(null);
    setErrorMessage(null);
    setIsConfigError(false);
    clearRecordedAudio();
  }, [referenceText, targetPhrase, clearRecordedAudio]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      } catch {
        // ignore stop error on unmount
      }
      cleanupRecordingHardware();
      clearRecordedAudio();
    };
  }, [cleanupRecordingHardware, clearRecordedAudio]);

  const stopRecording = useCallback((cancel = false) => {
    cancelledRef.current = cancel;
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        cleanupRecordingHardware();
        setPhase('idle');
      }
    } else {
      cleanupRecordingHardware();
      setPhase('idle');
    }
  }, [cleanupRecordingHardware]);

  const startRecording = async () => {
    if (!micSupported || phase !== 'idle') return;
    stopSpeaking();
    setIsSpeakingSuggestion(false);
    clearRecordedAudio();
    setErrorMessage(null);
    setIsConfigError(false);
    cancelledRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const mimeType = pickRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorderRef.current = recorder;

      // Live RMS volume meter via Web Audio AnalyserNode
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          const data = new Uint8Array(analyser.fftSize);
          const sampleLevel = () => {
            analyser.getByteTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) {
              const v = (data[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / data.length);
            setAudioLevel(Math.min(1, rms * 4.5));
            levelRafRef.current = requestAnimationFrame(sampleLevel);
          };
          levelRafRef.current = requestAnimationFrame(sampleLevel);
        }
      } catch {
        // Ignore visualizer failure; recording still works
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelledRef.current;
        const recordedMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: recordedMime });
        chunksRef.current = [];
        cleanupRecordingHardware();

        if (wasCancelled) {
          setPhase('idle');
          return;
        }

        if (blob.size < 800) {
          setPhase('idle');
          setErrorMessage('Đoạn ghi âm quá ngắn. Hãy giữ nói ít nhất 1 giây.');
          return;
        }

        const url = URL.createObjectURL(blob);
        recordedUrlRef.current = url;
        setRecordedUrl(url);
        setPhase('scoring');

        try {
          const audioBase64 = await blobToBase64(blob);
          const evaluated = await evaluateRecordedSpeech({
            audioBase64,
            mimeType: recordedMime,
            referenceText,
            targetPhrase,
            contextLabel,
          });
          setResult(evaluated);
          onScored?.(evaluated);
        } catch (err) {
          if (err instanceof SpeechEvalConfigError) {
            setIsConfigError(true);
            setErrorMessage(err.message);
          } else {
            setErrorMessage(
              err instanceof Error ? err.message : 'Không thể chấm điểm lúc này. Thử lại nhé.'
            );
          }
        } finally {
          setPhase('idle');
        }
      };

      recorder.start(250);
      setElapsedSec(0);
      setPhase('recording');

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - startedAt) / 1000);
        setElapsedSec(sec);
        if (sec >= MAX_RECORD_SECONDS) {
          stopRecording(false);
        }
      }, 250);
    } catch (err) {
      cleanupRecordingHardware();
      setPhase('idle');
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Trình duyệt đang chặn quyền Micro. Hãy cấp quyền Mic rồi thử lại.'
          : err instanceof Error
            ? err.message
            : 'Không mở được Micro trên thiết bị này.';
      setErrorMessage(msg);
    }
  };

  const handleTogglePlaySelf = () => {
    if (!recordedUrl) return;
    if (isPlayingSelf && audioElRef.current) {
      audioElRef.current.pause();
      setIsPlayingSelf(false);
      return;
    }
    stopSpeaking();
    setIsSpeakingSuggestion(false);
    const audio = audioElRef.current ?? new Audio(recordedUrl);
    audio.src = recordedUrl;
    audioElRef.current = audio;
    audio.onended = () => setIsPlayingSelf(false);
    audio.onerror = () => setIsPlayingSelf(false);
    setIsPlayingSelf(true);
    void audio.play().catch(() => setIsPlayingSelf(false));
  };

  const handleSpeakSuggestion = (text: string) => {
    if (!ttsSupported || !text.trim()) return;
    if (isSpeakingSuggestion) {
      stopSpeaking();
      setIsSpeakingSuggestion(false);
      return;
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      setIsPlayingSelf(false);
    }
    speakEnglish(text, {
      onStart: () => setIsSpeakingSuggestion(true),
      onEnd: () => setIsSpeakingSuggestion(false),
      onError: () => setIsSpeakingSuggestion(false),
    });
  };

  if (!micSupported) {
    return (
      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
        Micro không khả dụng trên trình duyệt này (cần HTTPS hoặc localhost).
      </div>
    );
  }

  const tone = result ? scoreTone(result.overallScore) : null;
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = result ? ringCircumference * (1 - result.overallScore / 100) : ringCircumference;
  const issueWords = result
    ? result.wordFeedback.filter((w) => w.status !== 'good' && w.tip)
    : [];

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3 space-y-3 min-w-0">
      {/* Control Bar */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        {phase === 'recording' ? (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
              <span className="text-xs font-bold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                {formatTimer(elapsedSec)}
              </span>
              {/* Live 5-Bar Volume Meter */}
              <div className="flex items-center gap-0.5 h-5" aria-hidden="true">
                {[0.55, 0.85, 1, 0.78, 0.5].map((mult, idx) => {
                  const barH = Math.max(4, Math.min(20, Math.round(4 + audioLevel * 18 * mult)));
                  return (
                    <span
                      key={idx}
                      style={{ height: `${barH}px` }}
                      className="w-1 rounded-full bg-rose-500 dark:bg-rose-400 transition-[height] duration-75"
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => stopRecording(true)}
                title="Cancel"
                aria-label="Cancel recording"
                className="w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stopRecording(false)}
                className="h-9 md:h-8 inline-flex items-center gap-1.5 px-3.5 md:px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Score</span>
              </button>
            </div>
          </>
        ) : phase === 'scoring' ? (
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-300 py-1">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>AI đang nghe và chấm điểm...</span>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                AI Voice Coach
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {recordedUrl && (
                <button
                  type="button"
                  onClick={handleTogglePlaySelf}
                  title="Listen to your recording"
                  className={`h-9 md:h-8 inline-flex items-center gap-1.5 px-3 md:px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    isPlayingSelf
                      ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isPlayingSelf ? (
                    <Pause className="w-3.5 h-3.5 md:w-3 md:h-3" />
                  ) : (
                    <Play className="w-3.5 h-3.5 md:w-3 md:h-3 fill-current" />
                  )}
                  <span>Mine</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void startRecording()}
                className="h-9 md:h-8 inline-flex items-center gap-1.5 px-3.5 md:px-3 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {result ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
                <span>{result ? 'Retry' : 'Speak'}</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/80 text-xs text-rose-800 dark:text-rose-200 space-y-2 app-flip-reveal">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
          {isConfigError && onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-md bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 hover:bg-rose-100/60 dark:hover:bg-rose-900/50 text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <Settings className="w-3 h-3" />
              <span>Open Settings</span>
            </button>
          )}
        </div>
      )}

      {/* Detailed AI Scorecard */}
      {result && tone && phase === 'idle' && (
        <div className="space-y-3 pt-2 border-t border-slate-200/80 dark:border-slate-800 app-flip-reveal">
          {/* Overall Ring + 4-Criteria Grid */}
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
              <svg width="56" height="56" viewBox="0 0 56 56" className="-rotate-90">
                <circle
                  cx="28"
                  cy="28"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="4.5"
                  className="stroke-slate-200 dark:stroke-slate-800"
                />
                <circle
                  cx="28"
                  cy="28"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className={`${tone.ring} transition-[stroke-dashoffset] duration-500 ease-out`}
                />
              </svg>
              <span className={`absolute text-sm font-extrabold tabular-nums ${tone.text}`}>
                {result.overallScore}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${tone.badge}`}
                >
                  {result.levelLabel}
                </span>
                {targetPhrase && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
                      result.targetPhraseUsed
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {result.targetPhraseUsed && <Check className="w-3 h-3 stroke-[2.5]" />}
                    <span>{result.targetPhraseUsed ? 'Target hit' : 'Check target'}</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                {(
                  [
                    { label: 'Pronunciation', val: result.scores.pronunciation },
                    { label: 'Fluency', val: result.scores.fluency },
                    { label: 'Intonation', val: result.scores.intonation },
                    { label: 'Accuracy', val: result.scores.accuracy },
                  ] as const
                ).map((metric) => {
                  const barTone = scoreTone(metric.val);
                  return (
                    <div key={metric.label} className="space-y-0.5 min-w-0">
                      <div className="flex items-center justify-between gap-1 text-[10.5px]">
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          {metric.label}
                        </span>
                        <span className="font-bold tabular-nums text-slate-700 dark:text-slate-200">
                          {metric.val}
                        </span>
                      </div>
                      <div className="w-full h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          style={{ width: `${metric.val}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${barTone.bar}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Verbatim Transcript */}
          {result.transcript && (
            <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800">
              <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                Heard
              </span>
              <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed mt-0.5 break-words">
                “{result.transcript}”
              </p>
            </div>
          )}

          {/* Word-by-Word Pronunciation Chips */}
          {result.wordFeedback.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                Word Breakdown
              </span>
              <div className="flex flex-wrap gap-1">
                {result.wordFeedback.map((item, idx) => (
                  <span
                    key={`${item.word}-${idx}`}
                    title={item.tip || undefined}
                    className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                      item.status === 'good'
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                        : item.status === 'improve'
                          ? 'bg-amber-100/90 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 ring-1 ring-amber-300/80 dark:ring-amber-700/70'
                          : 'bg-rose-100/90 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 line-through'
                    }`}
                  >
                    {item.word}
                  </span>
                ))}
              </div>

              {issueWords.length > 0 && (
                <ul className="space-y-1 pt-1">
                  {issueWords.map((item, idx) => (
                    <li
                      key={`tip-${item.word}-${idx}`}
                      className="text-[11.5px] leading-snug text-slate-700 dark:text-slate-300 flex items-start gap-1.5"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                          item.status === 'missed' ? 'bg-rose-500' : 'bg-amber-500'
                        }`}
                      />
                      <span>
                        <strong className="font-bold text-slate-900 dark:text-white">
                          {item.word}
                        </strong>
                        {': '}
                        {item.tip}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Strengths & Improvements (Vietnamese) */}
          {(result.strengths.length > 0 || result.improvements.length > 0) && (
            <div className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              {result.strengths.map((s, idx) => (
                <p
                  key={`str-${idx}`}
                  className="text-xs leading-relaxed text-emerald-800 dark:text-emerald-300 flex items-start gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 stroke-[2.5]" />
                  <span>{s}</span>
                </p>
              ))}
              {result.improvements.map((tip, idx) => (
                <p
                  key={`imp-${idx}`}
                  className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 flex items-start gap-1.5"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                  <span>{tip}</span>
                </p>
              ))}
            </div>
          )}

          {/* Optional Natural Phrasing Upgrade */}
          {result.naturalSuggestion && (
            <div className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200/70 dark:border-blue-800/70">
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                  More Natural
                </span>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-relaxed mt-0.5 break-words">
                  {result.naturalSuggestion}
                </p>
              </div>
              {ttsSupported && (
                <button
                  type="button"
                  onClick={() => handleSpeakSuggestion(result.naturalSuggestion)}
                  title="Listen"
                  aria-label="Listen to natural suggestion"
                  className={`w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg shrink-0 transition-colors cursor-pointer ${
                    isSpeakingSuggestion
                      ? 'bg-blue-600 text-white'
                      : 'text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60'
                  }`}
                >
                  <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
