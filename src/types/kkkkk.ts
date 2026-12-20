export type BranchColor = 'blue' | 'orange' | 'green' | 'purple';
export type BranchPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export type FrameCategory = 'fixed_opener' | 'semi_fixed_opener' | 'closer';
export type FormulaType = 'free' | 'opener_core' | 'sandwich';
export type ChunkSegmentType = 'fixed' | 'semi-fixed' | 'core' | 'closer' | 'text';

export interface ChunkSegment {
  type: ChunkSegmentType;
  text: string;
  leafId?: string;
}

export interface GlobalFrame {
  id: string;
  category: FrameCategory;
  text: string;
  meaning: string;
  contextTag: string;
  isDefault: boolean;
  createdAt: string;
}

export interface CoreAxis {
  id: number;
  label: string;
  color: BranchColor;
}

export interface SampleExample {
  sentence: string;
  blankTarget: string;
}

export interface UserExample {
  id: string;
  text: string;
  createdAt: number;
  formulaType?: FormulaType;
  openerFrameId?: string | null;
  middleFrameId?: string | null;
  closerFrameId?: string | null;
  segments?: ChunkSegment[] | null;
}

export interface LeafItem {
  id: string;
  phrase: string;
  meaning: string;
  icon: string;
  axisId: number;
  note: string;
  sampleExamples: SampleExample[];
  userExamples: UserExample[];
  quizPassed?: boolean;
}

export interface MindmapBranch {
  id: string;
  title: string;
  color: BranchColor;
  position: BranchPosition;
  leaves: LeafItem[];
}

export interface ComboTemplateInput {
  id?: string;
  title: string;
  leafIds: string[];
  content: string;
  segments?: ChunkSegment[] | null;
}

export interface ComboStory {
  id: string;
  wordId: string | null;
  title: string;
  source: 'template' | 'user';
  leafIds: string[];
  content: string;
  segments: ChunkSegment[] | null;
  createdAt: string;
}

export interface MindmapDeck {
  id: string;
  word: string;
  subtitle: string;
  coreAxes: CoreAxis[];
  branches: MindmapBranch[];
  comboTemplates?: ComboTemplateInput[];
}

export interface KkkkkBackup {
  version: number;
  exportedAt: string;
  activeDeckId?: string;
  decks: MindmapDeck[];
  globalFrames?: GlobalFrame[];
  comboStories?: ComboStory[];
}

export interface BranchColorPalette {
  stroke: string;
  strokeSoft: string;
  headerBg: string;
  headerText: string;
  headerBorder: string;
  accentText: string;
  accentBg: string;
  accentRing: string;
  badgeBg: string;
  badgeText: string;
  dot: string;
}

export const BRANCH_PALETTES: Record<BranchColor, BranchColorPalette> = {
  blue: {
    stroke: '#2563EB',
    strokeSoft: '#93C5FD',
    headerBg: 'bg-blue-50/90 dark:bg-blue-950/50',
    headerText: 'text-blue-800 dark:text-blue-200',
    headerBorder: 'border-blue-200 dark:border-blue-800/70',
    accentText: 'text-blue-700 dark:text-blue-300',
    accentBg: 'bg-blue-50 dark:bg-blue-950/40',
    accentRing: 'ring-blue-500/30 border-blue-400 dark:border-blue-500',
    badgeBg: 'bg-blue-600',
    badgeText: 'text-white',
    dot: 'bg-blue-600',
  },
  orange: {
    stroke: '#EA580C',
    strokeSoft: '#FDBA74',
    headerBg: 'bg-orange-50/90 dark:bg-orange-950/50',
    headerText: 'text-orange-800 dark:text-orange-200',
    headerBorder: 'border-orange-200 dark:border-orange-800/70',
    accentText: 'text-orange-700 dark:text-orange-300',
    accentBg: 'bg-orange-50 dark:bg-orange-950/40',
    accentRing: 'ring-orange-500/30 border-orange-400 dark:border-orange-500',
    badgeBg: 'bg-orange-600',
    badgeText: 'text-white',
    dot: 'bg-orange-600',
  },
  green: {
    stroke: '#059669',
    strokeSoft: '#6EE7B7',
    headerBg: 'bg-emerald-50/90 dark:bg-emerald-950/50',
    headerText: 'text-emerald-800 dark:text-emerald-200',
    headerBorder: 'border-emerald-200 dark:border-emerald-800/70',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/40',
    accentRing: 'ring-emerald-500/30 border-emerald-400 dark:border-emerald-500',
    badgeBg: 'bg-emerald-600',
    badgeText: 'text-white',
    dot: 'bg-emerald-600',
  },
  purple: {
    stroke: '#7C3AED',
    strokeSoft: '#C4B5FD',
    headerBg: 'bg-violet-50/90 dark:bg-violet-950/50',
    headerText: 'text-violet-800 dark:text-violet-200',
    headerBorder: 'border-violet-200 dark:border-violet-800/70',
    accentText: 'text-violet-700 dark:text-violet-300',
    accentBg: 'bg-violet-50 dark:bg-violet-950/40',
    accentRing: 'ring-violet-500/30 border-violet-400 dark:border-violet-500',
    badgeBg: 'bg-violet-600',
    badgeText: 'text-white',
    dot: 'bg-violet-600',
  },
};

export const CHUNKING_CONNECTORS: {
  label: string;
  insert: string;
  position: 'start' | 'mid' | 'end';
}[] = [
  { label: 'To be honest,', insert: 'To be honest, ', position: 'start' },
  { label: 'Actually,', insert: 'Actually, ', position: 'start' },
  { label: 'Having said that,', insert: 'Having said that, ', position: 'start' },
  { label: 'At the end of the day,', insert: 'At the end of the day, ', position: 'start' },
  { label: 'The main reason is that', insert: 'The main reason is that ', position: 'mid' },
  { label: 'I realized that', insert: 'I realized that ', position: 'mid' },
  { label: '...in the long run.', insert: ' in the long run.', position: 'end' },
  { label: 'Does that make sense?', insert: ' Does that make sense?', position: 'end' },
];

export function isLeafPracticed(leaf: LeafItem): boolean {
  return leaf.userExamples.length > 0 || Boolean(leaf.quizPassed);
}
