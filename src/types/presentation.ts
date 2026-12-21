export type ActColorTheme = 'blue' | 'indigo' | 'amber' | 'emerald';
export type MasteryLevel = 0 | 1 | 2; // 0: Needs Practice, 1: Familiar, 2: Mastered
export type ChunkSlotType = 'OPENER' | 'CORE' | 'CLOSER';
export type ChunkDomain = 'academic';
export type PracticeLogSource = 'formula_card' | 'builder' | 'mindmap_leaf';
export type AppTheme = 'light' | 'dark';
export type TtsRate = 0.75 | 1 | 1.2;
export type AppModule = 'home' | 'mindmap' | 'flow' | 'builder' | 'walking' | 'data';

export type MnemonicPresetKey =
  | 'spotlight'
  | 'twist'
  | 'pipeline'
  | 'parallel'
  | 'balance'
  | 'lens'
  | 'compass'
  | 'dialogue'
  | 'scope'
  | 'bottleneck'
  | 'layers'
  | 'pattern'
  | 'scale'
  | 'shield'
  | 'expand'
  | 'roadmap';

export interface FormulaCard {
  id: string;
  actId: string;
  intentTag: string;
  icon: string;
  fullTemplate: string;
  rhythmBeat: string;
  openerText: string;
  coreText: string;
  closerText: string;
  exampleAcademic: string;
  imageUrl: string;
  masteryLevel: MasteryLevel;
  reviewCount: number;
  sortOrder?: number;
}

export interface PresentationAct {
  id: string;
  trackId: string;
  actNumber: number;
  title: string;
  icon: string;
  illustrationSvg: string;
  colorTheme: ActColorTheme;
  cards: FormulaCard[];
}

export interface PresentationTrack {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  acts: PresentationAct[];
}

export interface ChunkBankItem {
  id: string;
  slotType: ChunkSlotType;
  categoryTag: string;
  domain: ChunkDomain;
  icon: string;
  phrase: string;
  trackId: string | null;
  visualHint: string;
}

export interface PracticeLog {
  id: string;
  cardId: string | null;
  sourceType: PracticeLogSource;
  customSentence: string;
  contextNote: string;
  createdAt: string;
}

export interface PresentationWorkspaceData {
  tracks: PresentationTrack[];
  chunkBank: ChunkBankItem[];
  practiceLogs: PracticeLog[];
  settings: {
    theme: AppTheme;
    ttsRate: TtsRate;
    ttsVoiceUri?: string;
    profileName?: string;
    profileAvatar?: string;
  };
}

export interface ActThemeStyle {
  badge: string;
  border: string;
  softBg: string;
  text: string;
  stepActive: string;
  progressBar: string;
  accentHex: string;
}

export const ACT_THEME_STYLES: Record<ActColorTheme, ActThemeStyle> = {
  blue: {
    badge: 'bg-blue-600 text-white',
    border: 'border-blue-200 dark:border-blue-800/70',
    softBg: 'bg-blue-50/80 dark:bg-blue-950/35',
    text: 'text-blue-700 dark:text-blue-300',
    stepActive: 'bg-blue-600 text-white border-blue-600',
    progressBar: 'bg-blue-600 dark:bg-blue-500',
    accentHex: '#2563EB',
  },
  indigo: {
    badge: 'bg-indigo-600 text-white',
    border: 'border-indigo-200 dark:border-indigo-800/70',
    softBg: 'bg-indigo-50/80 dark:bg-indigo-950/35',
    text: 'text-indigo-700 dark:text-indigo-300',
    stepActive: 'bg-indigo-600 text-white border-indigo-600',
    progressBar: 'bg-indigo-600 dark:bg-indigo-500',
    accentHex: '#4F46E5',
  },
  amber: {
    badge: 'bg-amber-600 text-white',
    border: 'border-amber-200 dark:border-amber-800/70',
    softBg: 'bg-amber-50/80 dark:bg-amber-950/35',
    text: 'text-amber-700 dark:text-amber-300',
    stepActive: 'bg-amber-600 text-white border-amber-600',
    progressBar: 'bg-amber-500 dark:bg-amber-400',
    accentHex: '#D97706',
  },
  emerald: {
    badge: 'bg-emerald-600 text-white',
    border: 'border-emerald-200 dark:border-emerald-800/70',
    softBg: 'bg-emerald-50/80 dark:bg-emerald-950/35',
    text: 'text-emerald-700 dark:text-emerald-300',
    stepActive: 'bg-emerald-600 text-white border-emerald-600',
    progressBar: 'bg-emerald-600 dark:bg-emerald-500',
    accentHex: '#059669',
  },
};

export const MASTERY_META: Record<
  MasteryLevel,
  { label: string; shortLabel: string; className: string }
> = {
  0: {
    label: 'Practice',
    shortLabel: 'Practice',
    className:
      'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
  },
  1: {
    label: 'Familiar',
    shortLabel: 'Familiar',
    className:
      'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70',
  },
  2: {
    label: 'Mastered',
    shortLabel: 'Mastered',
    className:
      'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70',
  },
};
