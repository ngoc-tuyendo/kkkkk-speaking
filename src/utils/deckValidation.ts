import type {
  BranchColor,
  BranchPosition,
  ChunkSegment,
  ChunkSegmentType,
  ComboStory,
  ComboTemplateInput,
  CoreAxis,
  FormulaType,
  FrameCategory,
  GlobalFrame,
  LeafItem,
  MindmapBranch,
  MindmapDeck,
  SampleExample,
  UserExample,
} from '../types/kkkkk.ts';

const VALID_COLORS: BranchColor[] = ['blue', 'orange', 'green', 'purple'];
const DEFAULT_POSITIONS: BranchPosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const VALID_FRAME_CATEGORIES: FrameCategory[] = ['fixed_opener', 'semi_fixed_opener', 'closer'];
const VALID_FORMULA_TYPES: FormulaType[] = ['free', 'opener_core', 'sandwich'];
const VALID_SEGMENT_TYPES: ChunkSegmentType[] = ['fixed', 'semi-fixed', 'core', 'closer', 'text'];

export interface DeckValidationResult {
  ok: boolean;
  decks?: MindmapDeck[];
  globalFrames?: GlobalFrame[];
  comboStories?: ComboStory[];
  error?: string;
}

export function slugifyId(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `deck-${Date.now()}`
  );
}

function normalizeColor(value: unknown, fallbackIndex: number): BranchColor {
  if (typeof value === 'string' && VALID_COLORS.includes(value as BranchColor)) {
    return value as BranchColor;
  }
  return VALID_COLORS[fallbackIndex % VALID_COLORS.length];
}

function normalizePosition(value: unknown, fallbackIndex: number): BranchPosition {
  if (
    value === 'top-left' ||
    value === 'top-right' ||
    value === 'bottom-left' ||
    value === 'bottom-right'
  ) {
    return value;
  }
  return DEFAULT_POSITIONS[fallbackIndex % DEFAULT_POSITIONS.length];
}

export function normalizeFormulaType(value: unknown): FormulaType {
  if (typeof value === 'string' && VALID_FORMULA_TYPES.includes(value as FormulaType)) {
    return value as FormulaType;
  }
  return 'free';
}

export function normalizeFrameCategory(value: unknown): FrameCategory | null {
  if (typeof value === 'string' && VALID_FRAME_CATEGORIES.includes(value as FrameCategory)) {
    return value as FrameCategory;
  }
  return null;
}

export function normalizeSegments(raw: unknown): ChunkSegment[] | null {
  if (!Array.isArray(raw)) return null;
  const result: ChunkSegment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const text = typeof obj.text === 'string' ? obj.text.trim().slice(0, 600) : '';
    if (!text) continue;
    const type: ChunkSegmentType =
      typeof obj.type === 'string' && VALID_SEGMENT_TYPES.includes(obj.type as ChunkSegmentType)
        ? (obj.type as ChunkSegmentType)
        : 'text';
    result.push({ type, text });
  }
  return result.length > 0 ? result : null;
}

export function normalizeGlobalFrameInput(raw: unknown): { frame?: GlobalFrame; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Frame must be a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const category = normalizeFrameCategory(obj.category);
  if (!category) {
    return { error: 'Category must be fixed_opener, semi_fixed_opener, or closer.' };
  }
  const text = typeof obj.text === 'string' ? obj.text.trim().slice(0, 240) : '';
  if (!text) {
    return { error: 'Frame text is required.' };
  }
  const meaning = typeof obj.meaning === 'string' ? obj.meaning.trim().slice(0, 240) : '';
  const contextTag =
    typeof obj.contextTag === 'string'
      ? obj.contextTag.trim().slice(0, 60)
      : typeof obj.context_tag === 'string'
        ? obj.context_tag.trim().slice(0, 60)
        : 'General';

  return {
    frame: {
      id:
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim().slice(0, 120)
          : `frame-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category,
      text,
      meaning,
      contextTag: contextTag || 'General',
      isDefault: Boolean(obj.isDefault ?? obj.is_default ?? false),
      createdAt:
        typeof obj.createdAt === 'string' && obj.createdAt.trim()
          ? obj.createdAt.trim()
          : new Date().toISOString(),
    },
  };
}

export function normalizeComboTemplates(raw: unknown): ComboTemplateInput[] {
  if (!Array.isArray(raw)) return [];
  const list: ComboTemplateInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const content = typeof obj.content === 'string' ? obj.content.trim().slice(0, 3000) : '';
    if (!content) continue;
    const title =
      typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim().slice(0, 180)
        : 'Sample Combo';
    const rawLeafIds = Array.isArray(obj.leafIds)
      ? obj.leafIds
      : Array.isArray(obj.leaf_ids)
        ? obj.leaf_ids
        : [];
    const leafIds = rawLeafIds
      .filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
      .map((v) => v.trim().slice(0, 120));
    const segments = normalizeSegments(obj.segments);
    list.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 120) : undefined,
      title,
      leafIds,
      content,
      segments,
    });
  }
  return list;
}

export function normalizeComboStoryInput(raw: unknown): { story?: ComboStory; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Invalid combo story.' };
  }
  const obj = raw as Record<string, unknown>;
  const content = typeof obj.content === 'string' ? obj.content.trim().slice(0, 3000) : '';
  if (!content) {
    return { error: 'Combo content is required.' };
  }
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim().slice(0, 180)
      : 'Mini-Story';
  const rawLeafIds = Array.isArray(obj.leafIds) ? obj.leafIds : [];
  const leafIds = rawLeafIds
    .filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
    .map((v) => v.trim().slice(0, 120));
  const wordId =
    typeof obj.wordId === 'string' && obj.wordId.trim() ? obj.wordId.trim().slice(0, 80) : null;
  const source: 'template' | 'user' = obj.source === 'template' ? 'template' : 'user';

  return {
    story: {
      id:
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim().slice(0, 120)
          : `combo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      wordId,
      title,
      source,
      leafIds,
      content,
      segments: normalizeSegments(obj.segments),
      createdAt:
        typeof obj.createdAt === 'string' && obj.createdAt.trim()
          ? obj.createdAt.trim()
          : new Date().toISOString(),
    },
  };
}

export function normalizeUserExamples(raw: unknown): UserExample[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx): UserExample | null => {
      if (typeof item === 'string' && item.trim()) {
        return {
          id: `ue-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          text: item.trim().slice(0, 1000),
          createdAt: Date.now(),
          formulaType: 'free',
        };
      }
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const text =
          typeof obj.text === 'string'
            ? obj.text.trim().slice(0, 1000)
            : typeof obj.fullSentence === 'string'
              ? obj.fullSentence.trim().slice(0, 1000)
              : '';
        if (!text) return null;
        return {
          id:
            typeof obj.id === 'string' && obj.id.trim()
              ? obj.id.trim().slice(0, 120)
              : `ue-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          text,
          createdAt:
            typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
              ? Math.floor(obj.createdAt)
              : Date.now(),
          formulaType: normalizeFormulaType(obj.formulaType),
          openerFrameId:
            typeof obj.openerFrameId === 'string' && obj.openerFrameId.trim()
              ? obj.openerFrameId.trim().slice(0, 120)
              : null,
          middleFrameId:
            typeof obj.middleFrameId === 'string' && obj.middleFrameId.trim()
              ? obj.middleFrameId.trim().slice(0, 120)
              : null,
          closerFrameId:
            typeof obj.closerFrameId === 'string' && obj.closerFrameId.trim()
              ? obj.closerFrameId.trim().slice(0, 120)
              : null,
          segments: normalizeSegments(obj.segments),
        };
      }
      return null;
    })
    .filter((item): item is UserExample => item !== null);
}

export function normalizeSampleExamples(raw: unknown, fallbackPhrase: string): SampleExample[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): SampleExample | null => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const sentence = typeof obj.sentence === 'string' ? obj.sentence.trim().slice(0, 1000) : '';
      if (!sentence) return null;
      const blankTarget =
        typeof obj.blankTarget === 'string' && obj.blankTarget.trim()
          ? obj.blankTarget.trim().slice(0, 300)
          : fallbackPhrase;
      return { sentence, blankTarget };
    })
    .filter((item): item is SampleExample => item !== null);
}

export function normalizeLeafInput(
  raw: unknown,
  branchIdx = 0,
  leafIdx = 0
): { leaf?: LeafItem; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return {
      error: `Branch #${branchIdx + 1}, item #${leafIdx + 1} is invalid.`,
    };
  }
  const obj = raw as Record<string, unknown>;
  const phrase = typeof obj.phrase === 'string' ? obj.phrase.trim().slice(0, 200) : '';
  const meaning = typeof obj.meaning === 'string' ? obj.meaning.trim().slice(0, 250) : '';

  if (!phrase) {
    return {
      error: `Branch #${branchIdx + 1}, item #${leafIdx + 1} missing "phrase".`,
    };
  }
  if (!meaning) {
    return { error: `"${phrase}" missing "meaning".` };
  }

  const leaf: LeafItem = {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 120)
        : `${slugifyId(phrase)}-${branchIdx}-${leafIdx}`,
    phrase,
    meaning,
    icon:
      typeof obj.icon === 'string' && obj.icon.trim()
        ? obj.icon.trim().slice(0, 16)
        : '💬',
    axisId:
      typeof obj.axisId === 'number' && Number.isFinite(obj.axisId)
        ? Math.floor(obj.axisId)
        : 1,
    note: typeof obj.note === 'string' ? obj.note.trim().slice(0, 600) : '',
    sampleExamples: normalizeSampleExamples(obj.sampleExamples, phrase),
    userExamples: normalizeUserExamples(obj.userExamples),
    quizPassed: Boolean(obj.quizPassed),
  };

  return { leaf };
}

export function normalizeDeckInput(raw: unknown): { deck?: MindmapDeck; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Mindmap must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  const word = typeof obj.word === 'string' ? obj.word.trim().slice(0, 60) : '';
  if (!word) {
    return { error: 'Missing required field "word".' };
  }
  if (!Array.isArray(obj.branches) || obj.branches.length === 0) {
    return { error: `"${word}" must include at least 1 branch.` };
  }

  const coreAxes: CoreAxis[] =
    Array.isArray(obj.coreAxes) && obj.coreAxes.length > 0
      ? obj.coreAxes
          .map((axis, idx): CoreAxis | null => {
            if (!axis || typeof axis !== 'object') return null;
            const a = axis as Record<string, unknown>;
            const label = typeof a.label === 'string' ? a.label.trim().slice(0, 120) : '';
            if (!label) return null;
            return {
              id: typeof a.id === 'number' && Number.isFinite(a.id) ? Math.floor(a.id) : idx + 1,
              label,
              color: normalizeColor(a.color, idx),
            };
          })
          .filter((a): a is CoreAxis => a !== null)
      : [
          { id: 1, label: '1. Core 1', color: 'blue' },
          { id: 2, label: '2. Core 2', color: 'orange' },
          { id: 3, label: '3. Core 3', color: 'purple' },
        ];

  const seenLeafIds = new Set<string>();
  const branches: MindmapBranch[] = [];

  for (let bIdx = 0; bIdx < obj.branches.length; bIdx++) {
    const rawBranch = obj.branches[bIdx];
    if (!rawBranch || typeof rawBranch !== 'object') {
      return { error: `Branch #${bIdx + 1} of "${word}" is invalid.` };
    }
    const b = rawBranch as Record<string, unknown>;
    const title =
      typeof b.title === 'string' && b.title.trim()
        ? b.title.trim().slice(0, 120)
        : `Branch ${bIdx + 1}`;
    if (!Array.isArray(b.leaves)) {
      return { error: `Branch "${title}" missing "leaves".` };
    }

    const leaves: LeafItem[] = [];
    for (let lIdx = 0; lIdx < b.leaves.length; lIdx++) {
      const leafRes = normalizeLeafInput(b.leaves[lIdx], bIdx, lIdx);
      if (leafRes.error || !leafRes.leaf) {
        return { error: leafRes.error };
      }
      let uniqueLeafId = leafRes.leaf.id;
      let suffix = 2;
      while (seenLeafIds.has(uniqueLeafId)) {
        uniqueLeafId = `${leafRes.leaf.id}-${suffix++}`;
      }
      seenLeafIds.add(uniqueLeafId);
      leaves.push({ ...leafRes.leaf, id: uniqueLeafId });
    }

    branches.push({
      id:
        typeof b.id === 'string' && b.id.trim()
          ? b.id.trim().slice(0, 40)
          : String.fromCharCode(65 + bIdx),
      title,
      color: normalizeColor(b.color, bIdx),
      position: normalizePosition(b.position, bIdx),
      leaves,
    });
  }

  const comboTemplates = normalizeComboTemplates(obj.comboTemplates);

  const deck: MindmapDeck = {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 80)
        : slugifyId(word),
    word: word.toUpperCase(),
    subtitle:
      typeof obj.subtitle === 'string' && obj.subtitle.trim()
        ? obj.subtitle.trim().slice(0, 240)
        : `${branches.reduce((acc, br) => acc + br.leaves.length, 0)} chunks`,
    coreAxes,
    branches,
    ...(comboTemplates.length > 0 ? { comboTemplates } : {}),
  };

  return { deck };
}

export function normalizeImportPayload(parsed: unknown): DeckValidationResult {
  // Case 1: Wrapper format { decks?: [...], globalFrames?: [...], comboStories?: [...] }
  if (
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    ('decks' in parsed || ('globalFrames' in parsed && !('word' in parsed)) || ('frames' in parsed && !('word' in parsed)))
  ) {
    const backup = parsed as {
      decks?: unknown;
      globalFrames?: unknown;
      frames?: unknown;
      comboStories?: unknown;
    };

    const decks: MindmapDeck[] = [];
    if (Array.isArray(backup.decks)) {
      for (let i = 0; i < backup.decks.length; i++) {
        const res = normalizeDeckInput(backup.decks[i]);
        if (res.error || !res.deck) {
          return { ok: false, error: `Deck #${i + 1}: ${res.error}` };
        }
        decks.push(res.deck);
      }
    }

    const rawFrames = Array.isArray(backup.globalFrames)
      ? backup.globalFrames
      : Array.isArray(backup.frames)
        ? backup.frames
        : [];
    const globalFrames: GlobalFrame[] = [];
    for (let i = 0; i < rawFrames.length; i++) {
      const res = normalizeGlobalFrameInput(rawFrames[i]);
      if (res.error || !res.frame) {
        return { ok: false, error: `Frame #${i + 1}: ${res.error}` };
      }
      globalFrames.push(res.frame);
    }

    const comboStories: ComboStory[] = [];
    if (Array.isArray(backup.comboStories)) {
      for (const rawStory of backup.comboStories) {
        const res = normalizeComboStoryInput(rawStory);
        if (res.story) comboStories.push(res.story);
      }
    }

    if (decks.length === 0 && globalFrames.length === 0 && comboStories.length === 0) {
      return { ok: false, error: 'JSON has no valid "decks" or "globalFrames".' };
    }

    return {
      ok: true,
      decks,
      ...(globalFrames.length > 0 ? { globalFrames } : {}),
      ...(comboStories.length > 0 ? { comboStories } : {}),
    };
  }

  // Case 2: Array of decks OR array of globalFrames
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      return { ok: false, error: 'Empty JSON array.' };
    }
    const first = parsed[0];
    if (
      first &&
      typeof first === 'object' &&
      'category' in first &&
      'text' in first &&
      !('branches' in first)
    ) {
      const globalFrames: GlobalFrame[] = [];
      for (let i = 0; i < parsed.length; i++) {
        const res = normalizeGlobalFrameInput(parsed[i]);
        if (res.error || !res.frame) {
          return { ok: false, error: `Frame #${i + 1}: ${res.error}` };
        }
        globalFrames.push(res.frame);
      }
      return { ok: true, decks: [], globalFrames };
    }

    const decks: MindmapDeck[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const res = normalizeDeckInput(parsed[i]);
      if (res.error || !res.deck) {
        return { ok: false, error: `Deck #${i + 1}: ${res.error}` };
      }
      decks.push(res.deck);
    }
    return { ok: true, decks };
  }

  // Case 3: Single MindmapDeck object (with optional comboTemplates & globalFrames)
  const single = normalizeDeckInput(parsed);
  if (single.error || !single.deck) {
    return { ok: false, error: single.error };
  }
  const extraFrames: GlobalFrame[] = [];
  if (parsed && typeof parsed === 'object' && 'globalFrames' in parsed) {
    const rawFrames = (parsed as { globalFrames?: unknown }).globalFrames;
    if (Array.isArray(rawFrames)) {
      for (let i = 0; i < rawFrames.length; i++) {
        const res = normalizeGlobalFrameInput(rawFrames[i]);
        if (res.error || !res.frame) {
          return { ok: false, error: `Frame #${i + 1}: ${res.error}` };
        }
        extraFrames.push(res.frame);
      }
    }
  }
  return {
    ok: true,
    decks: [single.deck],
    ...(extraFrames.length > 0 ? { globalFrames: extraFrames } : {}),
  };
}
