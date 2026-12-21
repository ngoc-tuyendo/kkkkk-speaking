import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpenText,
  CheckCircle2,
  Flame,
  ListOrdered,
  Network,
  PenLine,
  Sparkles,
  Upload,
  User,
  Volume2,
} from 'lucide-react';
import {
  BRANCH_PALETTES,
  ComboStory,
  isLeafPracticed,
  MindmapDeck,
} from '../types/kkkkk';
import type {
  AppModule,
  PracticeLog,
  PresentationTrack,
} from '../types/presentation';
import { BRAND_NAME, BRAND_TAGLINE } from '../utils/brandAssets';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';

interface WelcomeDashboardViewProps {
  decks: MindmapDeck[];
  tracks: PresentationTrack[];
  practiceLogs: PracticeLog[];
  comboStories: ComboStory[];
  profileName: string;
  profileAvatar: string;
  onNavigateModule: (mod: AppModule) => void;
  onOpenDeck: (deckId: string) => void;
  onOpenTrack: (trackId: string) => void;
  onOpenImport: () => void;
  onOpenSettings: () => void;
}

interface RecentSentenceItem {
  id: string;
  text: string;
  sourceLabel: string;
  timestamp: number;
}

function getGreetingByHour(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function toDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function getDayShort(date: Date): string {
  return DAY_LABELS[date.getDay()];
}

export const WelcomeDashboardView: React.FC<WelcomeDashboardViewProps> = ({
  decks,
  tracks,
  practiceLogs,
  comboStories,
  profileName,
  profileAvatar,
  onNavigateModule,
  onOpenDeck,
  onOpenTrack,
  onOpenImport,
  onOpenSettings,
}) => {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const speechAvailable = isSpeechSupported();

  const displayName = profileName.trim() || BRAND_NAME;
  const profileInitials = useMemo(() => {
    const clean = profileName.trim();
    if (!clean) return '';
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return `${words[0][0] ?? ''}${words[words.length - 1][0] ?? ''}`.toUpperCase();
  }, [profileName]);

  useEffect(() => () => stopSpeaking(), []);

  const greeting = useMemo(() => getGreetingByHour(new Date().getHours()), []);

  const stats = useMemo(() => {
    let totalLeaves = 0;
    let practicedLeaves = 0;
    let quizPassedLeaves = 0;
    let mindmapSentences = 0;

    const activityTimestamps: number[] = [];
    const recentItems: RecentSentenceItem[] = [];

    const deckSummaries = decks.map((deck) => {
      let deckTotal = 0;
      let deckPracticed = 0;
      let deckNotes = 0;

      for (const branch of deck.branches) {
        for (const leaf of branch.leaves) {
          deckTotal += 1;
          totalLeaves += 1;
          const practiced = isLeafPracticed(leaf);
          if (practiced) {
            deckPracticed += 1;
            practicedLeaves += 1;
          }
          if (leaf.quizPassed) {
            quizPassedLeaves += 1;
          }
          for (const ex of leaf.userExamples) {
            deckNotes += 1;
            mindmapSentences += 1;
            const ts = typeof ex.createdAt === 'number' && Number.isFinite(ex.createdAt)
              ? ex.createdAt
              : Date.now();
            activityTimestamps.push(ts);
            if (ex.text.trim()) {
              recentItems.push({
                id: `leaf-${deck.id}-${leaf.id}-${ex.id}`,
                text: ex.text.trim(),
                sourceLabel: `Mindmap · ${deck.word}`,
                timestamp: ts,
              });
            }
          }
        }
      }

      const percent = deckTotal > 0 ? Math.round((deckPracticed / deckTotal) * 100) : 0;
      return {
        id: deck.id,
        word: deck.word,
        total: deckTotal,
        practiced: deckPracticed,
        notes: deckNotes,
        percent,
      };
    });

    // Tracks stats
    let totalCards = 0;
    let masteredCards = 0;
    let familiarCards = 0;
    let totalReviews = 0;

    const trackSummaries = tracks.map((track) => {
      let tTotal = 0;
      let tMastered = 0;
      let tFamiliar = 0;
      for (const act of track.acts) {
        for (const card of act.cards) {
          tTotal += 1;
          totalCards += 1;
          totalReviews += card.reviewCount ?? 0;
          if (card.masteryLevel === 2) {
            tMastered += 1;
            masteredCards += 1;
          } else if (card.masteryLevel === 1) {
            tFamiliar += 1;
            familiarCards += 1;
          }
        }
      }
      const learned = tMastered + tFamiliar;
      const percent = tTotal > 0 ? Math.round((learned / tTotal) * 100) : 0;
      return {
        id: track.id,
        name: track.name,
        total: tTotal,
        mastered: tMastered,
        familiar: tFamiliar,
        practice: Math.max(0, tTotal - learned),
        percent,
      };
    });

    // Practice logs (Builder + Track cards)
    for (const log of practiceLogs) {
      const parsed = Date.parse(log.createdAt);
      const ts = Number.isFinite(parsed) ? parsed : Date.now();
      activityTimestamps.push(ts);
      if (log.customSentence.trim()) {
        recentItems.push({
          id: `log-${log.id}`,
          text: log.customSentence.trim(),
          sourceLabel: log.sourceType === 'builder' ? 'Builder' : 'Tracks',
          timestamp: ts,
        });
      }
    }

    // User Combo Stories
    const userStories = comboStories.filter((s) => s.source === 'user');
    for (const story of userStories) {
      const parsed = Date.parse(story.createdAt);
      if (Number.isFinite(parsed)) {
        activityTimestamps.push(parsed);
      }
    }

    // 7-day activity & streak calculation
    const countsByDay = new Map<string, number>();
    for (const ts of activityTimestamps) {
      const key = toDayKey(ts);
      countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
    }

    const now = new Date();
    const todayKey = toDayKey(now.getTime());
    const todayCount = countsByDay.get(todayKey) ?? 0;

    const last7Days: { key: string; label: string; count: number; isToday: boolean }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = toDayKey(d.getTime());
      last7Days.push({
        key,
        label: getDayShort(d),
        count: countsByDay.get(key) ?? 0,
        isToday: i === 0,
      });
    }

    const weekTotal = last7Days.reduce((sum, d) => sum + d.count, 0);
    const maxDayCount = Math.max(1, ...last7Days.map((d) => d.count));

    // Consecutive streak ending today (or yesterday if today hasn't started yet)
    let streakDays = 0;
    const cursor = new Date(now);
    cursor.setHours(12, 0, 0, 0);
    if ((countsByDay.get(toDayKey(cursor.getTime())) ?? 0) === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while ((countsByDay.get(toDayKey(cursor.getTime())) ?? 0) > 0) {
      streakDays += 1;
      cursor.setDate(cursor.getDate() - 1);
      if (streakDays > 365) break;
    }

    // Overall progress across Mindmaps + Tracks
    const totalUnits = totalLeaves + totalCards;
    const completedUnits = practicedLeaves + masteredCards + familiarCards;
    const overallPercent = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;
    const mindmapPercent = totalLeaves > 0 ? Math.round((practicedLeaves / totalLeaves) * 100) : 0;
    const trackPercent =
      totalCards > 0 ? Math.round(((masteredCards + familiarCards) / totalCards) * 100) : 0;

    recentItems.sort((a, b) => b.timestamp - a.timestamp);

    return {
      totalLeaves,
      practicedLeaves,
      quizPassedLeaves,
      mindmapPercent,
      totalCards,
      masteredCards,
      familiarCards,
      trackPercent,
      totalReviews,
      totalSentences: mindmapSentences + practiceLogs.length,
      userStoriesCount: userStories.length,
      overallPercent,
      completedUnits,
      totalUnits,
      todayCount,
      weekTotal,
      streakDays,
      last7Days,
      maxDayCount,
      deckSummaries,
      trackSummaries,
      recentSentences: recentItems.slice(0, 4),
    };
  }, [decks, tracks, practiceLogs, comboStories]);

  const handleSpeak = (id: string, text: string) => {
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

  // Overall progress SVG ring metrics
  const ringSize = 84;
  const ringStroke = 6;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - stats.overallPercent / 100);

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden chunk-scroll bg-transparent">
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 pt-4 sm:py-6 pb-safe-nav md:pb-8 space-y-4 sm:space-y-5 app-view-enter">
        {/* 1. Welcome Hero + Overall Progress Gauge */}
        <section className="p-4 sm:p-5 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between gap-4 min-w-0">
            <div className="flex items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={onOpenSettings}
                title="Edit profile"
                aria-label="Edit profile in Settings"
                className="w-12 h-12 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 shadow-xs flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                {profileAvatar ? (
                  <img
                    src={profileAvatar}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : profileInitials ? (
                  <span className="text-sm font-extrabold tracking-tight text-slate-700 dark:text-slate-200 select-none">
                    {profileInitials}
                  </span>
                ) : (
                  <User className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                )}
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {greeting}
                  </span>
                  {stats.streakDays > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/60 border border-orange-200/80 dark:border-orange-800/70 text-[11px] font-bold text-orange-700 dark:text-orange-300 tabular-nums">
                      <Flame className="w-3 h-3" />
                      <span>{stats.streakDays}d</span>
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight mt-0.5 truncate">
                  {displayName}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {BRAND_TAGLINE}
                </p>
              </div>
            </div>

            {/* Overall Mastery Circular Gauge */}
            <div
              className="relative w-[84px] h-[84px] shrink-0 flex flex-col items-center justify-center"
              aria-label={`Overall progress ${stats.overallPercent}%`}
            >
              <svg
                width={ringSize}
                height={ringSize}
                viewBox={`0 0 ${ringSize} ${ringSize}`}
                className="absolute inset-0 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  strokeWidth={ringStroke}
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={ringRadius}
                  fill="none"
                  strokeWidth={ringStroke}
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="stroke-emerald-500 dark:stroke-emerald-400 transition-[stroke-dashoffset] duration-700 ease-out"
                />
              </svg>
              <span className="relative text-lg font-extrabold tabular-nums text-slate-900 dark:text-white leading-none">
                {stats.overallPercent}%
              </span>
              <span className="relative text-[10px] font-semibold text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                {stats.completedUnits}/{stats.totalUnits}
              </span>
            </div>
          </div>
        </section>

        {/* 2. 4 Compact KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Mindmap Phrases */}
          <button
            type="button"
            onClick={() => onNavigateModule('mindmap')}
            className="p-3.5 sm:p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 text-left space-y-2.5 transition-colors cursor-pointer min-w-0 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 truncate">
                Mindmap
              </span>
              <span className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-center shrink-0">
                <Network className="w-3.5 h-3.5" />
              </span>
            </div>
            <div>
              <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white leading-none">
                {stats.practicedLeaves}
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-0.5">
                  /{stats.totalLeaves}
                </span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                {decks.length} words · {stats.mindmapPercent}%
              </p>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${stats.mindmapPercent}%` }}
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              />
            </div>
          </button>

          {/* Track Cards */}
          <button
            type="button"
            onClick={() => onNavigateModule('flow')}
            className="p-3.5 sm:p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 text-left space-y-2.5 transition-colors cursor-pointer min-w-0 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 truncate">
                Tracks
              </span>
              <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 inline-flex items-center justify-center shrink-0">
                <ListOrdered className="w-3.5 h-3.5" />
              </span>
            </div>
            <div>
              <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white leading-none">
                {stats.masteredCards}
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-0.5">
                  /{stats.totalCards}
                </span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                Mastered · {stats.familiarCards} familiar
              </p>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${stats.trackPercent}%` }}
                className="h-full rounded-full bg-blue-500 transition-all duration-500"
              />
            </div>
          </button>

          {/* Written Sentences */}
          <button
            type="button"
            onClick={() => onNavigateModule('builder')}
            className="p-3.5 sm:p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 text-left space-y-2.5 transition-colors cursor-pointer min-w-0 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 truncate">
                Sentences
              </span>
              <span className="w-7 h-7 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 inline-flex items-center justify-center shrink-0">
                <PenLine className="w-3.5 h-3.5" />
              </span>
            </div>
            <div>
              <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white leading-none">
                {stats.totalSentences}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                Today {stats.todayCount} · 7d {stats.weekTotal}
              </p>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                style={{ width: `${Math.min(100, stats.todayCount * 20)}%` }}
                className="h-full rounded-full bg-orange-500 transition-all duration-500"
              />
            </div>
          </button>

          {/* Quiz & Stories */}
          <button
            type="button"
            onClick={() => onNavigateModule('mindmap')}
            className="p-3.5 sm:p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 text-left space-y-2.5 transition-colors cursor-pointer min-w-0 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 truncate">
                Quiz &amp; Stories
              </span>
              <span className="w-7 h-7 rounded-lg bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 inline-flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
            </div>
            <div>
              <p className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white leading-none">
                {stats.quizPassedLeaves}
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 ml-1">
                  quiz
                </span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                {stats.userStoriesCount} stories
              </p>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                style={{
                  width: `${
                    stats.totalLeaves > 0
                      ? Math.round((stats.quizPassedLeaves / stats.totalLeaves) * 100)
                      : 0
                  }%`,
                }}
                className="h-full rounded-full bg-violet-500 transition-all duration-500"
              />
            </div>
          </button>
        </section>

        {/* 3. Mindmaps Progress + 7-Day Activity */}
        <section className="grid grid-cols-1 lg:grid-cols-5 gap-3.5 items-stretch">
          {/* Mindmap Decks Progress */}
          <div className="lg:col-span-3 p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 flex flex-col gap-3 min-w-0 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Network className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  Mindmaps
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenImport}
                className="h-7 inline-flex items-center gap-1 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors shrink-0 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span>Import</span>
              </button>
            </div>

            {stats.deckSummaries.length === 0 ? (
              <div className="py-8 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-2.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No mindmaps yet.
                </p>
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="h-8 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {stats.deckSummaries.map((deck, idx) => {
                  const colorKeys = ['blue', 'orange', 'green', 'purple'] as const;
                  const palette = BRANCH_PALETTES[colorKeys[idx % colorKeys.length]];
                  return (
                    <button
                      key={deck.id}
                      type="button"
                      onClick={() => onOpenDeck(deck.id)}
                      className="w-full p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/45 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800 text-left transition-colors cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${palette.dot}`} />
                          <span className="text-xs font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                            {deck.word}
                          </span>
                          {deck.percent === 100 && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                        </div>
                        <span className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                          {deck.practiced}/{deck.total} · {deck.percent}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700/80 overflow-hidden">
                        <div
                          style={{ width: `${deck.percent}%` }}
                          className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 7-Day Activity Bar Chart */}
          <div className="lg:col-span-2 p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 flex flex-col justify-between gap-4 min-w-0 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Flame className="w-4 h-4 text-orange-500 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  7-Day Activity
                </h2>
              </div>
              <span className="text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {stats.weekTotal}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
              {stats.last7Days.map((day) => {
                const heightPct =
                  day.count > 0 ? Math.max(18, Math.round((day.count / stats.maxDayCount) * 100)) : 8;
                return (
                  <div
                    key={day.key}
                    className="flex flex-col items-center justify-end gap-1.5 h-full min-w-0"
                  >
                    <span className="text-[10px] font-semibold tabular-nums text-slate-400 dark:text-slate-500 h-3.5 leading-none">
                      {day.count > 0 ? day.count : ''}
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[26px] rounded-t-lg rounded-b-sm transition-all duration-500 ${
                          day.count > 0
                            ? day.isToday
                              ? 'bg-blue-600 dark:bg-blue-500'
                              : 'bg-emerald-500/85 dark:bg-emerald-500/80'
                            : 'bg-slate-100 dark:bg-slate-800'
                        }`}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-semibold leading-none ${
                        day.isToday
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {stats.todayCount > 0
                ? `${stats.todayCount} today · Keep it up!`
                : 'No activity today yet.'}
            </p>
          </div>
        </section>

        {/* 4. Tracks Mastery Overview (if any tracks exist) */}
        {stats.trackSummaries.length > 0 && (
          <section className="p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ListOrdered className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  Tracks
                </h2>
              </div>
              <div className="hidden sm:flex items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Mastered
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  Familiar
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {stats.trackSummaries.map((track) => {
                const masteredPct = track.total > 0 ? (track.mastered / track.total) * 100 : 0;
                const familiarPct = track.total > 0 ? (track.familiar / track.total) * 100 : 0;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => onOpenTrack(track.id)}
                    className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/45 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800 text-left transition-colors cursor-pointer space-y-2 min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {track.name}
                      </span>
                      <span className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {track.mastered + track.familiar}/{track.total}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-700/80 overflow-hidden flex">
                      <div
                        style={{ width: `${masteredPct}%` }}
                        className="h-full bg-emerald-500 transition-all duration-500"
                      />
                      <div
                        style={{ width: `${familiarPct}%` }}
                        className="h-full bg-amber-400 transition-all duration-500"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 5. Recent Sentences (Quick Shadowing Review) */}
        {stats.recentSentences.length > 0 && (
          <section className="p-4 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 space-y-3 shadow-xs">
            <div className="flex items-center gap-2">
              <BookOpenText className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recent
              </h2>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.recentSentences.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 first:pt-0.5 last:pb-0.5 flex items-start justify-between gap-2.5 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] leading-relaxed text-slate-800 dark:text-slate-200 break-words">
                      {item.text}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums truncate">
                      {item.sourceLabel} ·{' '}
                      {new Date(item.timestamp).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                  </div>
                  {speechAvailable && (
                    <button
                      type="button"
                      onClick={() => handleSpeak(item.id, item.text)}
                      title="Listen"
                      aria-label="Listen"
                      className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                        speakingId === item.id
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
