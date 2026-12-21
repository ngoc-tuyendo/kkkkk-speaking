import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Dices,
  Eye,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  FrameCategory,
  GlobalFrame,
  LeafItem,
  MindmapDeck,
} from '../types/kkkkk';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';
import { ChunkSegmentView } from './ChunkSegmentView';

interface FramesViewProps {
  decks: MindmapDeck[];
  activeDeck: MindmapDeck;
  globalFrames: GlobalFrame[];
  onBackToMindmap: () => void;
  onCreateFrame: (payload: {
    category: FrameCategory;
    text: string;
    meaning: string;
    contextTag: string;
  }) => Promise<void>;
  onUpdateFrame: (
    frameId: string,
    payload: {
      category: FrameCategory;
      text: string;
      meaning: string;
      contextTag: string;
    }
  ) => Promise<void>;
  onDeleteFrame: (frameId: string) => Promise<void>;
}

interface DrillLeafCard {
  deckWord: string;
  leaf: LeafItem;
}

const CONTEXT_TAG_PRESETS = ['Discussion', 'Soften', 'General', 'Close'];

const CATEGORY_META: Record<
  FrameCategory,
  {
    title: string;
    subtitle: string;
    headerBg: string;
    headerText: string;
    border: string;
    badge: string;
  }
> = {
  fixed_opener: {
    title: 'Fixed Opener',
    subtitle: 'Instant sentence starter',
    headerBg: 'bg-violet-50 dark:bg-violet-950/40',
    headerText: 'text-violet-800 dark:text-violet-300',
    border: 'border-violet-200 dark:border-violet-800/60',
    badge: 'bg-violet-100 dark:bg-violet-950/70 text-violet-800 dark:text-violet-300',
  },
  semi_fixed_opener: {
    title: 'Semi-fixed Opener',
    subtitle: 'Opinion & reason lead-in',
    headerBg: 'bg-blue-50 dark:bg-blue-950/40',
    headerText: 'text-blue-800 dark:text-blue-300',
    border: 'border-blue-200 dark:border-blue-800/60',
    badge: 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300',
  },
  closer: {
    title: 'Closer',
    subtitle: 'Softener & closing tag',
    headerBg: 'bg-teal-50 dark:bg-teal-950/40',
    headerText: 'text-teal-800 dark:text-teal-300',
    border: 'border-teal-200 dark:border-teal-800/60',
    badge: 'bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300',
  },
};

export const FramesView: React.FC<FramesViewProps> = ({
  decks,
  activeDeck,
  globalFrames,
  onBackToMindmap,
  onCreateFrame,
  onUpdateFrame,
  onDeleteFrame,
}) => {
  const [subMode, setSubMode] = useState<'library' | 'drill'>('library');
  const [showForm, setShowForm] = useState(false);
  const [editingFrame, setEditingFrame] = useState<GlobalFrame | null>(null);
  const [category, setCategory] = useState<FrameCategory>('fixed_opener');
  const [text, setText] = useState('');
  const [meaning, setMeaning] = useState('');
  const [contextTag, setContextTag] = useState('Discussion');
  const [isSaving, setIsSaving] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const speechAvailable = isSpeechSupported();

  // Drill: 1 Khung - 3 Lõi (10s per leaf)
  const [mixAllDecks, setMixAllDecks] = useState(false);
  const [lockedOpenerId, setLockedOpenerId] = useState<string>('');
  const [lockedCloserId, setLockedCloserId] = useState<string>('');
  const [drillCards, setDrillCards] = useState<DrillLeafCard[]>([]);
  const [drillIndex, setDrillIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(10);
  const [timerRunning, setTimerRunning] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [drillFinished, setDrillFinished] = useState(false);

  const groupedFrames = useMemo(
    () => ({
      fixed_opener: globalFrames.filter((f) => f.category === 'fixed_opener'),
      semi_fixed_opener: globalFrames.filter((f) => f.category === 'semi_fixed_opener'),
      closer: globalFrames.filter((f) => f.category === 'closer'),
    }),
    [globalFrames]
  );

  const openerFrames = useMemo(
    () => [...groupedFrames.fixed_opener, ...groupedFrames.semi_fixed_opener],
    [groupedFrames]
  );

  const leafPool = useMemo(() => {
    const sourceDecks = mixAllDecks ? decks : [activeDeck];
    const items: DrillLeafCard[] = [];
    sourceDecks.forEach((d) => {
      d.branches.forEach((br) => {
        br.leaves.forEach((leaf) => {
          items.push({ deckWord: d.word, leaf });
        });
      });
    });
    return items;
  }, [decks, activeDeck, mixAllDecks]);

  useEffect(() => {
    if (!lockedOpenerId && openerFrames[0]) {
      setLockedOpenerId(openerFrames[0].id);
    }
  }, [openerFrames, lockedOpenerId]);

  const drawNewDrillSet = useCallback(
    (randomizeFrame = false) => {
      stopSpeaking();
      if (randomizeFrame && openerFrames.length > 0) {
        setLockedOpenerId(openerFrames[Math.floor(Math.random() * openerFrames.length)].id);
        if (groupedFrames.closer.length > 0) {
          const useCloser = Math.random() > 0.35;
          setLockedCloserId(
            useCloser
              ? groupedFrames.closer[Math.floor(Math.random() * groupedFrames.closer.length)].id
              : ''
          );
        }
      }
      const shuffled = [...leafPool].sort(() => Math.random() - 0.5);
      setDrillCards(shuffled.slice(0, Math.min(3, shuffled.length)));
      setDrillIndex(0);
      setSecondsLeft(10);
      setShowAnswer(false);
      setDrillFinished(false);
      setTimerRunning(true);
    },
    [leafPool, openerFrames, groupedFrames.closer]
  );

  // Start drill automatically when switching into drill mode
  useEffect(() => {
    if (subMode === 'drill' && drillCards.length === 0 && leafPool.length > 0) {
      drawNewDrillSet(false);
    }
    if (subMode !== 'drill') {
      setTimerRunning(false);
    }
  }, [subMode, drillCards.length, leafPool.length, drawNewDrillSet]);

  // 10-second countdown tick
  useEffect(() => {
    if (!timerRunning || subMode !== 'drill' || drillFinished) return;
    if (secondsLeft <= 0) {
      setTimerRunning(false);
      return;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, subMode, secondsLeft, drillFinished]);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const handleSpeak = (id: string, spokenText: string) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    speakEnglish(spokenText, {
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId((prev) => (prev === id ? null : prev)),
      onError: () => setSpeakingId(null),
    });
  };

  const openAddForm = (defaultCategory: FrameCategory = 'fixed_opener') => {
    setEditingFrame(null);
    setCategory(defaultCategory);
    setText('');
    setMeaning('');
    setContextTag('Discussion');
    setShowForm(true);
  };

  const openEditForm = (frame: GlobalFrame) => {
    setEditingFrame(frame);
    setCategory(frame.category);
    setText(frame.text);
    setMeaning(frame.meaning);
    setContextTag(frame.contextTag || 'General');
    setShowForm(true);
  };

  const handleSubmitFrame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || isSaving) return;
    setIsSaving(true);
    try {
      const payload = {
        category,
        text: text.trim(),
        meaning: meaning.trim(),
        contextTag: contextTag.trim() || 'General',
      };
      if (editingFrame) {
        await onUpdateFrame(editingFrame.id, payload);
      } else {
        await onCreateFrame(payload);
      }
      setShowForm(false);
      setEditingFrame(null);
      setText('');
      setMeaning('');
    } finally {
      setIsSaving(false);
    }
  };

  const lockedOpener = openerFrames.find((f) => f.id === lockedOpenerId) ?? openerFrames[0] ?? null;
  const lockedCloser = groupedFrames.closer.find((f) => f.id === lockedCloserId) ?? null;
  const activeCard = drillCards[drillIndex] ?? null;

  const handleNextDrillCard = () => {
    stopSpeaking();
    if (drillIndex + 1 >= drillCards.length) {
      setDrillFinished(true);
      setTimerRunning(false);
      return;
    }
    setDrillIndex((prev) => prev + 1);
    setSecondsLeft(10);
    setShowAnswer(false);
    setTimerRunning(true);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-transparent overflow-hidden">
      {/* Sub-header Bar */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/80 shrink-0">
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToMindmap}
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0" aria-hidden="true" />

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-tight truncate">
                Frames
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                {globalFrames.length} frames · {decks.length} verbs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setSubMode('library')}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  subMode === 'library'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Library
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubMode('drill');
                  drawNewDrillSet(false);
                }}
                className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  subMode === 'drill'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>1-Frame Drill</span>
              </button>
            </div>

            {subMode === 'library' && (
              <button
                type="button"
                onClick={() => openAddForm('fixed_opener')}
                className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div
        key={subMode}
        className="flex-1 overflow-y-auto chunk-scroll px-4 sm:px-6 pt-4 sm:py-6 pb-safe-nav md:pb-8 app-view-enter"
      >
        {subMode === 'library' ? (
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Inline Add / Edit Frame Form */}
            {showForm && (
              <form
                onSubmit={(e) => void handleSubmitFrame(e)}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 app-view-enter"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {editingFrame ? 'Edit Frame' : 'New Frame'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Type
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as FrameCategory)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
                    >
                      <option value="fixed_opener">Fixed Opener</option>
                      <option value="semi_fixed_opener">Semi-fixed Opener</option>
                      <option value="closer">Closer</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Phrase *
                    </label>
                    <input
                      type="text"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="e.g. Come to think of it,"
                      required
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Meaning
                    </label>
                    <input
                      type="text"
                      value={meaning}
                      onChange={(e) => setMeaning(e.target.value)}
                      placeholder="Short meaning"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tag
                    </label>
                    <input
                      type="text"
                      list="context-tag-options"
                      value={contextTag}
                      onChange={(e) => setContextTag(e.target.value)}
                      placeholder="Discussion"
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <datalist id="context-tag-options">
                      {CONTEXT_TAG_PRESETS.map((tag) => (
                        <option key={tag} value={tag} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!text.trim() || isSaving}
                    className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {/* 3-Column Frames Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
              {(['fixed_opener', 'semi_fixed_opener', 'closer'] as FrameCategory[]).map((cat) => {
                const meta = CATEGORY_META[cat];
                const items = groupedFrames[cat];

                return (
                  <section
                    key={cat}
                    className="flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs"
                  >
                    <div className={`px-4 py-3.5 border-b ${meta.border} ${meta.headerBg}`}>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className={`text-sm font-extrabold ${meta.headerText}`}>
                          {meta.title} ({items.length})
                        </h2>
                        <button
                          type="button"
                          onClick={() => openAddForm(cat)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white/85 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-900 ${meta.headerText} cursor-pointer`}
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add</span>
                        </button>
                      </div>
                      <p className="text-[11.5px] text-slate-600 dark:text-slate-400 mt-0.5">{meta.subtitle}</p>
                    </div>

                    <div className="flex-1 divide-y divide-slate-100 dark:divide-slate-800">
                      {items.map((frame) => (
                        <div
                          key={frame.id}
                          className="p-3.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors flex items-start justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100 leading-snug">
                              {frame.text}
                            </p>
                            {frame.meaning && (
                              <p className="text-xs text-slate-600 dark:text-slate-400">{frame.meaning}</p>
                            )}
                            <p className="text-[11px] text-slate-400 dark:text-slate-500">
                              {frame.contextTag}
                              {frame.isDefault ? ' · Default' : ' · Custom'}
                            </p>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            {speechAvailable && (
                              <button
                                type="button"
                                onClick={() => handleSpeak(frame.id, frame.text)}
                                title="Listen"
                                className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                                  speakingId === frame.id
                                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                                    : 'text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200'
                                }`}
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditForm(frame)}
                              title="Edit"
                              className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteFrame(frame.id)}
                              title="Delete"
                              className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        ) : (
          /* 1 KHUNG - 3 LÕI (1 PHÚT) REFLEX DRILL */
          <div className="max-w-3xl mx-auto space-y-5">
            {/* Locked Frame Configuration Card */}
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Locked Frame
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    10s per core · Speak aloud
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={mixAllDecks}
                      onChange={(e) => setMixAllDecks(e.target.checked)}
                      className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <span>Mix All ({decks.length})</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => drawNewDrillSet(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5 text-violet-600" />
                    <span>Random</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-violet-700 mb-1">
                    Opener
                  </label>
                  <select
                    value={lockedOpener?.id ?? ''}
                    onChange={(e) => setLockedOpenerId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-violet-200 bg-violet-50/40 text-xs font-semibold text-slate-900"
                  >
                    <optgroup label="Fixed Opener">
                      {groupedFrames.fixed_opener.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.text} — {f.meaning}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Semi-fixed Opener">
                      {groupedFrames.semi_fixed_opener.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.text} — {f.meaning}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-teal-700 mb-1">
                    Closer
                  </label>
                  <select
                    value={lockedCloserId}
                    onChange={(e) => setLockedCloserId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-teal-200 bg-teal-50/40 text-xs font-semibold text-slate-900"
                  >
                    <option value="">None</option>
                    {groupedFrames.closer.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.text} — {f.meaning}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Prominent Locked Frame Formula Banner */}
              {lockedOpener && (
                <div className="p-3.5 rounded-xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                    <span className="px-2.5 py-1 rounded-lg bg-violet-500/30 border border-violet-400/40 text-violet-100">
                      {lockedOpener.text}
                    </span>
                    <span className="text-slate-400 font-mono">+</span>
                    <span className="px-2.5 py-1 rounded-lg bg-orange-500/30 border border-orange-400/50 text-orange-200">
                      [ CORE #{Math.min(drillIndex + 1, drillCards.length)} ]
                    </span>
                    {lockedCloser && (
                      <>
                        <span className="text-slate-400 font-mono">+</span>
                        <span className="px-2.5 py-1 rounded-lg bg-teal-500/30 border border-teal-400/40 text-teal-100">
                          {lockedCloser.text}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-xs text-slate-300">
                    {lockedOpener.meaning}
                    {lockedCloser ? ` · ${lockedCloser.meaning}` : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Active Reflex Card OR Completion Screen */}
            {drillFinished ? (
              <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6 stroke-[2.5]" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Done!
                  </h3>
                  <p className="text-xs text-slate-600">
                    3 cores drilled with &quot;{lockedOpener?.text}&quot;
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => drawNewDrillSet(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Keep Frame
                  </button>
                  <button
                    type="button"
                    onClick={() => drawNewDrillSet(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    <span>New Frame</span>
                  </button>
                </div>
              </div>
            ) : activeCard ? (
              <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5">
                {/* Progress & 10s Countdown Header */}
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    {drillCards.map((c, idx) => (
                      <span
                        key={c.leaf.id}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold tabular-nums ${
                          idx === drillIndex
                            ? 'bg-slate-900 text-white'
                            : idx < drillIndex
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        Core {idx + 1}/3
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-mono text-sm font-bold tabular-nums ${
                        secondsLeft <= 3
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{secondsLeft}s</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setTimerRunning((prev) => !prev)}
                      title={timerRunning ? 'Pause' : 'Resume'}
                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSecondsLeft(10);
                        setTimerRunning(true);
                      }}
                      title="Reset 10s"
                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 10s Progress Bar */}
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${(secondsLeft / 10) * 100}%` }}
                    className={`h-full rounded-full transition-all duration-300 ${
                      secondsLeft <= 3 ? 'bg-rose-500' : 'bg-blue-600'
                    }`}
                  />
                </div>

                {/* Visual Recall Prompt */}
                <div className="py-6 text-center space-y-3">
                  <div className="w-20 h-20 rounded-3xl bg-orange-50 border border-orange-200/80 flex items-center justify-center text-5xl mx-auto">
                    {activeCard.leaf.icon}
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-400">
                      Verb: {activeCard.deckWord} · 10s recall
                    </p>
                    <h3 className="text-2xl font-extrabold text-slate-900">
                      {activeCard.leaf.meaning}
                    </h3>
                  </div>

                  {/* Revealed Answer Box */}
                  {showAnswer && (
                    <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left space-y-2.5 max-w-xl mx-auto">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-extrabold text-orange-800">
                          {activeCard.leaf.phrase}
                        </span>
                        {speechAvailable && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSpeak(
                                `drill-${activeCard.leaf.id}`,
                                `${lockedOpener?.text ?? ''} I need to ${activeCard.leaf.phrase} ${
                                  lockedCloser?.text ?? ''
                                }`
                              )
                            }
                            title="Listen"
                            aria-label="Listen"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 shrink-0 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {lockedOpener && (
                        <ChunkSegmentView
                          segments={[
                            {
                              type:
                                lockedOpener.category === 'fixed_opener' ? 'fixed' : 'semi-fixed',
                              text: lockedOpener.text,
                            },
                            { type: 'text', text: 'I should' },
                            { type: 'core', text: activeCard.leaf.phrase.replace(/\bone's\b/gi, 'my') },
                            ...(lockedCloser
                              ? [{ type: 'closer' as const, text: lockedCloser.text }]
                              : []),
                          ]}
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAnswer((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showAnswer ? 'Hide' : 'Reveal'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNextDrillCard}
                    className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    {drillIndex + 1 >= drillCards.length ? 'Finish' : 'Next →'}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};
