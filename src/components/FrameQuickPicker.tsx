import React, { useMemo, useRef, useState } from 'react';
import { LayoutGrid, List, Search, X } from 'lucide-react';
import type { FrameCategory, GlobalFrame } from '../types/kkkkk';

interface FrameQuickPickerProps {
  frames: GlobalFrame[];
  onSelectFrame: (frame: GlobalFrame) => void;
  className?: string;
}

const CATEGORY_TABS: {
  id: FrameCategory;
  label: string;
  activeTabClass: string;
  chipClass: string;
  dotClass: string;
  rowTitleClass: string;
}[] = [
  {
    id: 'fixed_opener',
    label: 'Fixed',
    activeTabClass:
      'bg-violet-50 dark:bg-violet-950/70 text-violet-700 dark:text-violet-200 border-violet-200 dark:border-violet-800',
    chipClass:
      'bg-violet-50/90 dark:bg-violet-950/50 border-violet-200/80 dark:border-violet-800/80 text-violet-800 dark:text-violet-200 hover:bg-violet-100 dark:hover:bg-violet-900/60',
    dotClass: 'bg-violet-500',
    rowTitleClass: 'text-violet-800 dark:text-violet-200',
  },
  {
    id: 'semi_fixed_opener',
    label: 'Semi-fixed',
    activeTabClass:
      'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-200 border-blue-200 dark:border-blue-800',
    chipClass:
      'bg-blue-50/90 dark:bg-blue-950/50 border-blue-200/80 dark:border-blue-800/80 text-blue-800 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/60',
    dotClass: 'bg-blue-500',
    rowTitleClass: 'text-blue-800 dark:text-blue-200',
  },
  {
    id: 'closer',
    label: 'Closer',
    activeTabClass:
      'bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-200 border-teal-200 dark:border-teal-800',
    chipClass:
      'bg-teal-50/90 dark:bg-teal-950/50 border-teal-200/80 dark:border-teal-800/80 text-teal-800 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-teal-900/60',
    dotClass: 'bg-teal-500',
    rowTitleClass: 'text-teal-800 dark:text-teal-200',
  },
];

const CATEGORY_MAP = Object.fromEntries(
  CATEGORY_TABS.map((tab) => [tab.id, tab])
) as Record<FrameCategory, (typeof CATEGORY_TABS)[number]>;

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export const FrameQuickPicker: React.FC<FrameQuickPickerProps> = ({
  frames,
  onSelectFrame,
  className = '',
}) => {
  const [activeCategory, setActiveCategory] = useState<FrameCategory>('fixed_opener');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'chips' | 'list'>('chips');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const grouped = useMemo(() => {
    const counts: Record<FrameCategory, GlobalFrame[]> = {
      fixed_opener: [],
      semi_fixed_opener: [],
      closer: [],
    };
    for (const frame of frames) {
      counts[frame.category]?.push(frame);
    }
    return counts;
  }, [frames]);

  const normalizedQuery = useMemo(() => normalizeSearch(searchQuery), [searchQuery]);
  const isSearching = normalizedQuery.length > 0;

  const visibleFrames = useMemo(() => {
    if (isSearching) {
      return frames.filter((frame) => {
        const haystack = normalizeSearch(
          `${frame.text} ${frame.meaning || ''} ${frame.contextTag || ''}`
        );
        return haystack.includes(normalizedQuery);
      });
    }
    return grouped[activeCategory];
  }, [frames, grouped, activeCategory, isSearching, normalizedQuery]);

  const handleToggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setSearchQuery('');
    } else {
      setSearchOpen(true);
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  };

  return (
    <div
      className={`rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-2 space-y-2 min-w-0 ${className}`}
    >
      {/* Top Toolbar: 3 Category Tabs + View Toggle + Search Toggle */}
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <div className="flex items-center gap-1 overflow-x-auto chunk-scroll min-w-0">
          {CATEGORY_TABS.map((tab) => {
            const count = grouped[tab.id].length;
            const isActive = !isSearching && activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveCategory(tab.id);
                  if (searchQuery) setSearchQuery('');
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? tab.activeTabClass
                    : 'bg-white/70 dark:bg-slate-900/70 border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${tab.dotClass}`} />
                <span>{tab.label}</span>
                <span className="text-[10px] opacity-70 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode((prev) => (prev === 'chips' ? 'list' : 'chips'))}
            title={viewMode === 'chips' ? 'Show meanings' : 'Compact chips'}
            aria-label={viewMode === 'chips' ? 'Show meanings' : 'Compact chips'}
            className={`w-8 h-8 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'bg-slate-200/90 dark:bg-slate-700 text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {viewMode === 'chips' ? (
              <List className="w-3.5 h-3.5" />
            ) : (
              <LayoutGrid className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleSearch}
            title="Search frames"
            aria-label="Search frames"
            className={`w-8 h-8 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
              searchOpen || isSearching
                ? 'bg-slate-200/90 dark:bg-slate-700 text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Expandable Search Input */}
      {searchOpen && (
        <div className="relative min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search frame, meaning, or tag..."
            className="w-full h-9 md:h-8 pl-8 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="w-6 h-6 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Scrollable Frames Area */}
      <div className="max-h-[144px] overflow-y-auto chunk-scroll pr-0.5 min-w-0">
        {visibleFrames.length === 0 ? (
          <p className="py-4 text-center text-[11px] text-slate-400 dark:text-slate-500">
            {isSearching ? 'No matching frames.' : 'No frames in this category.'}
          </p>
        ) : viewMode === 'chips' ? (
          <div className="flex flex-wrap gap-1.5">
            {visibleFrames.map((frame) => {
              const style = CATEGORY_MAP[frame.category];
              const tooltip = [frame.meaning, frame.contextTag].filter(Boolean).join(' · ');
              return (
                <button
                  key={frame.id}
                  type="button"
                  title={tooltip || undefined}
                  onClick={() => onSelectFrame(frame)}
                  className={`max-w-full truncate px-2.5 py-1 rounded-lg border text-[11.5px] font-medium transition-colors cursor-pointer ${style.chipClass}`}
                >
                  {frame.text}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-1">
            {visibleFrames.map((frame) => {
              const style = CATEGORY_MAP[frame.category];
              return (
                <button
                  key={frame.id}
                  type="button"
                  onClick={() => onSelectFrame(frame)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900/90 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800 transition-colors cursor-pointer flex items-start justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dotClass}`} />
                      <span className={`text-[12px] font-semibold truncate ${style.rowTitleClass}`}>
                        {frame.text}
                      </span>
                    </div>
                    {frame.meaning && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate pl-3">
                        {frame.meaning}
                      </p>
                    )}
                  </div>
                  {frame.contextTag && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {frame.contextTag}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
