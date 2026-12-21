import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Eye, Plus, Sparkles, Volume2 } from 'lucide-react';
import { BRANCH_PALETTES, isLeafPracticed, MindmapDeck } from '../types/kkkkk';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';

interface MobileMindmapViewProps {
  deck: MindmapDeck;
  selectedLeafId: string | null;
  highlightedLeafIds?: string[];
  comboPickMode?: boolean;
  pickedLeafIds?: string[];
  isVisualRecall: boolean;
  activeAxisId: number | null;
  onSelectAxis: (axisId: number | null) => void;
  onSelectLeaf: (branchId: string, leafId: string) => void;
  onTogglePickLeaf?: (leafId: string) => void;
  onAddLeafToBranch: (branchId: string) => void;
  onClearHighlight?: () => void;
}

export const MobileMindmapView: React.FC<MobileMindmapViewProps> = ({
  deck,
  selectedLeafId,
  highlightedLeafIds = [],
  comboPickMode = false,
  pickedLeafIds = [],
  isVisualRecall,
  activeAxisId,
  onSelectLeaf,
  onTogglePickLeaf,
  onAddLeafToBranch,
  onClearHighlight,
}) => {
  const [openBranchId, setOpenBranchId] = useState<string | null>(deck.branches[0]?.id ?? null);
  const [speakingLeafId, setSpeakingLeafId] = useState<string | null>(null);
  const speechAvailable = isSpeechSupported();

  useEffect(() => () => stopSpeaking(), []);

  const handleSpeakLeaf = (leafId: string, phrase: string) => {
    if (speakingLeafId === leafId) {
      stopSpeaking();
      setSpeakingLeafId(null);
      return;
    }
    speakEnglish(phrase, {
      onStart: () => setSpeakingLeafId(leafId),
      onEnd: () => setSpeakingLeafId((prev) => (prev === leafId ? null : prev)),
      onError: () => setSpeakingLeafId(null),
    });
  };

  const highlightSet = useMemo(() => new Set(highlightedLeafIds), [highlightedLeafIds]);
  const pickedSet = useMemo(() => new Set(pickedLeafIds), [pickedLeafIds]);
  const hasStoryHighlight = highlightSet.size > 0;

  // Reset focused branch when switching deck
  useEffect(() => {
    setOpenBranchId(deck.branches[0]?.id ?? null);
  }, [deck.id]);

  // If active axis filter hides the currently open branch, smoothly focus the first matching branch
  useEffect(() => {
    if (!activeAxisId) return;
    const currentOpen = deck.branches.find((b) => b.id === openBranchId);
    const currentHasMatch = currentOpen?.leaves.some((l) => l.axisId === activeAxisId);
    if (!currentHasMatch) {
      const firstMatch = deck.branches.find((b) =>
        b.leaves.some((l) => l.axisId === activeAxisId)
      );
      setOpenBranchId(firstMatch?.id ?? null);
    }
  }, [activeAxisId, deck.branches, openBranchId]);

  const deckProgress = useMemo(() => {
    let total = 0;
    let practiced = 0;
    for (const br of deck.branches) {
      for (const leaf of br.leaves) {
        total += 1;
        if (isLeafPracticed(leaf)) practiced += 1;
      }
    }
    return {
      total,
      practiced,
      percent: total === 0 ? 0 : Math.round((practiced / total) * 100),
    };
  }, [deck.branches]);

  const toggleBranch = (branchId: string) => {
    setOpenBranchId((prev) => (prev === branchId ? null : branchId));
  };

  return (
    <div className="flex-1 min-w-0 w-full overflow-y-auto overflow-x-hidden chunk-scroll bg-transparent px-4 pt-3.5 pb-safe-nav">
      <div key={deck.id} className="max-w-3xl w-full min-w-0 mx-auto space-y-3.5 app-view-enter">
        {/* Verb Core Card + Progress + Axis Filters */}
        <section className="p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-start justify-between gap-3 min-w-0">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                  {deck.word}
                </h2>
                {isVisualRecall && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/70 text-[11px] font-semibold text-amber-800 dark:text-amber-300 shrink-0">
                    <Eye className="w-3 h-3" />
                    <span>Recall</span>
                  </span>
                )}
              </div>
              {deck.subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  {deck.subtitle}
                </p>
              )}
            </div>

            <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
              {deckProgress.practiced}/{deckProgress.total}
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={deckProgress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Deck mastery progress"
            className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
          >
            <div
              style={{ width: `${deckProgress.percent}%` }}
              className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
            />
          </div>

          {comboPickMode && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800 text-xs font-semibold text-orange-800 dark:text-orange-200">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Combo Pick ({pickedLeafIds.length}/4)</span>
            </div>
          )}

          {hasStoryHighlight && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200">
              <span>Highlight · {highlightSet.size}</span>
              {onClearHighlight && (
                <button
                  type="button"
                  onClick={onClearHighlight}
                  className="underline cursor-pointer shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </section>

        {/* Single-Focus Branch Accordions (synced motion with DataManagerView) */}
        <div className="space-y-2.5">
          {deck.branches.map((branch) => {
            const palette = BRANCH_PALETTES[branch.color] ?? BRANCH_PALETTES.blue;
            const visibleLeaves = activeAxisId
              ? branch.leaves.filter((l) => l.axisId === activeAxisId)
              : branch.leaves;
            const practicedCount = branch.leaves.filter((l) => isLeafPracticed(l)).length;
            const isOpen = openBranchId === branch.id;

            if (activeAxisId && visibleLeaves.length === 0) return null;

            return (
              <section
                key={branch.id}
                className={`w-full min-w-0 rounded-2xl bg-white dark:bg-slate-900 border transition-[border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden ${
                  isOpen
                    ? 'border-slate-300 dark:border-slate-700 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 shadow-none'
                }`}
              >
                {/* Branch Header */}
                <div className="px-4 py-3 flex items-center justify-between gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleBranch(branch.id)}
                    aria-expanded={isOpen}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left min-h-[36px] cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: palette.stroke }}
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug truncate">
                        {branch.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {practicedCount}/{branch.leaves.length}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddLeafToBranch(branch.id);
                      }}
                      title="Add phrase"
                      aria-label={`Add to ${branch.title}`}
                      className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBranch(branch.id)}
                      aria-expanded={isOpen}
                      aria-label={`Toggle ${branch.title}`}
                      className={`w-9 h-9 inline-flex items-center justify-center rounded-lg transition-colors duration-200 cursor-pointer ${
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

                {/* Phrase Grid (Smooth CSS Grid Accordion) */}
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
                      className={`px-3 pb-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isOpen ? 'translate-y-0' : '-translate-y-1.5'
                      }`}
                    >
                      {visibleLeaves.length === 0 ? (
                        <div className="py-4 text-center">
                          <button
                            type="button"
                            onClick={() => onAddLeafToBranch(branch.id)}
                            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Phrase</span>
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-stretch min-w-0">
                          {visibleLeaves.map((leaf) => {
                            const practiced = isLeafPracticed(leaf);
                            const isSelected = selectedLeafId === leaf.id;
                            const isPicked = pickedSet.has(leaf.id);
                            const isHighlighted = highlightSet.has(leaf.id);

                            return (
                              <div
                                key={leaf.id}
                                className={`flex items-center gap-1 min-w-0 w-full overflow-hidden rounded-xl border transition-all ${
                                  isPicked
                                    ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/40 ring-2 ring-orange-500/20'
                                    : isHighlighted
                                      ? 'border-amber-400 bg-amber-50/70 dark:bg-amber-950/35 ring-2 ring-amber-500/20'
                                      : isSelected
                                        ? 'border-blue-400 dark:border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 ring-2 ring-blue-500/20'
                                        : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (comboPickMode && onTogglePickLeaf) {
                                      onTogglePickLeaf(leaf.id);
                                    } else {
                                      onSelectLeaf(branch.id, leaf.id);
                                    }
                                  }}
                                  className="flex-1 flex items-center gap-2.5 px-3 py-2.5 text-left min-h-[54px] min-w-0 cursor-pointer"
                                >
                                  <span className="text-lg shrink-0" aria-hidden="true">
                                    {leaf.icon || '💬'}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100 truncate">
                                      {isVisualRecall ? '• • • • • •' : leaf.phrase}
                                    </p>
                                    {leaf.meaning && (
                                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                        {leaf.meaning}
                                      </p>
                                    )}
                                  </div>
                                  {practiced && (
                                    <span
                                      title="Done"
                                      className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0"
                                    >
                                      <Check className="w-3 h-3 stroke-[2.5]" />
                                    </span>
                                  )}
                                </button>

                                {speechAvailable && !isVisualRecall && !comboPickMode && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSpeakLeaf(leaf.id, leaf.phrase);
                                    }}
                                    title="Listen"
                                    aria-label={`Listen ${leaf.phrase}`}
                                    className={`w-8 h-8 mr-1.5 flex items-center justify-center rounded-lg shrink-0 transition-colors cursor-pointer ${
                                      speakingLeafId === leaf.id
                                        ? 'bg-slate-900 dark:bg-blue-600 text-white'
                                        : 'text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                  >
                                    <Volume2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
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
  );
};
