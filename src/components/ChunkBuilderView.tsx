import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Dices,
  Mic,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { GlobalFrame, MindmapDeck } from '../types/kkkkk';
import type { ChunkBankItem, PracticeLog } from '../types/presentation';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';
import { VoiceCoachWidget } from './VoiceCoachWidget';

interface ChunkBuilderViewProps {
  chunkBank: ChunkBankItem[];
  globalFrames: GlobalFrame[];
  decks: MindmapDeck[];
  practiceLogs: PracticeLog[];
  onAddPracticeLog: (payload: {
    cardId: string | null;
    sourceType: 'builder';
    customSentence: string;
    contextNote: string;
  }) => Promise<boolean>;
  onDeletePracticeLog: (logId: string) => void;
  onOpenFramesManager: () => void;
  onOpenSettings?: () => void;
}

interface BuilderOption {
  id: string;
  phrase: string;
  categoryTag: string;
  icon: string;
  hint: string;
  originLabel: string;
}

function matchesIntent(option: BuilderOption, activeIntent: string): boolean {
  if (activeIntent === 'All') return true;
  return option.categoryTag.trim().toLowerCase() === activeIntent.trim().toLowerCase();
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

function extractPlaceholders(text: string): string[] {
  const found = text.match(/\[[A-Za-z0-9_ ]+\]/g) ?? [];
  return Array.from(new Set(found));
}

function applyPlaceholders(text: string, values: Record<string, string>): string {
  return text.replace(/\[[A-Za-z0-9_ ]+\]/g, (token) => {
    const val = values[token]?.trim();
    return val ? val : token;
  });
}

function joinLegoParts(opener: string, core: string, closer: string): string {
  const parts = [opener.trim(), core.trim(), closer.trim()].filter(Boolean);
  if (parts.length === 0) return '';
  return parts
    .join(' ')
    .replace(/\s+([,.;!?—])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const ChunkBuilderView: React.FC<ChunkBuilderViewProps> = ({
  chunkBank,
  globalFrames,
  decks,
  practiceLogs,
  onAddPracticeLog,
  onDeletePracticeLog,
  onOpenSettings,
}) => {
  const [sourceMode, setSourceMode] = useState<'academic' | 'mindmap'>('academic');
  const [selectedDeckId, setSelectedDeckId] = useState<string>('all');
  const [activeIntent, setActiveIntent] = useState<string>('All');
  const [mobileSlotTab, setMobileSlotTab] = useState<'opener' | 'core' | 'closer'>('opener');

  const [selectedOpenerId, setSelectedOpenerId] = useState<string>('');
  const [selectedCoreId, setSelectedCoreId] = useState<string>('');
  const [selectedCloserId, setSelectedCloserId] = useState<string>('');
  const [slotValues, setSlotValues] = useState<Record<string, string>>({});
  const [beforeCoreText, setBeforeCoreText] = useState<string>('');
  const [afterCoreText, setAfterCoreText] = useState<string>('');
  const [contextNote, setContextNote] = useState<string>('');

  const [slotsPanelOpen, setSlotsPanelOpen] = useState(false);
  const [voiceCoachOpen, setVoiceCoachOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [savedOpen, setSavedOpen] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const speechAvailable = isSpeechSupported();

  useEffect(() => () => stopSpeaking(), []);

  // Derive intent filter tags dynamically from chunkBank categoryTag values
  const intentFilters = useMemo(() => {
    const seen = new Set<string>();
    const tags: string[] = ['All'];
    for (const item of chunkBank) {
      if (item.domain !== 'academic') continue;
      const tag = item.categoryTag.trim();
      if (!tag) continue;
      const key = tag.toLowerCase();
      if (key === 'all' || seen.has(key)) continue;
      seen.add(key);
      tags.push(tag);
    }
    return tags;
  }, [chunkBank]);

  useEffect(() => {
    if (activeIntent !== 'All' && !intentFilters.includes(activeIntent)) {
      setActiveIntent('All');
    }
  }, [intentFilters, activeIntent]);

  // Build 3-column options dynamically from chunk_bank + global_frames + Mindmap leaves
  const columns = useMemo(() => {
    if (sourceMode === 'academic') {
      const toOpt = (item: ChunkBankItem): BuilderOption => ({
        id: item.id,
        phrase: item.phrase,
        categoryTag: item.categoryTag,
        icon: item.icon || '🧩',
        hint: item.visualHint || item.categoryTag,
        originLabel: item.categoryTag,
      });

      return {
        openers: chunkBank
          .filter((c) => c.domain === 'academic' && c.slotType === 'OPENER')
          .map(toOpt),
        cores: chunkBank
          .filter((c) => c.domain === 'academic' && c.slotType === 'CORE')
          .map(toOpt),
        closers: chunkBank
          .filter((c) => c.domain === 'academic' && c.slotType === 'CLOSER')
          .map(toOpt),
      };
    }

    const mindmapOpeners: BuilderOption[] = globalFrames
      .filter((f) => f.category === 'fixed_opener' || f.category === 'semi_fixed_opener')
      .map((f) => ({
        id: `gf-${f.id}`,
        phrase: f.text,
        categoryTag: f.contextTag || 'Clarify',
        icon: f.category === 'fixed_opener' ? '🟣' : '🔵',
        hint: f.meaning || f.contextTag,
        originLabel: f.category === 'fixed_opener' ? 'Fixed' : 'Semi-fixed',
      }));

    const targetDecks =
      selectedDeckId === 'all' ? decks : decks.filter((d) => d.id === selectedDeckId);
    const mindmapCores: BuilderOption[] = [];
    for (const deck of targetDecks) {
      for (const branch of deck.branches) {
        for (const leaf of branch.leaves) {
          mindmapCores.push({
            id: `leaf-${deck.id}-${leaf.id}`,
            phrase: leaf.phrase,
            categoryTag: deck.word,
            icon: leaf.icon || '💬',
            hint: leaf.meaning || leaf.phrase,
            originLabel: deck.word,
          });
        }
      }
    }

    const mindmapClosers: BuilderOption[] = globalFrames
      .filter((f) => f.category === 'closer')
      .map((f) => ({
        id: `gf-${f.id}`,
        phrase: f.text,
        categoryTag: f.contextTag || 'Hedge',
        icon: '🟢',
        hint: f.meaning || f.contextTag,
        originLabel: 'Closer',
      }));

    return {
      openers: mindmapOpeners,
      cores: mindmapCores,
      closers: mindmapClosers,
    };
  }, [sourceMode, chunkBank, globalFrames, decks, selectedDeckId]);

  // Filter columns by active tag in Tracks mode
  const sortedColumns = useMemo(() => {
    const filterByTag = (list: BuilderOption[]) => {
      if (sourceMode !== 'academic' || activeIntent === 'All') return list;
      return list.filter((item) => matchesIntent(item, activeIntent));
    };
    return {
      openers: filterByTag(columns.openers),
      cores: filterByTag(columns.cores),
      closers: filterByTag(columns.closers),
    };
  }, [sourceMode, columns, activeIntent]);

  // Apply optional search query across all 3 columns
  const normalizedQuery = useMemo(() => normalizeSearch(searchQuery), [searchQuery]);
  const visibleColumns = useMemo(() => {
    if (!normalizedQuery) return sortedColumns;
    const filterList = (list: BuilderOption[]) =>
      list.filter((opt) =>
        normalizeSearch(`${opt.phrase} ${opt.hint} ${opt.categoryTag} ${opt.originLabel}`).includes(
          normalizedQuery
        )
      );
    return {
      openers: filterList(sortedColumns.openers),
      cores: filterList(sortedColumns.cores),
      closers: filterList(sortedColumns.closers),
    };
  }, [sortedColumns, normalizedQuery]);

  // Auto-select valid defaults when switching mode or deck
  useEffect(() => {
    if (!sortedColumns.openers.some((o) => o.id === selectedOpenerId)) {
      setSelectedOpenerId(sortedColumns.openers[0]?.id ?? '');
    }
    if (!sortedColumns.cores.some((c) => c.id === selectedCoreId)) {
      setSelectedCoreId(sortedColumns.cores[0]?.id ?? '');
    }
    if (!sortedColumns.closers.some((cl) => cl.id === selectedCloserId)) {
      setSelectedCloserId(sortedColumns.closers[0]?.id ?? '');
    }
  }, [sortedColumns, selectedOpenerId, selectedCoreId, selectedCloserId]);

  const activeOpener = sortedColumns.openers.find((o) => o.id === selectedOpenerId) ?? null;
  const activeCore = sortedColumns.cores.find((c) => c.id === selectedCoreId) ?? null;
  const activeCloser = sortedColumns.closers.find((cl) => cl.id === selectedCloserId) ?? null;

  const cleanBeforeCore = beforeCoreText.trim();
  const cleanAfterCore = afterCoreText.trim();
  const assembledCoreText = activeCore
    ? [cleanBeforeCore, activeCore.phrase, cleanAfterCore].filter(Boolean).join(' ')
    : [cleanBeforeCore, cleanAfterCore].filter(Boolean).join(' ');

  const rawAssembled = joinLegoParts(
    activeOpener?.phrase ?? '',
    assembledCoreText,
    activeCloser?.phrase ?? ''
  );
  const detectedPlaceholders = useMemo(() => extractPlaceholders(rawAssembled), [rawAssembled]);
  const filledPlaceholderCount = useMemo(
    () => detectedPlaceholders.filter((t) => Boolean(slotValues[t]?.trim())).length,
    [detectedPlaceholders, slotValues]
  );
  const totalSlotCount = 2 + detectedPlaceholders.length;
  const filledSlotCount =
    (cleanBeforeCore ? 1 : 0) + (cleanAfterCore ? 1 : 0) + filledPlaceholderCount;
  const finalSentence = useMemo(
    () => applyPlaceholders(rawAssembled, slotValues),
    [rawAssembled, slotValues]
  );

  const builderLogs = useMemo(
    () => practiceLogs.filter((l) => l.sourceType === 'builder'),
    [practiceLogs]
  );

  const pickRandomId = (list: BuilderOption[], currentId?: string) => {
    if (list.length === 0) return '';
    const matched =
      activeIntent === 'All' ? list : list.filter((i) => matchesIntent(i, activeIntent));
    const pool = matched.length > 0 ? matched : list;
    if (pool.length === 1) return pool[0].id;
    const candidates = pool.filter((item) => item.id !== currentId);
    const finalPool = candidates.length > 0 ? candidates : pool;
    return finalPool[Math.floor(Math.random() * finalPool.length)].id;
  };

  const handleClearSlots = () => {
    setSelectedOpenerId('');
    setSelectedCoreId('');
    setSelectedCloserId('');
    setSlotValues({});
    setBeforeCoreText('');
    setAfterCoreText('');
    setContextNote('');
  };

  const handleToggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setSearchQuery('');
    } else {
      setSearchOpen(true);
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  };

  const handleSpeak = (key: string, text: string) => {
    if (!text.trim()) return;
    if (speakingKey === key) {
      stopSpeaking();
      setSpeakingKey(null);
      return;
    }
    speakEnglish(text, {
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey((prev) => (prev === key ? null : prev)),
      onError: () => setSpeakingKey(null),
    });
  };

  const handleCopy = async (key: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSaveSentence = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!finalSentence || isSaving) return;
    setIsSaving(true);
    try {
      const defaultNote =
        contextNote.trim() ||
        `${sourceMode === 'academic' ? 'Tracks' : 'Mindmaps'}${
          activeIntent !== 'All' ? ` · ${activeIntent}` : ''
        }`;
      const ok = await onAddPracticeLog({
        cardId: null,
        sourceType: 'builder',
        customSentence: finalSentence,
        contextNote: defaultNote,
      });
      if (ok) {
        setContextNote('');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const previewSegments = [
    activeOpener
      ? {
          key: 'opener',
          slot: 'opener' as const,
          text: applyPlaceholders(activeOpener.phrase, slotValues),
          cls: 'bg-violet-50 dark:bg-violet-950/60 text-violet-800 dark:text-violet-200 border-violet-200/80 dark:border-violet-800',
        }
      : null,
    cleanBeforeCore
      ? {
          key: 'before-core',
          slot: 'core' as const,
          text: cleanBeforeCore,
          cls: 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700',
        }
      : null,
    activeCore
      ? {
          key: 'core',
          slot: 'core' as const,
          text: applyPlaceholders(activeCore.phrase, slotValues),
          cls: 'bg-orange-100/90 dark:bg-orange-950/70 text-orange-900 dark:text-orange-200 border-orange-300/80 dark:border-orange-800',
        }
      : null,
    cleanAfterCore
      ? {
          key: 'after-core',
          slot: 'core' as const,
          text: cleanAfterCore,
          cls: 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700',
        }
      : null,
    activeCloser
      ? {
          key: 'closer',
          slot: 'closer' as const,
          text: applyPlaceholders(activeCloser.phrase, slotValues),
          cls: 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border-teal-200/80 dark:border-teal-800',
        }
      : null,
  ].filter((seg): seg is NonNullable<typeof seg> => Boolean(seg));

  const legoColumns = [
    {
      key: 'opener' as const,
      shortLabel: 'Opener',
      title: '1. Opener',
      subtitle: sourceMode === 'academic' ? 'Frame & transition' : 'From Frames',
      items: visibleColumns.openers,
      allItems: sortedColumns.openers,
      selectedId: selectedOpenerId,
      onSelect: setSelectedOpenerId,
      dotCls: 'bg-violet-500',
      activeCls:
        'border-violet-400 dark:border-violet-500 bg-violet-50/70 dark:bg-violet-950/45 ring-2 ring-violet-500/20',
      headerCls: 'text-violet-700 dark:text-violet-300',
    },
    {
      key: 'core' as const,
      shortLabel: 'Core',
      title: '2. Core',
      subtitle: sourceMode === 'academic' ? 'Action & argument' : 'From Mindmaps',
      items: visibleColumns.cores,
      allItems: sortedColumns.cores,
      selectedId: selectedCoreId,
      onSelect: setSelectedCoreId,
      dotCls: 'bg-orange-500',
      activeCls:
        'border-orange-400 dark:border-orange-500 bg-orange-50/70 dark:bg-orange-950/45 ring-2 ring-orange-500/20',
      headerCls: 'text-orange-700 dark:text-orange-300',
    },
    {
      key: 'closer' as const,
      shortLabel: 'Closer',
      title: '3. Closer',
      subtitle: sourceMode === 'academic' ? 'Scope & nuance' : 'From Frames',
      items: visibleColumns.closers,
      allItems: sortedColumns.closers,
      selectedId: selectedCloserId,
      onSelect: setSelectedCloserId,
      dotCls: 'bg-teal-500',
      activeCls:
        'border-teal-400 dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/45 ring-2 ring-teal-500/20',
      headerCls: 'text-teal-700 dark:text-teal-300',
    },
  ];

  return (
    <>
      {/* Sticky 2-Row Builder Header (Pattern B — mirrors Mindmap & Track) */}
      <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-10">
        {/* Row 1: Source Switcher Only (Tracks / Mindmaps) */}
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-2 flex items-center">
          <div
            role="tablist"
            aria-label="Builder source"
            className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'academic'}
              onClick={() => {
                setSourceMode('academic');
                setActiveIntent('All');
              }}
              className={`h-9 md:h-8 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sourceMode === 'academic'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Tracks
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'mindmap'}
              onClick={() => {
                setSourceMode('mindmap');
                setActiveIntent('All');
              }}
              className={`h-9 md:h-8 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sourceMode === 'mindmap'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Mindmaps
            </button>
          </div>
        </div>

        {/* Row 2: Tag Filter Pills (Intents for Tracks / Verbs for Mindmaps) + Search */}
        <div className="border-t border-slate-100 dark:border-slate-800/80">
          <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto chunk-scroll min-w-0 flex-1">
              {sourceMode === 'academic' ? (
                intentFilters.map((intent) => {
                  const isSelected = activeIntent === intent;
                  return (
                    <button
                      key={intent}
                      type="button"
                      onClick={() => setActiveIntent(intent)}
                      className={`h-8 md:h-7 px-3 md:px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                      }`}
                    >
                      {intent}
                    </button>
                  );
                })
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedDeckId('all')}
                    className={`h-8 md:h-7 px-3 md:px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedDeckId === 'all'
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                  >
                    All ({decks.length})
                  </button>
                  {decks.map((deck) => {
                    const isSelected = selectedDeckId === deck.id;
                    return (
                      <button
                        key={deck.id}
                        type="button"
                        onClick={() => setSelectedDeckId(deck.id)}
                        className={`h-8 md:h-7 px-3 md:px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                        }`}
                      >
                        {deck.word}
                      </button>
                    );
                  })}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleSearch}
              title="Search chunks"
              aria-label="Search chunks"
              className={`w-8 h-8 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                searchOpen || normalizedQuery
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace: LEGO Builder Stage + Responsive Saved Drawer */}
      <main className="flex-1 flex min-h-0 overflow-hidden relative">
        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden chunk-scroll bg-slate-50 dark:bg-slate-950">
          <div
            key={sourceMode}
            className="max-w-7xl w-full min-w-0 mx-auto px-4 sm:px-6 pt-4 sm:py-5 pb-safe-nav md:pb-8 space-y-3.5 app-view-enter"
          >
            {/* Expandable Search Bar (Smooth CSS Grid) */}
            <div
              aria-hidden={!searchOpen}
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                searchOpen
                  ? 'grid-rows-[1fr] opacity-100'
                  : 'grid-rows-[0fr] opacity-0 pointer-events-none -mt-3.5'
              }`}
            >
              <div className="overflow-hidden">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search opener, core, closer..."
                    className="w-full h-9 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="w-6 h-6 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Live Assembled LEGO Card + Collapsible Slots/Note Panel */}
            <section className="sticky top-0 z-10 lg:static p-3.5 sm:p-4 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md lg:backdrop-blur-none border border-slate-200 dark:border-slate-800 shadow-sm lg:shadow-none space-y-3">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                  <h2 className="text-xs font-bold tracking-wide uppercase text-slate-500 dark:text-slate-400">
                    LEGO
                  </h2>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto chunk-scroll min-w-0">
                  {speechAvailable && finalSentence && (
                    <button
                      type="button"
                      onClick={() => handleSpeak('builder-main', finalSentence)}
                      title="Listen"
                      aria-label="Listen"
                      className={`w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                        speakingKey === 'builder-main'
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    </button>
                  )}

                  {finalSentence && (
                    <button
                      type="button"
                      onClick={() =>
                        setVoiceCoachOpen((prev) => {
                          const next = !prev;
                          if (next) setSlotsPanelOpen(false);
                          return next;
                        })
                      }
                      aria-expanded={voiceCoachOpen}
                      title="AI Voice Coach"
                      aria-label="Score speaking with AI"
                      className={`w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer ${
                        voiceCoachOpen
                          ? 'bg-slate-900 dark:bg-blue-600 border-slate-900 dark:border-blue-600 text-white'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Mic className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopy('builder-main', finalSentence)}
                    disabled={!finalSentence}
                    title={copiedKey === 'builder-main' ? 'Copied' : 'Copy'}
                    aria-label="Copy sentence"
                    className="w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'builder-main' ? (
                      <Check className="w-4 h-4 md:w-3.5 md:h-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    )}
                  </button>

                  {rawAssembled && (
                    <button
                      type="button"
                      onClick={handleClearSlots}
                      title="Clear"
                      aria-label="Clear selection"
                      className="w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setSlotsPanelOpen((prev) => {
                        const next = !prev;
                        if (next) setVoiceCoachOpen(false);
                        return next;
                      })
                    }
                    aria-expanded={slotsPanelOpen}
                    title={totalSlotCount > 0 ? 'Fill slots' : 'Add note'}
                    className={`h-9 md:h-8 inline-flex items-center gap-1 sm:gap-1.5 px-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      slotsPanelOpen
                        ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span className={totalSlotCount > 0 ? 'hidden sm:inline' : ''}>
                      {totalSlotCount > 0 ? 'Slots' : 'Note'}
                    </span>
                    {totalSlotCount > 0 && (
                      <span className="text-[11px] tabular-nums text-blue-600 dark:text-blue-400">
                        {filledSlotCount}/{totalSlotCount}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 ${
                        slotsPanelOpen ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSaveSentence()}
                    disabled={!finalSentence || isSaving}
                    className="h-9 md:h-8 inline-flex items-center gap-1 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <Plus className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
                    <span>Save</span>
                  </button>
                </div>
              </div>

              {/* 3-Layer Colored Sentence Preview */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 text-[13.5px] sm:text-sm font-semibold leading-7 flex flex-wrap items-baseline gap-y-1.5 min-w-0">
                {previewSegments.length > 0 ? (
                  previewSegments.map((seg, idx) => (
                    <React.Fragment key={seg.key}>
                      <button
                        type="button"
                        onClick={() => setMobileSlotTab(seg.slot)}
                        className={`max-w-full text-left break-words px-2 py-0.5 rounded-md border transition-opacity hover:opacity-85 cursor-pointer ${seg.cls}`}
                      >
                        {seg.text}
                      </button>
                      {idx < previewSegments.length - 1 && (
                        <span
                          aria-hidden="true"
                          className="mx-1.5 text-slate-300 dark:text-slate-600 font-bold text-xs select-none"
                        >
                          /
                        </span>
                      )}
                    </React.Fragment>
                  ))
                ) : (
                  <span className="text-xs text-slate-400 dark:text-slate-500 font-normal">
                    Pick chunks below to assemble a sentence.
                  </span>
                )}
              </div>

              {/* Collapsible AI Voice Coach Panel (Smooth CSS Grid Accordion) */}
              <div
                aria-hidden={!voiceCoachOpen || !finalSentence}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  voiceCoachOpen && finalSentence
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none -mt-3'
                }`}
              >
                <div className="overflow-hidden">
                  <div
                    className={`pt-1 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      voiceCoachOpen && finalSentence ? 'translate-y-0' : '-translate-y-1.5'
                    }`}
                  >
                    <VoiceCoachWidget
                      referenceText={finalSentence}
                      targetPhrase={activeCore?.phrase}
                      contextLabel={`Builder · ${sourceMode === 'academic' ? 'Tracks' : 'Mindmaps'}`}
                      onOpenSettings={onOpenSettings}
                    />
                  </div>
                </div>
              </div>

              {/* Collapsible Fill Slots & Context Note Form (Smooth CSS Grid Accordion) */}
              <div
                aria-hidden={!slotsPanelOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  slotsPanelOpen
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none -mt-3'
                }`}
              >
                <div className="overflow-hidden">
                  <form
                    onSubmit={(e) => void handleSaveSentence(e)}
                    className={`pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      slotsPanelOpen ? 'translate-y-0' : '-translate-y-1.5'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="min-w-0">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Before
                        </label>
                        <input
                          type="text"
                          value={beforeCoreText}
                          onChange={(e) => setBeforeCoreText(e.target.value)}
                          placeholder={
                            sourceMode === 'academic'
                              ? 'e.g., this method / our results'
                              : "e.g., we should / I still haven't"
                          }
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          After
                        </label>
                        <input
                          type="text"
                          value={afterCoreText}
                          onChange={(e) => setAfterCoreText(e.target.value)}
                          placeholder={
                            sourceMode === 'academic'
                              ? 'e.g., on held-out benchmarks'
                              : 'e.g., about this project'
                          }
                          className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        />
                      </div>
                    </div>

                    {detectedPlaceholders.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {detectedPlaceholders.map((token) => (
                          <div key={token} className="min-w-0">
                            <label className="block text-[11px] font-semibold text-blue-700 dark:text-blue-300 mb-1">
                              {token}
                            </label>
                            <input
                              type="text"
                              value={slotValues[token] ?? ''}
                              onChange={(e) =>
                                setSlotValues((prev) => ({ ...prev, [token]: e.target.value }))
                              }
                              placeholder={`Replace ${token}...`}
                              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={contextNote}
                        onChange={(e) => setContextNote(e.target.value)}
                        placeholder="Context note (optional)..."
                        className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      />
                    </div>
                  </form>
                </div>
              </div>
            </section>

            {/* Mobile 3-Tab Slot Switcher (< lg) */}
            <div
              role="tablist"
              aria-label="LEGO slots"
              className="lg:hidden grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
            >
              {legoColumns.map((col) => {
                const active = mobileSlotTab === col.key;
                return (
                  <button
                    key={col.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMobileSlotTab(col.key)}
                    className={`h-9 px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5 min-w-0 ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${col.dotCls}`} />
                    <span className="truncate sm:hidden">{col.shortLabel}</span>
                    <span className="truncate hidden sm:inline">{col.title}</span>
                    <span className="text-[11px] opacity-65 tabular-nums shrink-0">
                      {col.items.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 3-Column LEGO Grid */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 items-stretch">
              {legoColumns.map((col) => (
                <div
                  key={col.key}
                  className={`${
                    mobileSlotTab === col.key ? 'flex' : 'hidden lg:flex'
                  } rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex-col max-h-[460px] lg:h-[460px] min-w-0 overflow-hidden`}
                >
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${col.dotCls}`} />
                        <h3 className={`text-sm font-bold truncate ${col.headerCls}`}>
                          {col.title}
                        </h3>
                        <span className="text-xs font-semibold tabular-nums text-slate-400 dark:text-slate-500">
                          {col.items.length}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {col.subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={col.allItems.length === 0}
                      onClick={() => col.onSelect(pickRandomId(col.allItems, col.selectedId))}
                      title={`Random ${col.title}`}
                      aria-label={`Random ${col.title}`}
                      className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-600 dark:text-slate-300 transition-colors shrink-0 cursor-pointer"
                    >
                      <Dices className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-2.5 space-y-1.5 overflow-y-auto chunk-scroll flex-1 min-w-0">
                    {col.items.length === 0 ? (
                      <div className="py-8 px-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400 dark:text-slate-500">
                        No matching chunks.
                      </div>
                    ) : (
                      col.items.map((item) => {
                        const isSelected = item.id === col.selectedId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => col.onSelect(isSelected ? '' : item.id)}
                            className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer min-w-0 ${
                              isSelected
                                ? col.activeCls
                                : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              <span
                                className="text-sm leading-none mt-0.5 shrink-0"
                                aria-hidden="true"
                              >
                                {item.icon}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                                  {item.phrase}
                                </p>
                                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
                                  <span className="truncate">{item.originLabel}</span>
                                  {item.hint && item.hint !== item.originLabel && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="truncate">{item.hint}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </section>

            {/* Collapsible Saved Sentences Accordion (collapsed by default) */}
            <section
              className={`rounded-2xl bg-white dark:bg-slate-900 border transition-[border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden ${
                savedOpen
                  ? 'border-slate-300 dark:border-slate-700 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 shadow-none'
              }`}
            >
              <button
                type="button"
                onClick={() => setSavedOpen((prev) => !prev)}
                aria-expanded={savedOpen}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2.5 text-left cursor-pointer"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    Saved
                  </h3>
                  <span className="text-xs font-semibold tabular-nums text-slate-400 dark:text-slate-500">
                    {builderLogs.length}
                  </span>
                </div>
                <span
                  className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors duration-200 shrink-0 ${
                    savedOpen
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      savedOpen ? 'rotate-0' : '-rotate-90'
                    }`}
                  />
                </span>
              </button>

              <div
                aria-hidden={!savedOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  savedOpen
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div
                    className={`px-4 sm:px-5 pb-4 pt-3 border-t border-slate-100 dark:border-slate-800 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      savedOpen ? 'translate-y-0' : '-translate-y-1.5'
                    }`}
                  >
                    {builderLogs.length === 0 ? (
                      <div className="py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                        No saved sentences yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 items-stretch">
                        {builderLogs.map((log) => (
                          <div
                            key={log.id}
                            className="flex items-start justify-between gap-2 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 min-w-0"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 break-words">
                                {log.customSentence}
                              </p>
                              {log.contextNote && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                                  {log.contextNote}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              {speechAvailable && (
                                <button
                                  type="button"
                                  onClick={() => handleSpeak(`log-${log.id}`, log.customSentence)}
                                  title="Listen"
                                  aria-label="Listen"
                                  className={`w-7 h-7 inline-flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                                    speakingKey === `log-${log.id}`
                                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                                      : 'text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white'
                                  }`}
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleCopy(`log-${log.id}`, log.customSentence)}
                                title={copiedKey === `log-${log.id}` ? 'Copied' : 'Copy'}
                                aria-label="Copy"
                                className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                              >
                                {copiedKey === `log-${log.id}` ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeletePracticeLog(log.id)}
                                title="Delete"
                                aria-label="Delete"
                                className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </>
  );
};
