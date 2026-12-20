import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpenText,
  CheckCircle2,
  HelpCircle,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ChunkSegment,
  ComboStory,
  GlobalFrame,
  LeafItem,
  MindmapDeck,
} from '../types/kkkkk';
import {
  autoSegmentStory,
  buildMultiBlankParts,
  buildProgressiveHint,
  checkFillBlankAnswer,
  findLeafMatchInText,
} from '../utils/quiz';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';
import { useIosSheetMotion } from '../hooks/useIosSheetMotion';
import { ChunkColorLegend, ChunkSegmentView } from './ChunkSegmentView';
import { FrameQuickPicker } from './FrameQuickPicker';

interface ComboDrawerProps {
  initialTab: 'compose' | 'browse';
  onChangeTab?: (tab: 'compose' | 'browse') => void;
  decks: MindmapDeck[];
  activeDeck: MindmapDeck;
  globalFrames: GlobalFrame[];
  comboStories: ComboStory[];
  comboPickMode: boolean;
  pickedLeafIds: string[];
  activeStoryId: string | null;
  onSetComboPickMode: (enabled: boolean) => void;
  onSetPickedLeafIds: (ids: string[]) => void;
  onSelectStory: (story: ComboStory | null) => void;
  onSaveComboStory: (payload: {
    wordId: string | null;
    title: string;
    source: 'template' | 'user';
    leafIds: string[];
    content: string;
    segments: ChunkSegment[] | null;
  }) => Promise<ComboStory | null>;
  onDeleteComboStory: (storyId: string) => Promise<void>;
  onMarkLeafQuizPassed: (deckId: string, leafId: string) => void;
  onClose: () => void;
}

interface LeafWithDeck {
  deckId: string;
  deckWord: string;
  leaf: LeafItem;
}

export const ComboDrawer: React.FC<ComboDrawerProps> = ({
  initialTab,
  onChangeTab,
  decks,
  activeDeck,
  globalFrames,
  comboStories,
  activeStoryId,
  onSetComboPickMode,
  onSelectStory,
  onSaveComboStory,
  onDeleteComboStory,
  onMarkLeafQuizPassed,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'compose' | 'browse'>(initialTab);
  const [storyTitle, setStoryTitle] = useState('');
  const [storyContent, setStoryContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const bodyScrollRef = useRef<HTMLDivElement>(null);

  const switchTab = (nextTab: 'compose' | 'browse') => {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    onChangeTab?.(nextTab);
    onSetComboPickMode(false);
    if (nextTab === 'compose') {
      onSelectStory(null);
    }
    bodyScrollRef.current?.scrollTo({ top: 0 });
  };

  // Browse / Multi-blank state
  const [sourceFilter, setSourceFilter] = useState<'all' | 'template' | 'user'>('all');
  const [storyViewMode, setStoryViewMode] = useState<'read' | 'quiz'>('read');
  const [blankAnswers, setBlankAnswers] = useState<Record<number, string>>({});
  const [blankGrades, setBlankGrades] = useState<
    Record<number, { isCorrect: boolean; feedback: string }>
  >({});
  const [blankHintLevel, setBlankHintLevel] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speechAvailable = isSpeechSupported();

  // Sync tab when user clicks either "Luyện Combo" or "Đoạn mẫu (Combos)" from toolbar
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Index all leaves across all decks for cross-verb combos and lookup
  const allLeavesMap = useMemo(() => {
    const map = new Map<string, LeafWithDeck>();
    decks.forEach((d) => {
      d.branches.forEach((br) => {
        br.leaves.forEach((leaf) => {
          map.set(leaf.id, { deckId: d.id, deckWord: d.word, leaf });
        });
      });
    });
    return map;
  }, [decks]);

  const rawLeafMap = useMemo(() => {
    const map = new Map<string, LeafItem>();
    allLeavesMap.forEach((v, k) => map.set(k, v.leaf));
    return map;
  }, [allLeavesMap]);

  // Filter stories relevant to current deck (or cross-verb wordId === null)
  const visibleStories = useMemo(() => {
    return comboStories.filter((st) => {
      const deckMatches = st.wordId === null || st.wordId === activeDeck.id;
      if (!deckMatches) return false;
      if (sourceFilter !== 'all' && st.source !== sourceFilter) return false;
      return true;
    });
  }, [comboStories, activeDeck.id, sourceFilter]);

  const selectedStory = useMemo(
    () => visibleStories.find((s) => s.id === activeStoryId) ?? null,
    [visibleStories, activeStoryId]
  );

  const handleChangeSourceFilter = (nextFilter: 'all' | 'template' | 'user') => {
    setSourceFilter(nextFilter);
    if (activeStoryId) {
      const stillVisible = comboStories.some(
        (st) =>
          st.id === activeStoryId &&
          (st.wordId === null || st.wordId === activeDeck.id) &&
          (nextFilter === 'all' || st.source === nextFilter)
      );
      if (!stillVisible) {
        onSelectStory(null);
      }
    }
  };

  const multiBlankParts = useMemo(() => {
    if (!selectedStory) return [];
    return buildMultiBlankParts(selectedStory, rawLeafMap);
  }, [selectedStory, rawLeafMap]);

  const blankSlots = useMemo(
    () => multiBlankParts.filter((p) => p.type === 'blank'),
    [multiBlankParts]
  );

  // Reset multi-blank state when switching story
  useEffect(() => {
    setStoryViewMode('read');
    setBlankAnswers({});
    setBlankGrades({});
    setBlankHintLevel(0);
    stopSpeaking();
    setIsSpeaking(false);
  }, [activeStoryId]);

  const { sheetRef, backdropRef, requestClose, sheetClassName, backdropClassName } =
    useIosSheetMotion<HTMLElement, HTMLDivElement>({
      onClose,
      variant: 'drawer',
    });

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const handleSaveMiniStory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanContent = storyContent.trim();
    if (!cleanContent || isSaving) return;

    setIsSaving(true);
    try {
      // Auto-detect any phrases from activeDeck (and other decks) used in the story
      const detected: LeafWithDeck[] = [];
      allLeavesMap.forEach((entry) => {
        if (findLeafMatchInText(cleanContent, entry.leaf.phrase)) {
          detected.push(entry);
        }
      });

      const uniqueDeckIds = new Set(detected.map((x) => x.deckId));
      const wordId =
        uniqueDeckIds.size === 0
          ? activeDeck.id
          : uniqueDeckIds.size === 1
            ? Array.from(uniqueDeckIds)[0]
            : null;
      const segments = autoSegmentStory(
        cleanContent,
        detected.map((x) => x.leaf),
        globalFrames
      );

      const saved = await onSaveComboStory({
        wordId,
        title: storyTitle.trim() || `Mini-Story (${activeDeck.word})`,
        source: 'user',
        leafIds: detected.map((x) => x.leaf.id),
        content: cleanContent,
        segments,
      });

      if (saved) {
        setStoryTitle('');
        setStoryContent('');
        onSetComboPickMode(false);
        setActiveTab('browse');
        onChangeTab?.('browse');
        onSelectStory(saved);
        bodyScrollRef.current?.scrollTo({ top: 0 });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleCheckMultiBlank = (e: React.FormEvent) => {
    e.preventDefault();
    const nextGrades: Record<number, { isCorrect: boolean; feedback: string }> = {};
    for (const slot of blankSlots) {
      if (slot.blankIndex === undefined) continue;
      const input = blankAnswers[slot.blankIndex] ?? '';
      const res = checkFillBlankAnswer(
        input,
        slot.expectedTarget ?? '',
        slot.canonicalPhrase ?? slot.expectedTarget ?? ''
      );
      nextGrades[slot.blankIndex] = { isCorrect: res.isCorrect, feedback: res.feedback };

      if (res.isCorrect && slot.leafId) {
        const meta = allLeavesMap.get(slot.leafId);
        if (meta) {
          onMarkLeafQuizPassed(meta.deckId, meta.leaf.id);
        }
      }
    }
    setBlankGrades(nextGrades);
  };

  const allBlanksCorrect =
    blankSlots.length > 0 &&
    blankSlots.every(
      (slot) => slot.blankIndex !== undefined && blankGrades[slot.blankIndex]?.isCorrect
    );

  const handleSpeakStory = (text: string) => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    speakEnglish(text, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleInsertFrame = (frame: GlobalFrame) => {
    const raw = frame.text.trim();
    if (!raw) return;
    setStoryContent((prev) => {
      const trimmed = prev.trimEnd();
      if (!trimmed) {
        return frame.category === 'closer' ? raw.replace(/^,\s*/, '') : `${raw} `;
      }
      if (frame.category === 'closer') {
        if (/^[,.;!?]/.test(raw)) {
          return `${trimmed.replace(/[.?!\s]+$/, '')}${raw} `;
        }
        if (/^[A-Z]/.test(raw)) {
          const sep = /[.!?]$/.test(trimmed) ? ' ' : '. ';
          return `${trimmed}${sep}${raw} `;
        }
        return `${trimmed.replace(/[.?!\s]+$/, '')} ${raw} `;
      }
      const sep = /[.!?\s]$/.test(trimmed) ? ' ' : '. ';
      return `${trimmed}${sep}${raw} `;
    });
  };

  return (
    <>
      <div
        ref={backdropRef}
        onClick={requestClose}
        className={`fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-40 lg:hidden ${backdropClassName}`}
        aria-hidden="true"
      />

      <aside
        ref={sheetRef}
        aria-label="Combo & Stories"
        className={`fixed inset-x-0 bottom-0 h-[78dvh] max-h-[88dvh] rounded-t-3xl md:inset-y-0 md:left-auto md:right-0 md:h-full md:max-h-none md:rounded-none lg:static w-full md:max-w-[480px] lg:w-[456px] xl:w-[480px] shrink-0 bg-white dark:bg-slate-900 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 shadow-2xl lg:shadow-none flex flex-col z-50 pb-safe overflow-hidden ${sheetClassName}`}
      >
        {/* Mobile iOS Drag Handle Affordance */}
        <div
          data-sheet-handle="true"
          onClick={requestClose}
          className="md:hidden pt-3 pb-1.5 flex justify-center shrink-0 cursor-pointer touch-none"
          aria-hidden="true"
        >
          <span className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* Drawer Header */}
        <div
          data-sheet-handle="true"
          className="flex items-center justify-between gap-2 px-5 py-2.5 md:py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/90 shrink-0 touch-none md:touch-auto"
        >
          <div
            role="tablist"
            aria-label="Combo or Stories"
            className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 min-w-[216px]"
          >
            {/* Smooth Sliding Active Indicator */}
            <span
              aria-hidden="true"
              style={{
                transform: activeTab === 'browse' ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
              }}
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white dark:bg-slate-900 shadow-xs transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'compose'}
              onClick={() => switchTab('compose')}
              className={`relative z-10 h-9 md:h-8 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'compose'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
              <span>Combo</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'browse'}
              onClick={() => switchTab('browse')}
              className={`relative z-10 h-9 md:h-8 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'browse'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpenText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="tabular-nums">Stories ({visibleStories.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={requestClose}
            title="Close"
            aria-label="Close"
            className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div
          ref={bodyScrollRef}
          className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden chunk-scroll p-5 space-y-5"
        >
          {activeTab === 'compose' ? (
            /* TAB 1: FEATURE C — MINI-STORY COMBO COMPOSER */
            <div key="combo-compose" className="space-y-4 min-w-0 app-flip-reveal">
              {/* Mini-Story Composer Form */}
              <form onSubmit={(e) => void handleSaveMiniStory(e)} className="space-y-3 min-w-0">
                <div className="min-w-0">
                  <label
                    htmlFor="combo-story-title"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Title
                  </label>
                  <input
                    id="combo-story-title"
                    type="text"
                    value={storyTitle}
                    onChange={(e) => setStoryTitle(e.target.value)}
                    placeholder="e.g., Running late for a meeting"
                    className="w-full max-w-full min-w-0 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="combo-story-content"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Mini-Story
                  </label>
                  <textarea
                    id="combo-story-content"
                    rows={5}
                    value={storyContent}
                    onChange={(e) => setStoryContent(e.target.value)}
                    placeholder="e.g., To be honest, I barely made it to the meeting today..."
                    className="w-full max-w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 leading-relaxed resize-none"
                  />
                </div>

                {/* Quick Frame Inserts for Mini-Story */}
                <div className="space-y-1.5 min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block tabular-nums">
                    Frames ({globalFrames.length})
                  </span>
                  <FrameQuickPicker
                    frames={globalFrames}
                    onSelectFrame={handleInsertFrame}
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="submit"
                    disabled={!storyContent.trim() || isSaving}
                    className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* TAB 2: FEATURE D — BROWSE COMBO TEMPLATES & USER STORIES + MULTI-BLANK QUIZ */
            <div key="combo-browse" className="space-y-4 min-w-0 app-flip-reveal">
              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'template', label: 'Templates' },
                      { id: 'user', label: 'Mine' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleChangeSourceFilter(f.id)}
                      className={`h-7 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        sourceFilter === f.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <ChunkColorLegend />
              </div>

              {/* Story List */}
              {visibleStories.length === 0 ? (
                <div className="py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                  <p>No combos for {activeDeck.word}.</p>
                  <button
                    type="button"
                    onClick={() => switchTab('compose')}
                    className="h-8 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Create Combo
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleStories.map((st) => {
                    const isSelected = st.id === activeStoryId;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onSelectStory(isSelected ? null : st)}
                        className={`w-full min-w-0 text-left p-3.5 rounded-xl border transition-all overflow-hidden cursor-pointer ${
                          isSelected
                            ? 'bg-orange-50/70 dark:bg-orange-950/40 border-orange-400 dark:border-orange-700 ring-2 ring-orange-500/20'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/60 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="min-w-0 flex-1">
                            <p className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100 truncate">
                              {st.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              {st.source === 'template' ? 'Template' : 'Mine'} ·{' '}
                              {st.leafIds.length} targets
                              {st.wordId === null ? ' · Cross-verb' : ''}
                            </p>
                          </div>

                          {st.source === 'user' && (
                            <span
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                e.stopPropagation();
                                void onDeleteComboStory(st.id);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.stopPropagation();
                                  void onDeleteComboStory(st.id);
                                }
                              }}
                              title="Delete"
                              className="w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400 shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Selected Story Reader & Multi-Blank Quiz */}
              {selectedStory && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4 overflow-hidden min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setStoryViewMode('read')}
                        className={`h-7 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          storyViewMode === 'read'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Layers className="w-3 h-3" />
                        <span>Read</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStoryViewMode('quiz')}
                        className={`h-7 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          storyViewMode === 'quiz'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span className="tabular-nums">Quiz ({blankSlots.length})</span>
                      </button>
                    </div>

                    {speechAvailable && storyViewMode === 'read' && (
                      <button
                        type="button"
                        onClick={() => handleSpeakStory(selectedStory.content)}
                        title={isSpeaking ? 'Stop' : 'Listen'}
                        aria-label={isSpeaking ? 'Stop' : 'Listen'}
                        className={`w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                          isSpeaking
                            ? 'bg-slate-900 dark:bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Highlighted Target Leaf Summary */}
                  <div className="flex flex-wrap gap-1.5 text-[11px] min-w-0">
                    {selectedStory.leafIds.map((id) => {
                      const info = allLeavesMap.get(id);
                      if (!info) return null;
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 max-w-full px-2 py-0.5 rounded-md bg-orange-100/80 dark:bg-orange-950/60 text-orange-900 dark:text-orange-200 font-semibold overflow-hidden"
                        >
                          <span className="shrink-0">{info.leaf.icon}</span>
                          <span className="truncate">
                            {storyViewMode === 'quiz' ? info.leaf.meaning : info.leaf.phrase}
                          </span>
                        </span>
                      );
                    })}
                  </div>

                  {storyViewMode === 'read' ? (
                    <div key="story-read" className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden min-w-0 app-flip-reveal">
                      {selectedStory.segments && selectedStory.segments.length > 0 ? (
                        <ChunkSegmentView segments={selectedStory.segments} />
                      ) : (
                        <p className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 break-words">
                          {selectedStory.content}
                        </p>
                      )}
                    </div>
                  ) : (
                    /* MULTI-BLANK SIMULTANEOUS FILL-IN-THE-BLANK */
                    <form key="story-quiz" onSubmit={handleCheckMultiBlank} className="space-y-3 min-w-0 app-flip-reveal">
                      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[14px] leading-9 text-slate-800 dark:text-slate-200 break-words overflow-hidden">
                        {multiBlankParts.map((part, idx) => {
                          if (part.type === 'text') {
                            return <span key={`txt-${idx}`}>{part.text}</span>;
                          }
                          const bIdx = part.blankIndex ?? 0;
                          const grade = blankGrades[bIdx];
                          return (
                            <span key={`blk-${bIdx}`} className="inline-flex items-center max-w-full mx-1 align-baseline">
                              <input
                                type="text"
                                value={blankAnswers[bIdx] ?? ''}
                                onChange={(e) => {
                                  setBlankAnswers((prev) => ({ ...prev, [bIdx]: e.target.value }));
                                  if (blankGrades[bIdx]) {
                                    setBlankGrades((prev) => {
                                      const copy = { ...prev };
                                      delete copy[bIdx];
                                      return copy;
                                    });
                                  }
                                }}
                                placeholder={
                                  blankHintLevel > 0 && part.expectedTarget
                                    ? buildProgressiveHint(part.expectedTarget, blankHintLevel)
                                    : part.meaning
                                      ? `(${part.meaning})`
                                      : '______'
                                }
                                spellCheck={false}
                                className={`w-[148px] sm:w-[168px] max-w-full min-w-0 px-2 py-0.5 rounded-md border-b-2 text-xs font-semibold focus:outline-none transition-colors ${
                                  grade?.isCorrect
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                                    : grade && !grade.isCorrect
                                      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-400 text-rose-900 dark:text-rose-200'
                                      : 'bg-slate-50 dark:bg-slate-950 border-slate-400 dark:border-slate-600 text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900'
                                }`}
                              />
                            </span>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setBlankHintLevel((prev) => Math.min(prev + 1, 3))}
                            disabled={blankHintLevel >= 3}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span>
                              {blankHintLevel === 0
                                ? 'Hint'
                                : blankHintLevel < 3
                                  ? `Hint (${blankHintLevel}/3)`
                                  : 'Shown'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setBlankAnswers({});
                              setBlankGrades({});
                              setBlankHintLevel(0);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset</span>
                          </button>
                        </div>

                        <button
                          type="submit"
                          className="ml-auto h-9 md:h-8 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          Check
                        </button>
                      </div>

                      {Object.keys(blankGrades).length > 0 && (
                        <div
                          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                            allBlanksCorrect
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                              : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                          }`}
                        >
                          {allBlanksCorrect ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          )}
                          <div className="tabular-nums">
                            {allBlanksCorrect ? (
                              <p className="font-semibold">
                                All {blankSlots.length} correct!
                              </p>
                            ) : (
                              <p className="font-medium">
                                {Object.values(blankGrades).filter((g) => g.isCorrect).length}/
                                {blankSlots.length} correct. Try Hint.
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
