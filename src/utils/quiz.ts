import type {
  ChunkSegment,
  ChunkSegmentType,
  ComboStory,
  GlobalFrame,
  LeafItem,
} from '../types/kkkkk.ts';

export interface QuizQuestion {
  id: string;
  source: 'sample' | 'user';
  before: string;
  target: string;
  after: string;
  fullSentence: string;
}

export interface QuizCheckResult {
  isCorrect: boolean;
  exactMatch: boolean;
  feedback: string;
}

export interface PhraseMatchResult {
  start: number;
  end: number;
  matchedText: string;
}

export interface MultiBlankPart {
  type: 'text' | 'blank';
  text?: string;
  blankIndex?: number;
  leafId?: string;
  canonicalPhrase?: string;
  meaning?: string;
  expectedTarget?: string;
}

const VERB_CONJUGATIONS: Record<string, string[]> = {
  make: ['make', 'makes', 'made', 'making'],
  get: ['get', 'gets', 'got', 'gotten', 'getting'],
  take: ['take', 'takes', 'took', 'taken', 'taking'],
  go: ['go', 'goes', 'went', 'gone', 'going'],
  have: ['have', 'has', 'had', 'having'],
  come: ['come', 'comes', 'came', 'coming'],
  put: ['put', 'puts', 'putting'],
  do: ['do', 'does', 'did', 'done', 'doing'],
  give: ['give', 'gives', 'gave', 'given', 'giving'],
  keep: ['keep', 'keeps', 'kept', 'keeping'],
  set: ['set', 'sets', 'setting'],
  turn: ['turn', 'turns', 'turned', 'turning'],
  break: ['break', 'breaks', 'broke', 'broken', 'breaking'],
  bring: ['bring', 'brings', 'brought', 'bringing'],
  hold: ['hold', 'holds', 'held', 'holding'],
  run: ['run', 'runs', 'ran', 'running'],
  fall: ['fall', 'falls', 'fell', 'fallen', 'falling'],
  catch: ['catch', 'catches', 'caught', 'catching'],
  pay: ['pay', 'pays', 'paid', 'paying'],
  build: ['build', 'builds', 'built', 'building'],
  find: ['find', 'finds', 'found', 'finding'],
  lose: ['lose', 'loses', 'lost', 'losing'],
  spend: ['spend', 'spends', 'spent', 'spending'],
  stand: ['stand', 'stands', 'stood', 'standing'],
};

const POSSESSIVES = ['my', 'your', 'his', 'her', 'its', 'our', 'their', "one's"];
const OBJECT_PRONOUNS = ['me', 'you', 'him', 'her', 'us', 'them', 'someone', 'somebody', 'sb'];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getVerbForms(word: string): string[] {
  const lower = word.toLowerCase();
  if (VERB_CONJUGATIONS[lower]) {
    return VERB_CONJUGATIONS[lower];
  }
  for (const forms of Object.values(VERB_CONJUGATIONS)) {
    if (forms.includes(lower)) return forms;
  }
  const forms = new Set<string>([lower, `${lower}s`, `${lower}ed`, `${lower}ing`]);
  if (lower.endsWith('e') && lower.length > 2) {
    forms.add(`${lower}d`);
    forms.add(`${lower.slice(0, -1)}ing`);
  }
  if (lower.endsWith('y') && lower.length > 2) {
    forms.add(`${lower.slice(0, -1)}ies`);
    forms.add(`${lower.slice(0, -1)}ied`);
  }
  return Array.from(forms);
}

/**
 * Returns helpful phrase conjugation options for the Lego Core slot (e.g. make / made / making)
 */
export function getPhraseConjugationOptions(phrase: string): {
  verbHint: string;
  options: string[];
} {
  const cleaned = phrase.replace(/[’‘]/g, "'").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return { verbHint: '', options: [phrase] };
  }
  const leadVerb = words[0];
  const rest = words.slice(1).join(' ').replace(/\bone's\b/gi, 'my');
  const forms = getVerbForms(leadVerb);
  // Display concise 3-4 main forms (base / past / -ing)
  const keyForms = Array.from(
    new Set(
      forms.length >= 4
        ? [forms[0], forms[2], forms[forms.length - 1], forms[1]]
        : forms
    )
  ).slice(0, 4);

  return {
    verbHint: keyForms.slice(0, 3).join(' / '),
    options: keyForms.map((v) => (rest ? `${v} ${rest}` : v)),
  };
}

export function buildFlexiblePhraseRegex(phrase: string): RegExp {
  const normalized = phrase.replace(/[’‘]/g, "'").trim();
  const rawTokens = normalized.split(/\s+/).filter(Boolean);
  const isSlotToken = (t: string) => /^\[[a-z0-9_ ]+\]$/i.test(t);

  // Strip trailing open-slot tokens like [sth] / [sb] so "go over [sth]" matches "go over" cleanly
  const tokens = [...rawTokens];
  while (tokens.length > 1 && isSlotToken(tokens[tokens.length - 1])) {
    tokens.pop();
  }

  const patternParts = tokens.map((token, index) => {
    const clean = token.toLowerCase();
    if (index === 0) {
      const forms = getVerbForms(clean).map(escapeRegex);
      return `(?:${forms.join('|')})`;
    }
    if (clean === "one's" || clean === 'ones') {
      return `(?:${POSSESSIVES.map(escapeRegex).join('|')})`;
    }
    if (clean === '[sb]' || clean === 'sb' || clean === 'someone' || clean === 'somebody') {
      return `(?:${OBJECT_PRONOUNS.map(escapeRegex).join('|')}|[a-z'-]+)`;
    }
    if (isSlotToken(clean) || clean === 'sth' || clean === 'something') {
      return `(?:[a-z'-]+(?:\\s+[a-z'-]+){0,2})`;
    }
    if (clean === 'a' || clean === 'an') {
      return `(?:a|an|any|the|some)?(?:\\s+[a-z-]+){0,2}`;
    }
    return escapeRegex(clean);
  });

  const joined = patternParts.join('\\s+(?:[a-z-]+\\s+)?');
  return new RegExp(`\\b${joined}\\b`, 'i');
}

export function findLeafMatchInText(text: string, phrase: string): PhraseMatchResult | null {
  if (!text.trim() || !phrase.trim()) return null;
  const normalized = text.replace(/[’‘]/g, "'");
  const regex = buildFlexiblePhraseRegex(phrase);
  const match = regex.exec(normalized);
  if (!match || match.index === undefined) return null;
  return {
    start: match.index,
    end: match.index + match[0].length,
    matchedText: text.slice(match.index, match.index + match[0].length),
  };
}

export function normalizeAnswerText(input: string): string {
  return input
    .replace(/[’‘]/g, "'")
    .toLowerCase()
    .replace(/[.,!?;:"()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitSentenceWithTarget(
  sentence: string,
  target: string
): { before: string; matched: string; after: string } | null {
  const normalizedSentence = sentence.replace(/[’‘]/g, "'");
  const normalizedTarget = target.replace(/[’‘]/g, "'").trim();
  if (!normalizedTarget) return null;

  const exactRegex = new RegExp(escapeRegex(normalizedTarget), 'i');
  const exactMatch = exactRegex.exec(normalizedSentence);
  if (exactMatch && exactMatch.index !== undefined) {
    const idx = exactMatch.index;
    return {
      before: sentence.slice(0, idx),
      matched: sentence.slice(idx, idx + exactMatch[0].length),
      after: sentence.slice(idx + exactMatch[0].length),
    };
  }
  return null;
}

export function buildQuizQuestionsForLeaf(leaf: LeafItem): QuizQuestion[] {
  const questions: QuizQuestion[] = [];

  leaf.sampleExamples.forEach((sample, idx) => {
    const split =
      splitSentenceWithTarget(sample.sentence, sample.blankTarget) ||
      (() => {
        const match = findLeafMatchInText(sample.sentence, leaf.phrase);
        if (!match) return null;
        return {
          before: sample.sentence.slice(0, match.start),
          matched: match.matchedText,
          after: sample.sentence.slice(match.end),
        };
      })();

    if (split) {
      questions.push({
        id: `sample-${idx}`,
        source: 'sample',
        before: split.before,
        target: split.matched,
        after: split.after,
        fullSentence: sample.sentence,
      });
    }
  });

  leaf.userExamples.forEach((ue) => {
    const match = findLeafMatchInText(ue.text, leaf.phrase);
    if (match) {
      questions.push({
        id: `user-${ue.id}`,
        source: 'user',
        before: ue.text.slice(0, match.start),
        target: match.matchedText,
        after: ue.text.slice(match.end),
        fullSentence: ue.text,
      });
    }
  });

  return questions;
}

function buildAcceptableVariants(target: string, canonicalPhrase: string): Set<string> {
  const accepted = new Set<string>();
  const candidates = [target, canonicalPhrase];

  for (const base of candidates) {
    const norm = normalizeAnswerText(base);
    if (!norm) continue;
    accepted.add(norm);

    const words = norm.split(' ');
    if (words.length === 0) continue;

    const verbVariants = getVerbForms(words[0]);
    const rest = words.slice(1).join(' ');

    for (const verb of verbVariants) {
      const combined = rest ? `${verb} ${rest}` : verb;
      accepted.add(combined);

      if (combined.includes("one's")) {
        for (const poss of POSSESSIVES) {
          accepted.add(combined.replace("one's", poss));
        }
      }
      const possMatch = combined.match(/\b(my|your|his|her|its|our|their)\b/);
      if (possMatch) {
        for (const poss of POSSESSIVES) {
          accepted.add(combined.replace(possMatch[0], poss));
        }
      }
    }
  }

  return accepted;
}

export function checkFillBlankAnswer(
  userInput: string,
  target: string,
  canonicalPhrase: string
): QuizCheckResult {
  const normInput = normalizeAnswerText(userInput);
  const normTarget = normalizeAnswerText(target);

  if (!normInput) {
    return {
      isCorrect: false,
      exactMatch: false,
      feedback: 'Enter a phrase first.',
    };
  }

  if (normInput === normTarget) {
    return {
      isCorrect: true,
      exactMatch: true,
      feedback: 'Exact match!',
    };
  }

  const variants = buildAcceptableVariants(target, canonicalPhrase);
  if (variants.has(normInput)) {
    return {
      isCorrect: true,
      exactMatch: false,
      feedback: `Correct! Form here: "${target}".`,
    };
  }

  const flexRegex = buildFlexiblePhraseRegex(canonicalPhrase);
  const regexCheck = flexRegex.exec(normInput);
  if (regexCheck && regexCheck[0].length >= normInput.length - 1) {
    return {
      isCorrect: true,
      exactMatch: false,
      feedback: `Correct! Form here: "${target}".`,
    };
  }

  return {
    isCorrect: false,
    exactMatch: false,
    feedback: 'Try again or tap Hint.',
  };
}

export function buildProgressiveHint(target: string, level: number): string {
  const words = target.trim().split(/\s+/);
  if (level <= 1) {
    return words
      .map((w) => (w.length <= 1 ? w : `${w[0]}${'_'.repeat(Math.min(w.length - 1, 5))}`))
      .join(' ');
  }
  if (level === 2) {
    return words
      .map((w) => {
        if (w.length <= 2) return w;
        const visible = Math.min(2, w.length - 1);
        return `${w.slice(0, visible)}${'_'.repeat(Math.min(w.length - visible, 4))}`;
      })
      .join(' ');
  }
  return target;
}

/**
 * Automatically segments a user-written Mini-Story into 3-layer colored chunks
 * by locating matched core leaf phrases and any matching global frames.
 */
export function autoSegmentStory(
  content: string,
  targetLeaves: LeafItem[],
  globalFrames: GlobalFrame[]
): ChunkSegment[] {
  interface Span {
    start: number;
    end: number;
    type: ChunkSegmentType;
  }

  const spans: Span[] = [];
  const normalized = content.replace(/[’‘]/g, "'");

  // 1. Highest priority: matched Core leaf phrases
  for (const leaf of targetLeaves) {
    const m = findLeafMatchInText(content, leaf.phrase);
    if (m) {
      spans.push({ start: m.start, end: m.end, type: 'core' });
    }
  }

  // 2. Global frames (fixed_opener, semi_fixed_opener, closer)
  const categoryToType: Record<GlobalFrame['category'], ChunkSegmentType> = {
    fixed_opener: 'fixed',
    semi_fixed_opener: 'semi-fixed',
    closer: 'closer',
  };

  for (const frame of globalFrames) {
    const cleanFrame = frame.text.replace(/[’‘]/g, "'").replace(/\.\.\./g, '').trim();
    if (cleanFrame.length < 4) continue;
    const regex = new RegExp(escapeRegex(cleanFrame), 'gi');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(normalized)) !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const overlaps = spans.some((s) => !(end <= s.start || start >= s.end));
      if (!overlaps) {
        spans.push({ start, end, type: categoryToType[frame.category] });
      }
    }
  }

  // Sort non-overlapping spans
  spans.sort((a, b) => a.start - b.start);
  const nonOverlapping: Span[] = [];
  for (const sp of spans) {
    const last = nonOverlapping[nonOverlapping.length - 1];
    if (!last || sp.start >= last.end) {
      nonOverlapping.push(sp);
    }
  }

  const segments: ChunkSegment[] = [];
  let cursor = 0;
  for (const sp of nonOverlapping) {
    const before = content.slice(cursor, sp.start).trim();
    if (before) segments.push({ type: 'text', text: before });
    const chunkText = content.slice(sp.start, sp.end).trim();
    if (chunkText) segments.push({ type: sp.type, text: chunkText });
    cursor = sp.end;
  }
  const tail = content.slice(cursor).trim();
  if (tail) segments.push({ type: 'text', text: tail });

  return segments.length > 0 ? segments : [{ type: 'text', text: content.trim() }];
}

/**
 * Builds interactive multi-blank parts from a ComboStory for simultaneous fill-in-the-blank practice.
 */
export function buildMultiBlankParts(
  story: ComboStory,
  leavesById: Map<string, LeafItem>
): MultiBlankPart[] {
  interface BlankSpan {
    start: number;
    end: number;
    leafId: string;
    canonicalPhrase: string;
    meaning: string;
    expectedTarget: string;
  }

  const spans: BlankSpan[] = [];

  // Strategy 1: locate each target leaf phrase in story.content
  for (const leafId of story.leafIds) {
    const leaf = leavesById.get(leafId);
    if (!leaf) continue;
    const match = findLeafMatchInText(story.content, leaf.phrase);
    if (match) {
      const overlaps = spans.some((s) => !(match.end <= s.start || match.start >= s.end));
      if (!overlaps) {
        spans.push({
          start: match.start,
          end: match.end,
          leafId: leaf.id,
          canonicalPhrase: leaf.phrase,
          meaning: leaf.meaning,
          expectedTarget: match.matchedText,
        });
      }
    }
  }

  // Fallback: if story has pre-tagged 'core' segments (e.g. cross-verb or imported template)
  if (spans.length === 0 && story.segments && story.segments.length > 0) {
    let blankCounter = 0;
    return story.segments.map((seg): MultiBlankPart => {
      if (seg.type === 'core') {
        const mappedLeafId = story.leafIds[blankCounter];
        const leaf = mappedLeafId ? leavesById.get(mappedLeafId) : undefined;
        const idx = blankCounter++;
        return {
          type: 'blank',
          blankIndex: idx,
          leafId: mappedLeafId,
          canonicalPhrase: leaf?.phrase ?? seg.text,
          meaning: leaf?.meaning ?? '',
          expectedTarget: seg.text,
        };
      }
      return { type: 'text', text: `${seg.text} ` };
    });
  }

  spans.sort((a, b) => a.start - b.start);

  const parts: MultiBlankPart[] = [];
  let cursor = 0;
  spans.forEach((sp, idx) => {
    if (sp.start > cursor) {
      parts.push({ type: 'text', text: story.content.slice(cursor, sp.start) });
    }
    parts.push({
      type: 'blank',
      blankIndex: idx,
      leafId: sp.leafId,
      canonicalPhrase: sp.canonicalPhrase,
      meaning: sp.meaning,
      expectedTarget: sp.expectedTarget,
    });
    cursor = sp.end;
  });

  if (cursor < story.content.length) {
    parts.push({ type: 'text', text: story.content.slice(cursor) });
  }

  return parts;
}
