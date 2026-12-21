import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Database, ListOrdered, Upload, Volume2 } from 'lucide-react';
import {
  ACT_THEME_STYLES,
  FormulaCard,
  MASTERY_META,
  MasteryLevel,
  PracticeLog,
  PresentationAct,
  PresentationTrack,
} from '../types/presentation';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';
import { MnemonicVisual } from './MnemonicVisual';
import { renderHighlightedTemplate, TrackCardDrawer } from './TrackCardDrawer';

interface FourActFlowViewProps {
  tracks: PresentationTrack[];
  activeTrackId: string;
  practiceLogs: PracticeLog[];
  onSelectTrack: (trackId: string) => void;
  onRateMastery: (cardId: string, level: MasteryLevel) => void;
  onAddPracticeLog: (payload: {
    cardId: string;
    sourceType: 'formula_card';
    customSentence: string;
    contextNote: string;
  }) => Promise<boolean>;
  onDeletePracticeLog: (logId: string) => void;
  onLaunchWalkingMode: (trackId: string) => void;
  onOpenSettings?: () => void;
  onOpenTrackImport?: () => void;
  onOpenData?: () => void;
}

export const FourActFlowView: React.FC<FourActFlowViewProps> = ({
  tracks,
  activeTrackId,
  practiceLogs,
  onSelectTrack,
  onRateMastery,
  onAddPracticeLog,
  onDeletePracticeLog,
  onOpenSettings,
  onOpenTrackImport,
  onOpenData,
}) => {
  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === activeTrackId) ?? tracks[0] ?? null,
    [tracks, activeTrackId]
  );

  const [openActId, setOpenActId] = useState<string | null>(activeTrack?.acts[0]?.id ?? null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const speechAvailable = isSpeechSupported();

  // Default to focusing Act 1 when switching tracks; close stale card drawer & align active track tab
  useEffect(() => {
    if (!activeTrack) return;
    setOpenActId(activeTrack.acts[0]?.id ?? null);
    setSelectedCardId(null);
    stopSpeaking();
    setSpeakingId(null);

    const container = tabListRef.current;
    const activeBtn = tabButtonRefs.current[activeTrack.id];
    if (container && activeBtn) {
      const targetLeft =
        activeBtn.offsetWidth >= container.clientWidth
          ? activeBtn.offsetLeft - 4
          : activeBtn.offsetLeft - (container.clientWidth - activeBtn.offsetWidth) / 2;
      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      container.scrollTo({
        left: Math.max(0, Math.min(targetLeft, maxScroll)),
        behavior: 'smooth',
      });
    }
  }, [activeTrack?.id]);

  useEffect(() => () => stopSpeaking(), []);

  const logsByCard = useMemo(() => {
    const map = new Map<string, PracticeLog[]>();
    for (const log of practiceLogs) {
      if (!log.cardId) continue;
      const list = map.get(log.cardId) ?? [];
      list.push(log);
      map.set(log.cardId, list);
    }
    return map;
  }, [practiceLogs]);

  const trackStats = useMemo(() => {
    if (!activeTrack) {
      return { total: 0, mastered: 0, familiar: 0, unmastered: 0, reviews: 0, percent: 0 };
    }
    let total = 0;
    let mastered = 0;
    let familiar = 0;
    let reviews = 0;
    for (const act of activeTrack.acts) {
      for (const c of act.cards) {
        total += 1;
        reviews += c.reviewCount;
        if (c.masteryLevel === 2) mastered += 1;
        else if (c.masteryLevel === 1) familiar += 1;
      }
    }
    const percent = total > 0 ? Math.round(((mastered + familiar * 0.5) / total) * 100) : 0;
    return {
      total,
      mastered,
      familiar,
      unmastered: total - mastered,
      reviews,
      percent,
    };
  }, [activeTrack]);

  // Flat list of cards for Prev/Next navigation inside the drawer
  const navigableEntries = useMemo(() => {
    if (!activeTrack) return [] as { act: PresentationAct; card: FormulaCard }[];
    const list: { act: PresentationAct; card: FormulaCard }[] = [];
    for (const act of activeTrack.acts) {
      for (const card of act.cards) {
        list.push({ act, card });
      }
    }
    return list;
  }, [activeTrack]);

  const selectedEntry = useMemo(() => {
    if (!activeTrack || !selectedCardId) return null;
    for (const act of activeTrack.acts) {
      const found = act.cards.find((c) => c.id === selectedCardId);
      if (found) return { act, card: found };
    }
    return null;
  }, [activeTrack, selectedCardId]);

  if (!activeTrack) {
    return (
      <main className="flex-1 flex items-center justify-center p-6 bg-transparent">
        <div className="max-w-sm w-full p-6 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-4 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto">
            <ListOrdered className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              No tracks yet
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Import a track JSON from your AI chat to start practicing.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            {onOpenTrackImport && (
              <button
                type="button"
                onClick={onOpenTrackImport}
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
            )}
            {onOpenData && (
              <button
                type="button"
                onClick={onOpenData}
                className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Data</span>
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  const toggleAct = (actId: string) => {
    setOpenActId((prev) => (prev === actId ? null : actId));
  };

  const handleNavigateCard = (direction: 'prev' | 'next') => {
    if (navigableEntries.length <= 1 || !selectedCardId) return;
    const currentIdx = navigableEntries.findIndex((e) => e.card.id === selectedCardId);
    const safeIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextIdx =
      direction === 'next'
        ? (safeIdx + 1) % navigableEntries.length
        : (safeIdx - 1 + navigableEntries.length) % navigableEntries.length;
    const target = navigableEntries[nextIdx];
    setSelectedCardId(target.card.id);
    setOpenActId(target.act.id);
  };

  const handleSpeak = (id: string, text: string) => {
    if (!text.trim()) return;
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    speakEnglish(text, {
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId((prev) => (prev === id ? null : prev)),
      onError: () => setSpeakingId(null),
    });
  };

  return (
    <>
      {/* Sticky 2-Row Track Header (Pattern B — mirrors Mindmap Header) */}
      <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/80 shrink-0 z-10">
        {/* Row 1: Track Selector Tabs + Desktop Mastery Progress */}
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2.5">
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="Presentation tracks"
            className="relative flex items-center gap-1 overflow-x-auto chunk-scroll min-w-0 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
          >
            {tracks.map((track) => {
              const isCurrent = track.id === activeTrack.id;
              return (
                <button
                  key={track.id}
                  ref={(el) => {
                    tabButtonRefs.current[track.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => onSelectTrack(track.id)}
                  className={`h-9 md:h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {track.name}
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-2 shrink-0 min-w-[160px] justify-end">
            <div
              role="progressbar"
              aria-valuenow={trackStats.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Track mastery progress"
              className="w-24 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
            >
              <div
                style={{ width: `${trackStats.percent}%` }}
                className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-300"
              />
            </div>
            <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {trackStats.mastered}/{trackStats.total} · {trackStats.percent}%
            </span>
          </div>
        </div>
      </header>

      {/* Main Split Workspace: Scrollable Track Acts + Responsive Card Practice Drawer */}
      <main className="flex-1 flex min-h-0 overflow-hidden relative">
        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden chunk-scroll bg-transparent">
          <div
            key={activeTrack.id}
            className="max-w-5xl w-full min-w-0 mx-auto px-4 sm:px-6 pt-4 sm:py-5 pb-safe-nav md:pb-8 space-y-3.5 app-view-enter"
          >
            {/* Track Summary & Quick Action Jump Bar */}
            <section className="p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
              <div className="flex items-start justify-between gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                  <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                    {activeTrack.name}
                  </h1>
                  {activeTrack.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-1">
                      {activeTrack.description}
                    </p>
                  )}
                </div>

                <span className="md:hidden text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
                  {trackStats.percent}%
                </span>
              </div>

              {/* Mobile Progress Bar */}
              <div
                role="progressbar"
                aria-valuenow={trackStats.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Track mastery progress"
                className="md:hidden w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
              >
                <div
                  style={{ width: `${trackStats.percent}%` }}
                  className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
                />
              </div>

              {/* Compact Metrics */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Mastered{' '}
                  <strong className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {trackStats.mastered}/{trackStats.total}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Familiar{' '}
                  <strong className="font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                    {trackStats.familiar}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Reviews{' '}
                  <strong className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    {trackStats.reviews}
                  </strong>
                </span>
              </div>
            </section>

            {/* Collapsible Act Accordions (Synced Motion with DataManagerView & MobileMindmapView) */}
            <div className="space-y-3">
              {activeTrack.acts.map((act) => {
                const style = ACT_THEME_STYLES[act.colorTheme] ?? ACT_THEME_STYLES.blue;
                const isOpen = openActId === act.id;
                const visibleCards = act.cards;
                const masteredInAct = act.cards.filter((c) => c.masteryLevel === 2).length;
                const familiarInAct = act.cards.filter((c) => c.masteryLevel === 1).length;
                const actPercent =
                  act.cards.length > 0
                    ? Math.round(((masteredInAct + familiarInAct * 0.5) / act.cards.length) * 100)
                    : 0;

                return (
                  <section
                    id={`act-section-${act.id}`}
                    key={act.id}
                    className={`rounded-2xl bg-white dark:bg-slate-900 border transition-[border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden scroll-mt-4 ${
                      isOpen
                        ? 'border-slate-300 dark:border-slate-700 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 shadow-none'
                    }`}
                  >
                    {/* Accordion Header */}
                    <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => toggleAct(act.id)}
                        aria-expanded={isOpen}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                      >
                        <span
                          className={`w-7 h-7 rounded-lg text-xs font-bold tabular-nums inline-flex items-center justify-center shrink-0 ${style.badge}`}
                        >
                          {act.actNumber}
                        </span>

                        <div className="min-w-0 flex-1">
                          <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {act.icon} {act.title}
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 truncate">
                            {visibleCards.length} cards · {masteredInAct}/{act.cards.length}{' '}
                            mastered
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="hidden sm:block w-16 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            style={{ width: `${actPercent}%` }}
                            className={`h-full rounded-full transition-all duration-300 ${style.progressBar}`}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleAct(act.id)}
                          aria-expanded={isOpen}
                          aria-label={`Toggle ${act.title}`}
                          className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors duration-200 cursor-pointer ${
                            isOpen
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                              isOpen ? 'rotate-0' : '-rotate-90'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Accordion Body (Smooth CSS Grid Transition) */}
                    <div
                      aria-hidden={!isOpen}
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isOpen
                          ? 'grid-rows-[1fr] opacity-100'
                          : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div
                          className={`px-4 sm:px-5 pb-4 pt-3 border-t border-slate-100 dark:border-slate-800 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            isOpen ? 'translate-y-0' : '-translate-y-1.5'
                          }`}
                        >
                          {visibleCards.length === 0 ? (
                            <div className="py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                              No cards yet. Add one in Data.
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {visibleCards.map((card) => {
                                const isSelected = selectedCardId === card.id;
                                const cardLogs = logsByCard.get(card.id) ?? [];
                                const mastery = MASTERY_META[card.masteryLevel];

                                return (
                                  <div
                                    key={card.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => setSelectedCardId(card.id)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        setSelectedCardId(card.id);
                                      }
                                    }}
                                    className={`group flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                                      isSelected
                                        ? 'bg-blue-50/40 dark:bg-blue-950/30 border-blue-400 dark:border-blue-500 ring-2 ring-blue-500/20'
                                        : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                                    }`}
                                  >
                                    <div className="hidden sm:block shrink-0 pt-0.5">
                                      <MnemonicVisual
                                        imageUrl={card.imageUrl || act.illustrationSvg}
                                        intentTag={card.intentTag}
                                        colorTheme={act.colorTheme}
                                        alt={card.intentTag}
                                        size="sm"
                                      />
                                    </div>

                                    <div className="min-w-0 flex-1 space-y-1.5">
                                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                        <span className={`font-bold ${style.text}`}>
                                          {card.icon} {card.intentTag}
                                        </span>
                                        <span
                                          className={`px-1.5 py-0.5 rounded-md border text-[10.5px] font-semibold leading-none ${mastery.className}`}
                                        >
                                          {mastery.shortLabel}
                                        </span>
                                        {card.reviewCount > 0 && (
                                          <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                                            · {card.reviewCount}x
                                          </span>
                                        )}
                                        {cardLogs.length > 0 && (
                                          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                            · {cardLogs.length} notes
                                          </span>
                                        )}
                                      </div>

                                      <p className="text-[13.5px] font-bold leading-relaxed text-slate-900 dark:text-white break-words">
                                        {renderHighlightedTemplate(card.fullTemplate)}
                                      </p>

                                      {card.exampleAcademic && (
                                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                                          {card.exampleAcademic}
                                        </p>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-0.5 shrink-0 pt-0.5">
                                      {speechAvailable && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleSpeak(`list-${card.id}`, card.fullTemplate);
                                          }}
                                          title="Listen"
                                          aria-label="Listen to template"
                                          className={`w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                                            speakingId === `list-${card.id}`
                                              ? 'bg-slate-900 dark:bg-blue-600 text-white'
                                              : 'text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white'
                                          }`}
                                        >
                                          <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                        </button>
                                      )}
                                      <span
                                        aria-hidden="true"
                                        className="w-6 h-8 inline-flex items-center justify-center text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-colors"
                                      >
                                        <ChevronRight className="w-4 h-4" />
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </div>

        {/* Responsive Card Practice Drawer (Mobile Bottom Sheet / Desktop Side Panel) */}
        {selectedEntry && (
          <TrackCardDrawer
            act={selectedEntry.act}
            card={selectedEntry.card}
            cardLogs={logsByCard.get(selectedEntry.card.id) ?? []}
            canNavigate={navigableEntries.length > 1}
            onClose={() => setSelectedCardId(null)}
            onNavigateCard={handleNavigateCard}
            onRateMastery={onRateMastery}
            onAddPracticeLog={onAddPracticeLog}
            onDeletePracticeLog={onDeletePracticeLog}
            onOpenSettings={onOpenSettings}
          />
        )}
      </main>
    </>
  );
};
