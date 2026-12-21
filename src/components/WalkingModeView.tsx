import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Volume2,
} from 'lucide-react';
import type { MindmapDeck } from '../types/kkkkk';
import {
  ActColorTheme,
  MASTERY_META,
  MasteryLevel,
  PresentationTrack,
  TtsRate,
} from '../types/presentation';
import {
  getGlobalSpeechRate,
  isSpeechSupported,
  speakEnglish,
  stopSpeaking,
  unlockIosAudio,
} from '../utils/speech';
import { MnemonicVisual } from './MnemonicVisual';
import { renderHighlightedTemplate } from './TrackCardDrawer';

interface WalkingModeViewProps {
  tracks: PresentationTrack[];
  initialTrackId: string;
  decks: MindmapDeck[];
  activeDeckId: string;
  ttsRate?: TtsRate;
  onRateMastery: (cardId: string, level: MasteryLevel) => void;
}

interface UnifiedFlashcard {
  id: string;
  kind: 'presentation' | 'mindmap';
  kicker: string;
  title: string;
  icon: string;
  imageUrl?: string;
  intentTag?: string;
  colorTheme: ActColorTheme;
  frontPrompt: string;
  frontSubPrompt: string;
  frontBeats?: [string, string, string];
  backPrimary: string;
  backSecondaryLabel: string;
  backSecondary: string;
  backAltLabel?: string;
  backAlt?: string;
  masteryLevel?: MasteryLevel;
}

const PAUSE_OPTIONS: { value: 2 | 2.5 | 3; label: string }[] = [
  { value: 2, label: '2.0s' },
  { value: 2.5, label: '2.5s' },
  { value: 3, label: '3.0s' },
];

export const WalkingModeView: React.FC<WalkingModeViewProps> = ({
  tracks,
  initialTrackId,
  decks,
  activeDeckId,
  ttsRate,
  onRateMastery,
}) => {
  const [sourceKind, setSourceKind] = useState<'mindmap' | 'presentation'>('mindmap');
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    initialTrackId || tracks[0]?.id || ''
  );
  const [selectedActFilter, setSelectedActFilter] = useState<string>('all');
  const [selectedDeckId, setSelectedDeckId] = useState<string>(activeDeckId || decks[0]?.id || '');

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  // GPU-composited touch swipe refs (zero React re-renders during drag)
  const cardRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    locked: 'h' | 'v' | null;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const swipeTimerRef = useRef<number | null>(null);
  const swipeRafRef = useRef<number | null>(null);

  // Auto-Play Walkthrough state
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [pauseSeconds, setPauseSeconds] = useState<2 | 2.5 | 3>(2.5);
  const [autoPlayPhase, setAutoPlayPhase] = useState<'idle' | 'speaking' | 'shadowing'>('idle');
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const pauseTimerRef = useRef<number | null>(null);
  const autoPlayRunIdRef = useRef(0);
  const wakeLockSentinelRef = useRef<{ release: () => Promise<void> } | null>(null);

  const effectiveRate: TtsRate = ttsRate ?? getGlobalSpeechRate();
  const speechAvailable = isSpeechSupported();

  useEffect(() => {
    if (initialTrackId && tracks.some((t) => t.id === initialTrackId)) {
      setSelectedTrackId(initialTrackId);
    }
  }, [initialTrackId, tracks]);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === selectedTrackId) ?? tracks[0] ?? null,
    [tracks, selectedTrackId]
  );

  const currentDeck = useMemo(
    () => decks.find((d) => d.id === selectedDeckId) ?? decks[0] ?? null,
    [decks, selectedDeckId]
  );

  const cards = useMemo<UnifiedFlashcard[]>(() => {
    if (sourceKind === 'presentation') {
      if (!currentTrack) return [];
      const acts =
        selectedActFilter === 'all'
          ? currentTrack.acts
          : currentTrack.acts.filter((a) => a.id === selectedActFilter);
      const list: UnifiedFlashcard[] = [];
      for (const act of acts) {
        for (const card of act.cards) {
          const split = (card.rhythmBeat || '').split('|').map((s) => s.trim());
          const hasBeats = Boolean(card.openerText || card.coreText || card.closerText || split.length >= 2);
          const frontBeats: [string, string, string] | undefined = hasBeats
            ? [
                card.openerText || split[0] || '',
                card.coreText || split[1] || '',
                card.closerText || split[2] || '',
              ]
            : undefined;

          list.push({
            id: card.id,
            kind: 'presentation',
            kicker: `${act.title} · ${card.intentTag}`,
            title: card.intentTag,
            icon: card.icon,
            imageUrl: card.imageUrl || act.illustrationSvg,
            intentTag: card.intentTag,
            colorTheme: act.colorTheme,
            frontPrompt: card.rhythmBeat || card.fullTemplate,
            frontSubPrompt: '',
            frontBeats,
            backPrimary: card.fullTemplate,
            backSecondaryLabel: 'Example',
            backSecondary: card.exampleAcademic,
            masteryLevel: card.masteryLevel,
          });
        }
      }
      return list;
    }

    if (!currentDeck) return [];
    const colorMap: Record<string, ActColorTheme> = {
      blue: 'blue',
      orange: 'amber',
      green: 'emerald',
      purple: 'indigo',
    };
    const list: UnifiedFlashcard[] = [];
    for (const branch of currentDeck.branches) {
      for (const leaf of branch.leaves) {
        list.push({
          id: `${currentDeck.id}::${leaf.id}`,
          kind: 'mindmap',
          kicker: `${currentDeck.word} · ${branch.title}`,
          title: leaf.meaning,
          icon: leaf.icon,
          colorTheme: colorMap[branch.color] ?? 'blue',
          frontPrompt: leaf.meaning,
          frontSubPrompt: leaf.note || '',
          backPrimary: leaf.phrase,
          backSecondaryLabel: 'Example',
          backSecondary: leaf.sampleExamples[0]?.sentence || '',
          backAltLabel: leaf.userExamples[0] ? 'My Note' : undefined,
          backAlt: leaf.userExamples[0]?.text,
        });
      }
    }
    return list;
  }, [sourceKind, currentTrack, selectedActFilter, currentDeck]);

  const safeIndex = cards.length > 0 ? Math.min(currentIndex, cards.length - 1) : 0;
  const activeCard = cards[safeIndex] ?? null;
  const progressPercent = cards.length > 0 ? Math.round(((safeIndex + 1) / cards.length) * 100) : 0;

  const stopAutoPlay = useCallback(() => {
    autoPlayRunIdRef.current += 1;
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    stopSpeaking();
    setSpeakingKey(null);
    setIsAutoPlaying(false);
    setAutoPlayPhase('idle');
  }, []);

  // Reset card index when deck/track/filter changes
  useEffect(() => {
    stopAutoPlay();
    setCurrentIndex(0);
    setIsFlipped(false);
  }, [sourceKind, selectedTrackId, selectedActFilter, selectedDeckId, stopAutoPlay]);

  useEffect(() => () => stopAutoPlay(), [stopAutoPlay]);

  const goPrev = useCallback(() => {
    if (cards.length === 0) return;
    stopAutoPlay();
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length);
  }, [cards.length, stopAutoPlay]);

  const goNext = useCallback(() => {
    if (cards.length === 0) return;
    stopAutoPlay();
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % cards.length);
  }, [cards.length, stopAutoPlay]);

  const clearSwipeAnim = useCallback(() => {
    if (swipeTimerRef.current !== null) {
      window.clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = null;
    }
    if (swipeRafRef.current !== null) {
      window.cancelAnimationFrame(swipeRafRef.current);
      swipeRafRef.current = null;
    }
  }, []);

  useEffect(() => () => clearSwipeAnim(), [clearSwipeAnim]);

  const resetCardTransform = useCallback((animated: boolean) => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transition = animated
      ? 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out'
      : 'none';
    el.style.transform = 'translate3d(0, 0, 0)';
    el.style.opacity = '1';
  }, []);

  const animateCardSwitch = useCallback(
    (direction: 'next' | 'prev') => {
      const el = cardRef.current;
      const step = direction === 'next' ? goNext : goPrev;
      if (!el || cards.length <= 1) {
        resetCardTransform(true);
        step();
        return;
      }

      clearSwipeAnim();
      const exitX = direction === 'next' ? '-105%' : '105%';
      const exitRot = direction === 'next' ? -4 : 4;
      const enterX = direction === 'next' ? '26%' : '-26%';

      el.style.transition =
        'transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease-out';
      el.style.transform = `translate3d(${exitX}, 0, 0) rotate(${exitRot}deg)`;
      el.style.opacity = '0';

      swipeTimerRef.current = window.setTimeout(() => {
        swipeTimerRef.current = null;
        step();

        const node = cardRef.current;
        if (!node) return;
        node.style.transition = 'none';
        node.style.transform = `translate3d(${enterX}, 0, 0) scale(0.98)`;
        node.style.opacity = '0';

        swipeRafRef.current = window.requestAnimationFrame(() => {
          swipeRafRef.current = window.requestAnimationFrame(() => {
            swipeRafRef.current = null;
            const current = cardRef.current;
            if (!current) return;
            current.style.transition =
              'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out';
            current.style.transform = 'translate3d(0, 0, 0) scale(1)';
            current.style.opacity = '1';
          });
        });
      }, 155);
    },
    [cards.length, clearSwipeAnim, goNext, goPrev, resetCardTransform]
  );

  const handleCardTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    clearSwipeAnim();
    const el = cardRef.current;
    if (el) {
      el.style.transition = 'none';
    }
    const t = e.touches[0];
    touchStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      time: performance.now(),
      locked: null,
    };
    suppressNextClickRef.current = false;
  };

  const handleCardTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    if (!start || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      start.locked = Math.abs(dx) > Math.abs(dy) * 1.1 ? 'h' : 'v';
    }

    if (start.locked === 'h') {
      suppressNextClickRef.current = true;
      const el = cardRef.current;
      if (!el) return;
      const damped =
        Math.abs(dx) <= 180
          ? dx * 0.92
          : Math.sign(dx) * (180 * 0.92 + (Math.abs(dx) - 180) * 0.35);
      const rot = Math.max(-5, Math.min(5, damped * 0.02));
      const opacity = Math.max(0.55, 1 - Math.abs(damped) / 420);
      el.style.transition = 'none';
      el.style.transform = `translate3d(${damped}px, 0, 0) rotate(${rot}deg)`;
      el.style.opacity = String(opacity);
    }
  };

  const handleCardTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;

    if (start.locked === 'h') {
      const endTouch = e.changedTouches[0];
      const dx = endTouch ? endTouch.clientX - start.x : 0;
      const dt = Math.max(1, performance.now() - start.time);
      const velocity = dx / dt;

      if (dx <= -56 || (velocity <= -0.35 && dx <= -20)) {
        animateCardSwitch('next');
      } else if (dx >= 56 || (velocity >= 0.35 && dx >= 20)) {
        animateCardSwitch('prev');
      } else {
        resetCardTransform(true);
      }

      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 80);
    } else {
      resetCardTransform(false);
    }
  };

  const handleCardTouchCancel = () => {
    touchStartRef.current = null;
    suppressNextClickRef.current = false;
    resetCardTransform(true);
  };

  // Keyboard shortcuts: Space to flip, Left/Right arrows to navigate
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev]);

  const buildSpeechScriptForCard = useCallback((card: UnifiedFlashcard): string => {
    return card.backSecondary || card.backAlt || card.backPrimary;
  }, []);

  const releaseWakeLock = useCallback(() => {
    const sentinel = wakeLockSentinelRef.current;
    wakeLockSentinelRef.current = null;
    setWakeLockActive(false);
    if (sentinel) {
      void sentinel.release().catch(() => {});
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    try {
      const nav = navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      };
      if (!nav.wakeLock?.request) return;
      if (wakeLockSentinelRef.current) return;
      const sentinel = await nav.wakeLock.request('screen');
      wakeLockSentinelRef.current = sentinel;
      setWakeLockActive(true);
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  // Re-acquire wake lock when returning to foreground during Auto-Play
  useEffect(() => {
    if (!isAutoPlaying) {
      releaseWakeLock();
      return;
    }
    void requestWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && isAutoPlaying) {
        void requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      releaseWakeLock();
    };
  }, [isAutoPlaying, requestWakeLock, releaseWakeLock]);

  // Auto-Play Walkthrough loop (iOS-safe with fallback timeout inside ttsService)
  useEffect(() => {
    if (!isAutoPlaying || !activeCard || !speechAvailable) return;
    const runId = ++autoPlayRunIdRef.current;
    setIsFlipped(true);
    setAutoPlayPhase('speaking');

    const scheduleNext = () => {
      if (autoPlayRunIdRef.current !== runId) return;
      setAutoPlayPhase('shadowing');
      pauseTimerRef.current = window.setTimeout(() => {
        if (autoPlayRunIdRef.current !== runId) return;
        setCurrentIndex((prev) => (prev + 1) % cards.length);
      }, pauseSeconds * 1000);
    };

    const script = buildSpeechScriptForCard(activeCard);
    const started = speakEnglish(script, {
      rate: effectiveRate,
      enableSafetyTimeout: true,
      onEnd: scheduleNext,
      onError: scheduleNext,
    });
    if (!started) {
      scheduleNext();
    }

    return () => {
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
    };
  }, [
    isAutoPlaying,
    safeIndex,
    activeCard,
    cards.length,
    pauseSeconds,
    effectiveRate,
    speechAvailable,
    buildSpeechScriptForCard,
  ]);

  const handleToggleAutoPlay = () => {
    unlockIosAudio();
    if (isAutoPlaying) {
      stopAutoPlay();
      releaseWakeLock();
    } else if (cards.length > 0) {
      void requestWakeLock();
      setIsAutoPlaying(true);
    }
  };

  const handleSpeakSegment = (e: React.MouseEvent, key: string, text: string) => {
    e.stopPropagation();
    const cleaned = text.trim();
    if (!cleaned) return;
    unlockIosAudio();
    if (isAutoPlaying) {
      stopAutoPlay();
      releaseWakeLock();
    }
    if (speakingKey === key) {
      stopSpeaking();
      setSpeakingKey(null);
      return;
    }
    speakEnglish(cleaned, {
      rate: effectiveRate,
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey((prev) => (prev === key ? null : prev)),
      onError: () => setSpeakingKey(null),
    });
  };

  return (
    <>
      {/* Sticky 2-Row Walk Header (Pattern B — mirrors Mindmap, Track & Builder) */}
      <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/80 shrink-0 z-10">
        {/* Row 1: Source Switcher Only (Mindmaps / Tracks) + Desktop Progress */}
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2.5">
          <div
            role="tablist"
            aria-label="Walk source"
            className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sourceKind === 'mindmap'}
              onClick={() => setSourceKind('mindmap')}
              className={`h-9 md:h-8 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sourceKind === 'mindmap'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Mindmaps
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceKind === 'presentation'}
              onClick={() => setSourceKind('presentation')}
              className={`h-9 md:h-8 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sourceKind === 'presentation'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Tracks
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0 min-w-[140px] justify-end">
            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Card progress"
              className="w-24 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
            >
              <div
                style={{ width: `${progressPercent}%` }}
                className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-300"
              />
            </div>
            <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {cards.length > 0 ? `${safeIndex + 1}/${cards.length}` : '0/0'}
            </span>
          </div>
        </div>

        {/* Row 2: Filter Selects & Shadowing Pause */}
        <div className="border-t border-slate-100 dark:border-slate-800/80">
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {sourceKind === 'presentation' ? (
                <>
                  <select
                    aria-label="Track"
                    value={currentTrack?.id ?? ''}
                    onChange={(e) => {
                      setSelectedTrackId(e.target.value);
                      setSelectedActFilter('all');
                    }}
                    className="h-9 md:h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-200 min-w-0 flex-1 sm:flex-none sm:max-w-[230px] truncate focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  {currentTrack && (
                    <select
                      aria-label="Act"
                      value={selectedActFilter}
                      onChange={(e) => setSelectedActFilter(e.target.value)}
                      className="h-9 md:h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-300 min-w-0 flex-1 sm:flex-none sm:max-w-[180px] truncate focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    >
                      <option value="all">All Actions</option>
                      {currentTrack.acts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                  )}
                </>
              ) : (
                <div className="relative inline-flex items-center max-w-[170px] sm:max-w-[200px]">
                  <select
                    aria-label="Verb"
                    value={currentDeck?.id ?? ''}
                    onChange={(e) => setSelectedDeckId(e.target.value)}
                    className="appearance-none h-9 md:h-8 w-auto min-w-[88px] max-w-full pl-3 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-200 truncate cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    {decks.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.word}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2.5 w-3.5 h-3.5 text-slate-400 dark:text-slate-500"
                  />
                </div>
              )}
            </div>

            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
              {PAUSE_OPTIONS.map((opt) => {
                const active = pauseSeconds === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPauseSeconds(opt.value)}
                    title={`Shadowing pause ${opt.label}`}
                    className={`h-8 md:h-7 px-2.5 md:px-2 rounded-md text-[11px] font-semibold tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Main Distraction-Free Flashcard Stage */}
      <main className="flex-1 overflow-y-auto chunk-scroll bg-transparent flex flex-col">
        <div
          key={sourceKind}
          className="max-w-3xl w-full mx-auto px-4 sm:px-6 pt-4 sm:py-6 pb-safe-nav md:pb-8 flex-1 flex flex-col justify-center gap-4 app-view-enter"
        >
          {!activeCard ? (
            <div className="py-12 px-6 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-dashed border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
              No cards yet.
            </div>
          ) : (
            <>
              {/* Mobile Progress & Live Auto-Play Status */}
              <div className="space-y-2 px-0.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <span className="tabular-nums font-semibold px-2.5 py-0.5 rounded-full bg-white/75 dark:bg-slate-900/75 backdrop-blur-md border border-slate-200/70 dark:border-slate-800/80">
                    {safeIndex + 1} / {cards.length}
                  </span>
                  {isAutoPlaying && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800 text-[11px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                      {autoPlayPhase === 'speaking'
                        ? 'Speaking...'
                        : `Shadowing ${pauseSeconds}s`}
                    </span>
                  )}
                </div>

                <div
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Card progress"
                  className="md:hidden w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                >
                  <div
                    style={{ width: `${progressPercent}%` }}
                    className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
                  />
                </div>
              </div>

              {/* Interactive Flip Card (Tap to Flip · Swipe Left/Right to Switch) */}
              <div className="overflow-hidden -mx-1 px-1 py-0.5">
                <div
                  ref={cardRef}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (suppressNextClickRef.current) return;
                    setIsFlipped((prev) => !prev);
                  }}
                  onTouchStart={handleCardTouchStart}
                  onTouchMove={handleCardTouchMove}
                  onTouchEnd={handleCardTouchEnd}
                  onTouchCancel={handleCardTouchCancel}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setIsFlipped((prev) => !prev);
                    }
                  }}
                  className="w-full min-w-0 min-h-[260px] sm:min-h-[300px] rounded-2xl bg-white/85 dark:bg-slate-900/82 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-sm p-5 sm:p-7 flex flex-col items-center justify-center text-center overflow-hidden touch-pan-y will-change-transform cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                >
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3.5 max-w-full break-words">
                    {activeCard.kicker}
                  </span>

                  {!isFlipped ? (
                    <div
                      key="card-front"
                      className="flex flex-col items-center gap-4 w-full max-w-xl min-w-0 app-flip-reveal"
                    >
                      {activeCard.kind === 'presentation' ? (
                        <MnemonicVisual
                          imageUrl={activeCard.imageUrl}
                          intentTag={activeCard.intentTag}
                          colorTheme={activeCard.colorTheme}
                          alt={activeCard.title}
                          size="md"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-3xl shrink-0">
                          {activeCard.icon}
                        </div>
                      )}

                      {activeCard.frontBeats ? (
                        <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-full">
                          {[
                            {
                              text: activeCard.frontBeats[0],
                              cls: 'bg-violet-50 dark:bg-violet-950/60 text-violet-800 dark:text-violet-200 border-violet-200/80 dark:border-violet-800',
                            },
                            {
                              text: activeCard.frontBeats[1],
                              cls: 'bg-orange-100/90 dark:bg-orange-950/70 text-orange-900 dark:text-orange-200 border-orange-300/80 dark:border-orange-800',
                            },
                            {
                              text: activeCard.frontBeats[2],
                              cls: 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border-teal-200/80 dark:border-teal-800',
                            },
                          ]
                            .filter((b) => b.text)
                            .map((beat, idx, arr) => (
                              <React.Fragment key={idx}>
                                <span
                                  className={`px-2 py-1 rounded-lg border text-xs sm:text-[13.5px] font-semibold leading-snug break-words ${beat.cls}`}
                                >
                                  {beat.text}
                                </span>
                                {idx < arr.length - 1 && (
                                  <span
                                    aria-hidden="true"
                                    className="text-slate-300 dark:text-slate-600 font-bold text-xs"
                                  >
                                    /
                                  </span>
                                )}
                              </React.Fragment>
                            ))}
                        </div>
                      ) : (
                        <div className="space-y-1.5 w-full min-w-0">
                          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug break-words">
                            {activeCard.frontPrompt}
                          </h2>
                          {activeCard.frontSubPrompt && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                              {activeCard.frontSubPrompt}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      key="card-back"
                      className="w-full max-w-2xl space-y-4 text-left app-flip-reveal"
                    >
                      <div className="flex items-start justify-between gap-3 min-w-0">
                        <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-snug min-w-0 flex-1 break-words">
                          <span className="mr-1.5" aria-hidden="true">
                            {activeCard.icon}
                          </span>
                          {activeCard.kind === 'presentation'
                            ? renderHighlightedTemplate(activeCard.backPrimary)
                            : activeCard.backPrimary}
                        </h2>

                        {speechAvailable && activeCard.backPrimary && (
                          <button
                            type="button"
                            onClick={(e) => handleSpeakSegment(e, 'primary', activeCard.backPrimary)}
                            title="Listen"
                            aria-label="Listen"
                            className={`w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                              speakingKey === 'primary'
                                ? 'bg-slate-900 dark:bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {activeCard.backSecondary && (
                        <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-start justify-between gap-2.5 min-w-0">
                          <div className="space-y-1 min-w-0 flex-1">
                            <span className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              {activeCard.backSecondaryLabel}
                            </span>
                            <p className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 break-words">
                              {activeCard.backSecondary}
                            </p>
                          </div>
                          {speechAvailable && (
                            <button
                              type="button"
                              onClick={(e) =>
                                handleSpeakSegment(e, 'secondary', activeCard.backSecondary)
                              }
                              title="Listen"
                              aria-label={`Listen to ${activeCard.backSecondaryLabel}`}
                              className={`w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                                speakingKey === 'secondary'
                                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}

                      {activeCard.backAlt && activeCard.backAltLabel && (
                        <div className="p-3.5 rounded-xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-2.5 min-w-0">
                          <div className="space-y-1 min-w-0 flex-1">
                            <span className="block text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              {activeCard.backAltLabel}
                            </span>
                            <p className="text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-300 break-words">
                              {activeCard.backAlt}
                            </p>
                          </div>
                          {speechAvailable && (
                            <button
                              type="button"
                              onClick={(e) => handleSpeakSegment(e, 'alt', activeCard.backAlt!)}
                              title="Listen"
                              aria-label={`Listen to ${activeCard.backAltLabel}`}
                              className={`w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                                speakingKey === 'alt'
                                  ? 'bg-slate-900 dark:bg-blue-600 text-white'
                                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}

                      {activeCard.kind === 'presentation' && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="pt-2 border-t border-slate-100 dark:border-slate-800"
                        >
                          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                            {([0, 1, 2] as MasteryLevel[]).map((lvl) => {
                              const isCurrent = activeCard.masteryLevel === lvl;
                              const meta = MASTERY_META[lvl];
                              return (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() => onRateMastery(activeCard.id, lvl)}
                                  className={`h-8 inline-flex items-center justify-center gap-1 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                    isCurrent
                                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                  }`}
                                >
                                  {isCurrent && (
                                    <Check
                                      className={`w-3.5 h-3.5 stroke-[2.5] shrink-0 ${
                                        lvl === 2
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : lvl === 1
                                            ? 'text-amber-600 dark:text-amber-400'
                                            : 'text-slate-600 dark:text-slate-300'
                                      }`}
                                    />
                                  )}
                                  <span className="truncate">{meta.shortLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Thumb-Friendly Outdoor Control Dock */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => animateCardSwitch('prev')}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.98] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>

                <button
                  type="button"
                  disabled={!speechAvailable || cards.length === 0}
                  onClick={handleToggleAutoPlay}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer disabled:opacity-40 ${
                    isAutoPlaying
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white'
                  }`}
                >
                  {isAutoPlaying ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" />
                      <span className="truncate">Stop{wakeLockActive ? ' · Awake' : ''}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 shrink-0" />
                      <span>Auto-Play</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => animateCardSwitch('next')}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.98] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-all cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
};
