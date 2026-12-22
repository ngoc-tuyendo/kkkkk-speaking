import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  Moon,
  NotebookText,
  Search,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  User,
  Volume2,
  X,
} from 'lucide-react';
import {
  compressAvatarToOfflineDataUrl,
  getStorageEngineInfo,
} from '../services/localDb';
import {
  checkServerSpeechAiStatus,
  getStoredGeminiApiKey,
  setStoredGeminiApiKey,
} from '../services/speechEvaluator';
import type { AppTheme, PracticeLog, TtsRate } from '../types/presentation';
import { BRAND_NAME, BRAND_TAGLINE } from '../utils/brandAssets';
import {
  type EnglishVoiceOption,
  getAutoEnglishVoiceName,
  getAvailableEnglishVoices,
  isSpeechSupported,
  speakEnglish,
  stopSpeaking,
  subscribeVoicesChanged,
} from '../utils/speech';
import { BrandMark } from './BrandMark';
import { useIosSheetMotion } from '../hooks/useIosSheetMotion';

interface SettingsModalProps {
  theme: AppTheme;
  ttsRate: TtsRate;
  ttsVoiceUri: string;
  profileName: string;
  profileAvatar: string;
  isExportingBackup: boolean;
  practiceLogs: PracticeLog[];
  onChangeTheme: (theme: AppTheme) => void;
  onChangeTtsRate: (rate: TtsRate) => void;
  onChangeTtsVoiceUri: (voiceUri: string) => void;
  onChangeProfileName: (name: string) => void;
  onChangeProfileAvatar: (avatar: string) => void;
  onExportFullBackup: () => Promise<void>;
  onImportFullBackup: (rawJson: string) => Promise<boolean>;
  onDeletePracticeLog: (logId: string) => void;
  onNotify?: (message: string, tone?: 'success' | 'error') => void;
  onOpenSplashOverview: () => void;
  onClose: () => void;
}

const TTS_OPTIONS: { value: TtsRate; label: string }[] = [
  { value: 0.75, label: '0.75x' },
  { value: 1, label: '1.0x' },
  { value: 1.2, label: '1.2x' },
];

const VOICE_PREVIEW_SAMPLE = 'To be honest, practicing out loud makes a huge difference.';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  theme,
  ttsRate,
  ttsVoiceUri,
  profileName,
  profileAvatar,
  isExportingBackup,
  practiceLogs,
  onChangeTheme,
  onChangeTtsRate,
  onChangeTtsVoiceUri,
  onChangeProfileName,
  onChangeProfileAvatar,
  onExportFullBackup,
  onImportFullBackup,
  onDeletePracticeLog,
  onNotify,
  onOpenSplashOverview,
  onClose,
}) => {
  const [view, setView] = useState<'main' | 'logs' | 'voice'>('main');
  const [profileNameInput, setProfileNameInput] = useState(profileName);
  const [isProcessingAvatar, setIsProcessingAvatar] = useState(false);
  const [logSearch, setLogSearch] = useState('');
  const [logSourceFilter, setLogSourceFilter] = useState<'all' | 'formula_card' | 'builder'>('all');
  const [speakingLogId, setSpeakingLogId] = useState<string | null>(null);

  const [voices, setVoices] = useState<EnglishVoiceOption[]>(() => getAvailableEnglishVoices());
  const [autoVoiceName, setAutoVoiceName] = useState<string | null>(() =>
    getAutoEnglishVoiceName()
  );
  const [voiceSearch, setVoiceSearch] = useState('');
  const [voiceRegionFilter, setVoiceRegionFilter] = useState<'all' | 'US' | 'UK' | 'other'>('all');
  const [previewingVoiceKey, setPreviewingVoiceKey] = useState<string | null>(null);

  const [geminiKeyInput, setGeminiKeyInput] = useState<string>(() => getStoredGeminiApiKey());
  const [savedGeminiKey, setSavedGeminiKey] = useState<string>(() => getStoredGeminiApiKey());
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [serverAiConfigured, setServerAiConfigured] = useState<boolean>(false);

  const speechAvailable = isSpeechSupported();
  const storageInfo = useMemo(() => getStorageEngineInfo(), []);

  const [pendingRestore, setPendingRestore] = useState<{
    filename: string;
    content: string;
    summary: string;
  } | null>(null);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);

  // Sync device speech voices (Chrome/Safari load voices asynchronously)
  useEffect(() => {
    if (!speechAvailable) return;
    const sync = () => {
      setVoices(getAvailableEnglishVoices());
      setAutoVoiceName(getAutoEnglishVoiceName());
    };
    sync();
    const unsub = subscribeVoicesChanged(sync);
    const retryTimer = window.setTimeout(sync, 250);
    return () => {
      unsub();
      window.clearTimeout(retryTimer);
    };
  }, [speechAvailable]);

  useEffect(() => {
    let active = true;
    void checkServerSpeechAiStatus().then((status) => {
      if (active) setServerAiConfigured(status.configured);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setProfileNameInput(profileName);
  }, [profileName]);

  const handleSaveProfileName = () => {
    const clean = profileNameInput.trim().slice(0, 60);
    setProfileNameInput(clean);
    onChangeProfileName(clean);
    onNotify?.(clean ? 'Saved name.' : 'Cleared name.');
  };

  const handleProfileAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isProcessingAvatar) return;
    setIsProcessingAvatar(true);
    try {
      const dataUrl = await compressAvatarToOfflineDataUrl(file);
      onChangeProfileAvatar(dataUrl);
      onNotify?.('Updated photo.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to load photo.', 'error');
    } finally {
      setIsProcessingAvatar(false);
    }
  };

  const handleRemoveProfileAvatar = () => {
    onChangeProfileAvatar('');
    onNotify?.('Removed photo.');
  };

  const profileInitials = useMemo(() => {
    const clean = (profileNameInput || profileName).trim();
    if (!clean) return '';
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return `${words[0][0] ?? ''}${words[words.length - 1][0] ?? ''}`.toUpperCase();
  }, [profileNameInput, profileName]);

  const handleSaveGeminiKey = () => {
    const clean = geminiKeyInput.trim();
    setStoredGeminiApiKey(clean);
    setSavedGeminiKey(clean);
    setGeminiKeyInput(clean);
    onNotify?.(clean ? 'Saved Gemini API key.' : 'Cleared Gemini API key.');
  };

  const selectedVoiceOption = useMemo(() => {
    if (!ttsVoiceUri) return null;
    return voices.find((v) => v.voiceURI === ttsVoiceUri || v.name === ttsVoiceUri) ?? null;
  }, [voices, ttsVoiceUri]);

  const currentVoiceLabel = useMemo(() => {
    if (!ttsVoiceUri) {
      return autoVoiceName ? `Auto · ${autoVoiceName}` : 'Auto';
    }
    if (selectedVoiceOption) {
      return `${selectedVoiceOption.name} · ${selectedVoiceOption.regionLabel}`;
    }
    return ttsVoiceUri;
  }, [ttsVoiceUri, autoVoiceName, selectedVoiceOption]);

  const filteredVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    return voices.filter((v) => {
      if (voiceRegionFilter === 'US' && v.regionLabel !== 'US') return false;
      if (voiceRegionFilter === 'UK' && v.regionLabel !== 'UK') return false;
      if (
        voiceRegionFilter === 'other' &&
        (v.regionLabel === 'US' || v.regionLabel === 'UK')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.lang.toLowerCase().includes(q) ||
        v.regionLabel.toLowerCase().includes(q)
      );
    });
  }, [voices, voiceRegionFilter, voiceSearch]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return practiceLogs.filter((log) => {
      if (logSourceFilter !== 'all' && log.sourceType !== logSourceFilter) return false;
      if (!q) return true;
      return (
        log.customSentence.toLowerCase().includes(q) ||
        log.contextNote.toLowerCase().includes(q)
      );
    });
  }, [practiceLogs, logSourceFilter, logSearch]);

  useEffect(() => () => stopSpeaking(), []);

  const handleSpeakLog = (id: string, text: string) => {
    if (!text.trim()) return;
    if (speakingLogId === id) {
      stopSpeaking();
      setSpeakingLogId(null);
      return;
    }
    setPreviewingVoiceKey(null);
    speakEnglish(text, {
      onStart: () => setSpeakingLogId(id),
      onEnd: () => setSpeakingLogId((prev) => (prev === id ? null : prev)),
      onError: () => setSpeakingLogId(null),
    });
  };

  const handlePreviewVoice = (voiceUri: string, key: string) => {
    if (!speechAvailable) return;
    if (previewingVoiceKey === key) {
      stopSpeaking();
      setPreviewingVoiceKey(null);
      return;
    }
    setSpeakingLogId(null);
    speakEnglish(VOICE_PREVIEW_SAMPLE, {
      voiceUri,
      rate: ttsRate,
      onStart: () => setPreviewingVoiceKey(key),
      onEnd: () => setPreviewingVoiceKey((prev) => (prev === key ? null : prev)),
      onError: () => setPreviewingVoiceKey(null),
    });
  };

  const handleSelectVoice = (voiceUri: string) => {
    onChangeTtsVoiceUri(voiceUri);
    if (speechAvailable) {
      const key = voiceUri || '__auto__';
      setSpeakingLogId(null);
      speakEnglish(VOICE_PREVIEW_SAMPLE, {
        voiceUri,
        rate: ttsRate,
        onStart: () => setPreviewingVoiceKey(key),
        onEnd: () => setPreviewingVoiceKey((prev) => (prev === key ? null : prev)),
        onError: () => setPreviewingVoiceKey(null),
      });
    }
  };

  const handleFullBackupFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const raw = reader.result;
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const parts: string[] = [];
        if (Array.isArray(parsed.decks)) parts.push(`${parsed.decks.length} decks`);
        if (Array.isArray(parsed.tracks)) parts.push(`${parsed.tracks.length} tracks`);
        if (Array.isArray(parsed.practiceLogs)) parts.push(`${parsed.practiceLogs.length} logs`);
        setPendingRestore({
          filename: file.name,
          content: raw,
          summary: parts.length > 0 ? parts.join(' · ') : 'JSON backup ready',
        });
      } catch {
        onNotify?.('Invalid JSON file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestoreBackup = async () => {
    if (!pendingRestore || isRestoringBackup) return;
    setIsRestoringBackup(true);
    try {
      const ok = await onImportFullBackup(pendingRestore.content);
      if (ok) {
        setPendingRestore(null);
      }
    } finally {
      setIsRestoringBackup(false);
    }
  };

  const { sheetRef, backdropRef, requestClose, sheetClassName, backdropClassName } =
    useIosSheetMotion<HTMLDivElement, HTMLDivElement>({
      onClose,
      variant: 'modal',
    });

  const handleBackToMain = () => {
    stopSpeaking();
    setSpeakingLogId(null);
    setPreviewingVoiceKey(null);
    setView('main');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        view === 'logs'
          ? 'Practice Logs'
          : view === 'voice'
            ? 'Voice'
            : `${BRAND_NAME} Settings`
      }
      className="fixed inset-0 z-[60] flex items-end md:items-center justify-center md:p-4"
    >
      <div
        ref={backdropRef}
        aria-hidden="true"
        onClick={requestClose}
        className={`absolute inset-0 bg-slate-950/50 backdrop-blur-xs ${backdropClassName}`}
      />
      <div
        ref={sheetRef}
        className={`relative z-10 w-full md:max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 shadow-2xl pb-safe md:pb-0 overflow-hidden ${sheetClassName}`}
      >
        {/* Mobile iOS Drag Handle */}
        <div
          data-sheet-handle="true"
          onClick={requestClose}
          className="md:hidden pt-3 pb-1.5 flex justify-center shrink-0 cursor-pointer touch-none"
          aria-hidden="true"
        >
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div
          data-sheet-handle="true"
          className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 touch-none md:touch-auto"
        >
          {view === 'logs' || view === 'voice' ? (
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={handleBackToMain}
                title="Back"
                aria-label="Back to settings"
                className="w-8 h-8 -ml-1.5 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                  {view === 'logs' ? 'Practice Logs' : 'Voice'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 truncate">
                  {view === 'logs'
                    ? `${filteredLogs.length} logs`
                    : `${voices.length} English voices`}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 min-w-0">
              <BrandMark className="w-10 h-10 shadow-xs shrink-0" rounded="squircle" />
              <div className="min-w-0">
                <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                  {BRAND_NAME}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {BRAND_TAGLINE}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={requestClose}
            title="Close"
            aria-label="Close"
            className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {view === 'main' ? (
          <div
            key="settings-main"
            className="p-5 space-y-5 max-h-[78dvh] overflow-y-auto chunk-scroll app-flip-reveal"
          >
            {/* 0. Profile (Avatar & Display Name) */}
            <section className="pb-4 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
              <span className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Profile
              </span>

              <div className="flex items-center gap-3 min-w-0">
                <label
                  title="Change photo"
                  aria-label="Change profile photo"
                  className="relative group w-12 h-12 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  {profileAvatar ? (
                    <img
                      src={profileAvatar}
                      alt={profileName || 'Profile'}
                      className="w-full h-full object-cover"
                    />
                  ) : profileInitials ? (
                    <span className="text-sm font-extrabold tracking-tight text-slate-700 dark:text-slate-200 select-none">
                      {profileInitials}
                    </span>
                  ) : (
                    <User className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                  )}

                  <span className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    {isProcessingAvatar ? (
                      <Loader2 className="w-4 h-4 text-white animate-spin" />
                    ) : (
                      <Camera className="w-4 h-4 text-white" />
                    )}
                  </span>

                  <input
                    type="file"
                    accept="image/*"
                    disabled={isProcessingAvatar}
                    onChange={(e) => void handleProfileAvatarSelect(e)}
                    className="hidden"
                  />
                </label>

                <div className="flex-1 min-w-0 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={profileNameInput}
                    maxLength={60}
                    onChange={(e) => setProfileNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && profileNameInput.trim() !== profileName) {
                        e.preventDefault();
                        handleSaveProfileName();
                      }
                    }}
                    placeholder="Your name..."
                    aria-label="Display name"
                    className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />

                  <button
                    type="button"
                    disabled={profileNameInput.trim() === profileName}
                    onClick={handleSaveProfileName}
                    className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Save
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="h-8 md:h-7 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer">
                  {isProcessingAvatar ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  )}
                  <span>{profileAvatar ? 'Change Photo' : 'Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isProcessingAvatar}
                    onChange={(e) => void handleProfileAvatarSelect(e)}
                    className="hidden"
                  />
                </label>

                {profileAvatar && (
                  <button
                    type="button"
                    onClick={handleRemoveProfileAvatar}
                    title="Remove photo"
                    aria-label="Remove photo"
                    className="h-8 md:h-7 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>
            </section>

            {/* 1. Theme (Light / Dark) */}
            <section className="space-y-2">
              <span className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Theme
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => onChangeTheme('light')}
                  title="Light"
                  aria-label="Light theme"
                  className={`h-9 inline-flex items-center justify-center px-3 rounded-lg transition-colors cursor-pointer ${theme === 'light'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  <Sun className="w-4 h-4 text-amber-500" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme('dark')}
                  title="Dark"
                  aria-label="Dark theme"
                  className={`h-9 inline-flex items-center justify-center px-3 rounded-lg transition-colors cursor-pointer ${theme === 'dark'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                >
                  <Moon className="w-4 h-4 text-indigo-400" />
                </button>
              </div>
            </section>

            {/* 2. Global TTS Speed & Voice */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Speech</span>
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                  {ttsRate === 1 ? '1.0x' : `${ttsRate}x`}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {TTS_OPTIONS.map((opt) => {
                  const active = ttsRate === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeTtsRate(opt.value)}
                      className={`h-9 flex items-center justify-center px-2 rounded-lg transition-colors cursor-pointer ${active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      <span className="text-xs font-bold tabular-nums leading-none">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Voice Selector Row */}
              {speechAvailable && (
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between gap-2 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setView('voice')}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <Mic className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                        Voice
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {currentVoiceLabel}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePreviewVoice(ttsVoiceUri, '__current__')}
                      title="Preview voice"
                      aria-label="Preview current voice"
                      className={`w-8 h-8 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${previewingVoiceKey === '__current__'
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setView('voice')}
                      aria-label="Choose voice"
                      className="w-8 h-8 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* 3. AI Voice Coach (Gemini API Key) */}
            <section className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>AI Coach</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${serverAiConfigured
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : savedGeminiKey
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                >
                  {serverAiConfigured
                    ? 'Server .env'
                    : savedGeminiKey
                      ? 'Device key'
                      : 'Not set'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <input
                    type={showGeminiKey ? 'text' : 'password'}
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    placeholder="Gemini API key (for Safari / iPhone)"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full h-9 pl-3 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGeminiKey((prev) => !prev)}
                    aria-label={showGeminiKey ? 'Hide key' : 'Show key'}
                    className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {showGeminiKey ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={geminiKeyInput.trim() === savedGeminiKey}
                  onClick={handleSaveGeminiKey}
                  className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  Save
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Uses <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">GEMINI_API_KEY</code> in <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">.env</code> first; device key is used as fallback.
              </p>
            </section>

            {/* 4. Full Backup & Full Restore */}
            <section className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Backup &amp; Restore</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
                    storageInfo.engine === 'ios-sqlite' || storageInfo.engine === 'native-sqlite'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {storageInfo.engine === 'ios-sqlite'
                    ? `iOS SQLite · v${storageInfo.schemaVersion}`
                    : storageInfo.engine === 'native-sqlite'
                      ? `SQLite · v${storageInfo.schemaVersion}`
                      : 'Web IndexedDB'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {storageInfo.icloudBackupEligible
                  ? `Stored natively in ${storageInfo.location}/${storageInfo.dbName} (iCloud Device Backup enabled).`
                  : 'Browser test mode (IndexedDB). When built to iPhone via Xcode, data automatically uses persistent iOS Native SQLite.'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isExportingBackup}
                  onClick={() => void onExportFullBackup()}
                  title={isExportingBackup ? 'Exporting...' : 'Backup'}
                  aria-label={isExportingBackup ? 'Exporting backup' : 'Backup'}
                  className="h-9 inline-flex items-center justify-center px-3 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <Download className={`w-4 h-4 shrink-0 ${isExportingBackup ? 'animate-pulse' : ''}`} />
                </button>

                <label
                  title="Restore"
                  aria-label="Restore"
                  className="h-9 inline-flex items-center justify-center px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFullBackupFileSelect}
                    className="hidden"
                  />
                </label>
              </div>

              {pendingRestore && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5 app-flip-reveal">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {pendingRestore.filename}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {pendingRestore.summary} · Replace current data?
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isRestoringBackup}
                      onClick={() => setPendingRestore(null)}
                      className="h-8 px-3 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isRestoringBackup}
                      onClick={() => void handleConfirmRestoreBackup()}
                      className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isRestoringBackup ? 'Restoring...' : 'Confirm'}</span>
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* 4. Quick Shortcuts */}
            <section className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <span className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Shortcuts
              </span>

              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setView('logs')}
                  className="w-full h-11 px-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 min-w-0">
                    <NotebookText className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">Practice Logs</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-semibold tabular-nums text-slate-400 dark:text-slate-500">
                      {practiceLogs.length}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSplashOverview();
                  }}
                  className="w-full h-11 px-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 min-w-0">
                    <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="truncate">Splash Overview</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </section>
          </div>
        ) : view === 'voice' ? (
          <div
            key="settings-voice"
            className="flex flex-col max-h-[78dvh] app-flip-reveal"
          >
            {/* Search & Accent Filter */}
            <div className="px-5 pt-4 pb-3 space-y-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={voiceSearch}
                  onChange={(e) => setVoiceSearch(e.target.value)}
                  placeholder="Search voice..."
                  className="w-full h-9 pl-8 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                {voiceSearch && (
                  <button
                    type="button"
                    onClick={() => setVoiceSearch('')}
                    aria-label="Clear search"
                    className="w-6 h-6 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'US', label: 'US' },
                    { id: 'UK', label: 'UK' },
                    { id: 'other', label: 'Other' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVoiceRegionFilter(opt.id)}
                    className={`h-7 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${voiceRegionFilter === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Voice List */}
            <div className="flex-1 overflow-y-auto chunk-scroll px-5 py-3 space-y-2">
              {/* Auto Option */}
              {!voiceSearch.trim() && voiceRegionFilter === 'all' && (
                <div
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-colors ${!ttsVoiceUri
                      ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800'
                      : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:bg-slate-100/70 dark:hover:bg-slate-800'
                    }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectVoice('')}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        Auto
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                        Best
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {autoVoiceName ? `Default · ${autoVoiceName}` : 'System best English voice'}
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePreviewVoice('', '__auto__')}
                      title="Test"
                      aria-label="Test Auto voice"
                      className={`w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg md:rounded-md transition-colors cursor-pointer ${previewingVoiceKey === '__auto__'
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : 'text-slate-400 hover:bg-white dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white'
                        }`}
                    >
                      <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    </button>
                    {!ttsVoiceUri && (
                      <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    )}
                  </div>
                </div>
              )}

              {filteredVoices.length === 0 ? (
                <div className="py-8 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                  {voices.length === 0
                    ? 'No English voices found on this browser.'
                    : 'No matching voices.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                  {filteredVoices.map((voice) => {
                    const isActive =
                      Boolean(ttsVoiceUri) &&
                      (ttsVoiceUri === voice.voiceURI || ttsVoiceUri === voice.name);
                    const isPreviewing = previewingVoiceKey === voice.voiceURI;

                    return (
                      <div
                        key={voice.voiceURI}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${isActive
                            ? 'bg-blue-50/60 dark:bg-blue-950/35'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectVoice(voice.voiceURI)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {voice.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                              {voice.regionLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {voice.lang}
                            {voice.localService ? ' · Offline' : ' · Cloud'}
                            {voice.isRecommended ? ' · Recommended' : ''}
                          </p>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handlePreviewVoice(voice.voiceURI, voice.voiceURI)}
                            title={`Test ${voice.name}`}
                            aria-label={`Test ${voice.name}`}
                            className={`w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg md:rounded-md transition-colors cursor-pointer ${isPreviewing
                                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white'
                              }`}
                          >
                            <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                          </button>
                          <div className="w-4 flex items-center justify-center shrink-0">
                            {isActive && (
                              <Check className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div
            key="settings-logs"
            className="flex flex-col max-h-[78dvh] app-flip-reveal"
          >
            {/* Search & Source Filter */}
            <div className="px-5 pt-4 pb-3 space-y-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Search logs..."
                  className="w-full h-9 pl-8 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                {logSearch && (
                  <button
                    type="button"
                    onClick={() => setLogSearch('')}
                    aria-label="Clear search"
                    className="w-6 h-6 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'formula_card', label: 'Tracks' },
                    { id: 'builder', label: 'Builder' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLogSourceFilter(opt.id)}
                    className={`h-7 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${logSourceFilter === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Logs List */}
            <div className="flex-1 overflow-y-auto chunk-scroll px-5 py-3">
              {filteredLogs.length === 0 ? (
                <div className="py-8 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                  {practiceLogs.length === 0 ? 'No practice logs yet.' : 'No matching logs.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredLogs.map((log) => (
                    <div
                      key={log.id}
                      className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-2.5 min-w-0"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 break-words">
                          {log.customSentence}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate tabular-nums">
                          {log.sourceType === 'builder' ? 'Builder' : 'Tracks'}
                          {log.contextNote ? ` · ${log.contextNote}` : ''}
                          {' · '}
                          {new Date(log.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {speechAvailable && (
                          <button
                            type="button"
                            onClick={() => handleSpeakLog(log.id, log.customSentence)}
                            title="Listen"
                            aria-label="Listen"
                            className={`w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg md:rounded-md transition-colors cursor-pointer ${speakingLogId === log.id
                                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white'
                              }`}
                          >
                            <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeletePracticeLog(log.id)}
                          title="Delete"
                          aria-label="Delete"
                          className="w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
