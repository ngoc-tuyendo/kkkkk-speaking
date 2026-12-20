import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_GLOBAL_FRAMES,
  DEFAULT_MAKE_COMBO_TEMPLATES,
} from '../src/data/defaultFrames.ts';
import { DEFAULT_MAKE_DECK } from '../src/data/makeDeck.ts';
import type {
  BranchColor,
  BranchPosition,
  ChunkSegment,
  ComboStory,
  CoreAxis,
  FormulaType,
  FrameCategory,
  GlobalFrame,
  LeafItem,
  MindmapBranch,
  MindmapDeck,
  SampleExample,
  UserExample,
} from '../src/types/kkkkk.ts';
import { normalizeFormulaType, normalizeSegments } from '../src/utils/deckValidation.ts';

export interface LibraryResponse {
  decks: MindmapDeck[];
  activeDeckId: string;
  globalFrames: GlobalFrame[];
  comboStories: ComboStory[];
  dbFileName: string;
}

export interface AddUserExamplePayload {
  text: string;
  formulaType?: FormulaType;
  openerFrameId?: string | null;
  middleFrameId?: string | null;
  closerFrameId?: string | null;
  segments?: ChunkSegment[] | null;
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function resolveConfinedDbPath(rawFileName?: string): { fullPath: string; fileName: string } {
  const safeBaseName =
    rawFileName && /^[a-zA-Z0-9._-]+\.db$/.test(rawFileName.trim())
      ? rawFileName.trim()
      : 'kkkkk.db';
  const resolved = path.resolve(DATA_DIR, safeBaseName);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid database file path');
  }
  return { fullPath: resolved, fileName: safeBaseName };
}

const { fullPath: DB_FULL_PATH, fileName: DB_FILE_NAME } = resolveConfinedDbPath(
  process.env.DB_FILENAME
);

export const db = new Database(DB_FULL_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// 1. Safe non-destructive schema creation (preserves all existing tables & rows)
db.exec(`
  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS decks (
    id TEXT PRIMARY KEY,
    word TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS core_axes (
    deck_id TEXT NOT NULL,
    id INTEGER NOT NULL,
    label TEXT NOT NULL,
    color TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (deck_id, id),
    FOREIGN KEY (deck_id) REFERENCES decks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS branches (
    deck_id TEXT NOT NULL,
    id TEXT NOT NULL,
    title TEXT NOT NULL,
    color TEXT NOT NULL,
    position TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (deck_id, id),
    FOREIGN KEY (deck_id) REFERENCES decks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS leaves (
    deck_id TEXT NOT NULL,
    id TEXT NOT NULL,
    branch_id TEXT NOT NULL,
    phrase TEXT NOT NULL,
    meaning TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT '💬',
    axis_id INTEGER NOT NULL DEFAULT 1,
    note TEXT NOT NULL DEFAULT '',
    quiz_passed INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (deck_id, id),
    FOREIGN KEY (deck_id, branch_id) REFERENCES branches(deck_id, id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sample_examples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    deck_id TEXT NOT NULL,
    leaf_id TEXT NOT NULL,
    sentence TEXT NOT NULL,
    blank_target TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (deck_id, leaf_id) REFERENCES leaves(deck_id, id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_examples (
    id TEXT PRIMARY KEY,
    deck_id TEXT NOT NULL,
    leaf_id TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (deck_id, leaf_id) REFERENCES leaves(deck_id, id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS global_frames (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    text TEXT NOT NULL,
    meaning TEXT NOT NULL DEFAULT '',
    context_tag TEXT NOT NULL DEFAULT 'Đời thường',
    is_default INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS combo_stories (
    id TEXT PRIMARY KEY,
    word_id TEXT,
    title TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'user',
    leaf_ids_json TEXT NOT NULL,
    content TEXT NOT NULL,
    segments_json TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_leaves_deck_branch ON leaves(deck_id, branch_id);
  CREATE INDEX IF NOT EXISTS idx_sample_examples_leaf ON sample_examples(deck_id, leaf_id);
  CREATE INDEX IF NOT EXISTS idx_user_examples_leaf ON user_examples(deck_id, leaf_id);
  CREATE INDEX IF NOT EXISTS idx_global_frames_category ON global_frames(category);
  CREATE INDEX IF NOT EXISTS idx_combo_stories_word ON combo_stories(word_id, source);
`);

// 2. Safe column migration for user_examples (checks PRAGMA table_info before ALTER TABLE)
function ensureUserExamplesChunkColumns(): void {
  const columns = db.pragma('table_info(user_examples)') as { name: string }[];
  const existing = new Set(columns.map((c) => c.name));

  const additions: { name: string; sql: string }[] = [
    { name: 'formula_type', sql: "ALTER TABLE user_examples ADD COLUMN formula_type TEXT NOT NULL DEFAULT 'free'" },
    { name: 'opener_frame_id', sql: 'ALTER TABLE user_examples ADD COLUMN opener_frame_id TEXT' },
    { name: 'middle_frame_id', sql: 'ALTER TABLE user_examples ADD COLUMN middle_frame_id TEXT' },
    { name: 'closer_frame_id', sql: 'ALTER TABLE user_examples ADD COLUMN closer_frame_id TEXT' },
    { name: 'segments_json', sql: 'ALTER TABLE user_examples ADD COLUMN segments_json TEXT' },
  ];

  for (const col of additions) {
    if (!existing.has(col.name)) {
      db.exec(col.sql);
    }
  }
}
ensureUserExamplesChunkColumns();

// 3. Prepared statements
const stmtCountDecks = db.prepare('SELECT COUNT(*) AS count FROM decks');
const stmtCountFrames = db.prepare('SELECT COUNT(*) AS count FROM global_frames');
const stmtCountMakeTemplates = db.prepare(
  "SELECT COUNT(*) AS count FROM combo_stories WHERE word_id = 'make' AND source = 'template'"
);
const stmtGetSetting = db.prepare('SELECT value FROM app_settings WHERE key = ?');
const stmtSetSetting = db.prepare(
  'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
);

export function getAppSetting(key: string): string | null {
  const row = stmtGetSetting.get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setAppSetting(key: string, value: string): void {
  stmtSetSetting.run(key, value);
}

const stmtSelectDecks = db.prepare(
  'SELECT id, word, subtitle, sort_order FROM decks ORDER BY sort_order ASC, created_at ASC'
);
const stmtSelectAxes = db.prepare(
  'SELECT deck_id, id, label, color FROM core_axes ORDER BY sort_order ASC, id ASC'
);
const stmtSelectBranches = db.prepare(
  'SELECT deck_id, id, title, color, position FROM branches ORDER BY sort_order ASC, id ASC'
);
const stmtSelectLeaves = db.prepare(
  'SELECT deck_id, id, branch_id, phrase, meaning, icon, axis_id, note, quiz_passed FROM leaves ORDER BY sort_order ASC, rowid ASC'
);
const stmtSelectSamples = db.prepare(
  'SELECT deck_id, leaf_id, sentence, blank_target FROM sample_examples ORDER BY sort_order ASC, id ASC'
);
const stmtSelectUserExamples = db.prepare(
  'SELECT id, deck_id, leaf_id, text, created_at, formula_type, opener_frame_id, middle_frame_id, closer_frame_id, segments_json FROM user_examples ORDER BY created_at DESC, rowid DESC'
);
const stmtSelectFrames = db.prepare(
  'SELECT id, category, text, meaning, context_tag, is_default, created_at FROM global_frames ORDER BY is_default DESC, created_at ASC, rowid ASC'
);
const stmtSelectComboStories = db.prepare(
  'SELECT id, word_id, title, source, leaf_ids_json, content, segments_json, created_at FROM combo_stories ORDER BY created_at DESC, rowid DESC'
);

const stmtMaxDeckOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM decks');
const stmtGetDeckOrder = db.prepare('SELECT sort_order, created_at FROM decks WHERE id = ?');
const stmtDeleteDeck = db.prepare('DELETE FROM decks WHERE id = ?');
const stmtInsertDeck = db.prepare(
  'INSERT INTO decks (id, word, subtitle, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
);
const stmtInsertAxis = db.prepare(
  'INSERT INTO core_axes (deck_id, id, label, color, sort_order) VALUES (?, ?, ?, ?, ?)'
);
const stmtInsertBranch = db.prepare(
  'INSERT INTO branches (deck_id, id, title, color, position, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
);
const stmtInsertLeaf = db.prepare(
  'INSERT INTO leaves (deck_id, id, branch_id, phrase, meaning, icon, axis_id, note, quiz_passed, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
);
const stmtInsertSample = db.prepare(
  'INSERT INTO sample_examples (deck_id, leaf_id, sentence, blank_target, sort_order) VALUES (?, ?, ?, ?, ?)'
);
const stmtInsertUserExample = db.prepare(
  'INSERT OR IGNORE INTO user_examples (id, deck_id, leaf_id, text, created_at, formula_type, opener_frame_id, middle_frame_id, closer_frame_id, segments_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
);

const stmtGetBranchExists = db.prepare('SELECT 1 FROM branches WHERE deck_id = ? AND id = ?');
const stmtGetLeaf = db.prepare(
  'SELECT id, branch_id, quiz_passed, sort_order FROM leaves WHERE deck_id = ? AND id = ?'
);
const stmtMaxLeafOrder = db.prepare(
  'SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM leaves WHERE deck_id = ? AND branch_id = ?'
);
const stmtUpdateLeaf = db.prepare(
  'UPDATE leaves SET branch_id = ?, phrase = ?, meaning = ?, icon = ?, axis_id = ?, note = ?, quiz_passed = ? WHERE deck_id = ? AND id = ?'
);
const stmtDeleteLeafSamples = db.prepare(
  'DELETE FROM sample_examples WHERE deck_id = ? AND leaf_id = ?'
);
const stmtDeleteLeaf = db.prepare('DELETE FROM leaves WHERE deck_id = ? AND id = ?');
const stmtUpdateUserExample = db.prepare(
  'UPDATE user_examples SET text = ?, formula_type = ?, opener_frame_id = ?, middle_frame_id = ?, closer_frame_id = ?, segments_json = ? WHERE id = ? AND deck_id = ? AND leaf_id = ?'
);
const stmtDeleteUserExample = db.prepare(
  'DELETE FROM user_examples WHERE id = ? AND deck_id = ? AND leaf_id = ?'
);
const stmtMarkQuizPassed = db.prepare(
  'UPDATE leaves SET quiz_passed = 1 WHERE deck_id = ? AND id = ?'
);
const stmtFindUserExampleByText = db.prepare(
  'SELECT id FROM user_examples WHERE deck_id = ? AND leaf_id = ? AND text = ? LIMIT 1'
);

// Frame statements
const stmtUpsertFrame = db.prepare(
  'INSERT INTO global_frames (id, category, text, meaning, context_tag, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET category = excluded.category, text = excluded.text, meaning = excluded.meaning, context_tag = excluded.context_tag'
);
const stmtUpdateFrame = db.prepare(
  'UPDATE global_frames SET category = ?, text = ?, meaning = ?, context_tag = ? WHERE id = ?'
);
const stmtDeleteFrame = db.prepare('DELETE FROM global_frames WHERE id = ?');

// Combo story statements
const stmtUpsertComboStory = db.prepare(
  'INSERT INTO combo_stories (id, word_id, title, source, leaf_ids_json, content, segments_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET word_id = excluded.word_id, title = excluded.title, source = excluded.source, leaf_ids_json = excluded.leaf_ids_json, content = excluded.content, segments_json = excluded.segments_json'
);
const stmtDeleteDeckTemplates = db.prepare(
  "DELETE FROM combo_stories WHERE word_id = ? AND source = 'template'"
);
const stmtDeleteComboStory = db.prepare('DELETE FROM combo_stories WHERE id = ?');

function safeParseSegments(raw: string | null): ChunkSegment[] | null {
  if (!raw) return null;
  try {
    return normalizeSegments(JSON.parse(raw));
  } catch {
    return null;
  }
}

function safeParseStringArray(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string' && Boolean(v.trim()))
      : [];
  } catch {
    return [];
  }
}

function insertSingleDeckInternal(
  deck: MindmapDeck,
  explicitOrder?: number,
  explicitCreatedAt?: number
): void {
  const now = Date.now();
  const existing = stmtGetDeckOrder.get(deck.id) as
    | { sort_order: number; created_at: number }
    | undefined;
  const sortOrder =
    explicitOrder ??
    existing?.sort_order ??
    ((stmtMaxDeckOrder.get() as { max_order: number }).max_order + 1);
  const createdAt = explicitCreatedAt ?? existing?.created_at ?? now;

  if (existing) {
    stmtDeleteDeck.run(deck.id);
  }

  stmtInsertDeck.run(deck.id, deck.word, deck.subtitle, sortOrder, createdAt, now);

  deck.coreAxes.forEach((axis, idx) => {
    stmtInsertAxis.run(deck.id, axis.id, axis.label, axis.color, idx);
  });

  deck.branches.forEach((branch, bIdx) => {
    stmtInsertBranch.run(deck.id, branch.id, branch.title, branch.color, branch.position, bIdx);

    branch.leaves.forEach((leaf, lIdx) => {
      stmtInsertLeaf.run(
        deck.id,
        leaf.id,
        branch.id,
        leaf.phrase,
        leaf.meaning,
        leaf.icon,
        leaf.axisId,
        leaf.note,
        leaf.quizPassed ? 1 : 0,
        lIdx
      );

      leaf.sampleExamples.forEach((sample, sIdx) => {
        stmtInsertSample.run(deck.id, leaf.id, sample.sentence, sample.blankTarget, sIdx);
      });

      leaf.userExamples.forEach((ue) => {
        const exampleId = ue.id || `ue-${now}-${crypto.randomBytes(4).toString('hex')}`;
        stmtInsertUserExample.run(
          exampleId,
          deck.id,
          leaf.id,
          ue.text,
          ue.createdAt || now,
          normalizeFormulaType(ue.formulaType),
          ue.openerFrameId ?? null,
          ue.middleFrameId ?? null,
          ue.closerFrameId ?? null,
          ue.segments ? JSON.stringify(ue.segments) : null
        );
      });
    });
  });

  // Save optional comboTemplates attached to the deck JSON (backward compatible)
  if (Array.isArray(deck.comboTemplates) && deck.comboTemplates.length > 0) {
    stmtDeleteDeckTemplates.run(deck.id);
    const isoNow = new Date().toISOString();
    deck.comboTemplates.forEach((tpl, idx) => {
      const tplId = tpl.id || `combo-tpl-${deck.id}-${idx + 1}-${crypto.randomBytes(3).toString('hex')}`;
      stmtUpsertComboStory.run(
        tplId,
        deck.id,
        tpl.title,
        'template',
        JSON.stringify(tpl.leafIds),
        tpl.content,
        tpl.segments ? JSON.stringify(tpl.segments) : null,
        isoNow
      );
    });
  }
}

// 4. Safe initial seeding (only inserts when target records are absent)
const seedDefaultsIfMissing = db.transaction(() => {
  const { count: deckCount } = stmtCountDecks.get() as { count: number };
  if (deckCount === 0) {
    insertSingleDeckInternal(DEFAULT_MAKE_DECK, 0);
    stmtSetSetting.run('active_deck_id', DEFAULT_MAKE_DECK.id);
  }

  const { count: frameCount } = stmtCountFrames.get() as { count: number };
  if (frameCount === 0) {
    const isoNow = new Date().toISOString();
    for (const frame of DEFAULT_GLOBAL_FRAMES) {
      stmtUpsertFrame.run(
        frame.id,
        frame.category,
        frame.text,
        frame.meaning,
        frame.contextTag,
        frame.isDefault ? 1 : 0,
        isoNow
      );
    }
  }

  const hasMakeDeck = Boolean(stmtGetDeckOrder.get('make'));
  const { count: makeTemplateCount } = stmtCountMakeTemplates.get() as { count: number };
  if (hasMakeDeck && makeTemplateCount === 0) {
    const isoNow = new Date().toISOString();
    for (const tpl of DEFAULT_MAKE_COMBO_TEMPLATES) {
      stmtUpsertComboStory.run(
        tpl.id,
        tpl.wordId,
        tpl.title,
        tpl.source,
        JSON.stringify(tpl.leafIds),
        tpl.content,
        tpl.segments ? JSON.stringify(tpl.segments) : null,
        isoNow
      );
    }
  }
});
seedDefaultsIfMissing();

export function listGlobalFrames(): GlobalFrame[] {
  const rows = stmtSelectFrames.all() as {
    id: string;
    category: FrameCategory;
    text: string;
    meaning: string;
    context_tag: string;
    is_default: number;
    created_at: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    category: r.category,
    text: r.text,
    meaning: r.meaning,
    contextTag: r.context_tag,
    isDefault: r.is_default === 1,
    createdAt: r.created_at,
  }));
}

export function listComboStories(): ComboStory[] {
  const rows = stmtSelectComboStories.all() as {
    id: string;
    word_id: string | null;
    title: string;
    source: 'template' | 'user';
    leaf_ids_json: string;
    content: string;
    segments_json: string | null;
    created_at: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    wordId: r.word_id,
    title: r.title,
    source: r.source === 'template' ? 'template' : 'user',
    leafIds: safeParseStringArray(r.leaf_ids_json),
    content: r.content,
    segments: safeParseSegments(r.segments_json),
    createdAt: r.created_at,
  }));
}

export function getLibrary(): LibraryResponse {
  const deckRows = stmtSelectDecks.all() as {
    id: string;
    word: string;
    subtitle: string;
  }[];
  const axisRows = stmtSelectAxes.all() as {
    deck_id: string;
    id: number;
    label: string;
    color: BranchColor;
  }[];
  const branchRows = stmtSelectBranches.all() as {
    deck_id: string;
    id: string;
    title: string;
    color: BranchColor;
    position: BranchPosition;
  }[];
  const leafRows = stmtSelectLeaves.all() as {
    deck_id: string;
    id: string;
    branch_id: string;
    phrase: string;
    meaning: string;
    icon: string;
    axis_id: number;
    note: string;
    quiz_passed: number;
  }[];
  const sampleRows = stmtSelectSamples.all() as {
    deck_id: string;
    leaf_id: string;
    sentence: string;
    blank_target: string;
  }[];
  const userExampleRows = stmtSelectUserExamples.all() as {
    id: string;
    deck_id: string;
    leaf_id: string;
    text: string;
    created_at: number;
    formula_type: string | null;
    opener_frame_id: string | null;
    middle_frame_id: string | null;
    closer_frame_id: string | null;
    segments_json: string | null;
  }[];

  const samplesByLeaf = new Map<string, SampleExample[]>();
  for (const row of sampleRows) {
    const key = `${row.deck_id}::${row.leaf_id}`;
    const list = samplesByLeaf.get(key) ?? [];
    list.push({ sentence: row.sentence, blankTarget: row.blank_target });
    samplesByLeaf.set(key, list);
  }

  const userExamplesByLeaf = new Map<string, UserExample[]>();
  for (const row of userExampleRows) {
    const key = `${row.deck_id}::${row.leaf_id}`;
    const list = userExamplesByLeaf.get(key) ?? [];
    list.push({
      id: row.id,
      text: row.text,
      createdAt: row.created_at,
      formulaType: normalizeFormulaType(row.formula_type),
      openerFrameId: row.opener_frame_id ?? null,
      middleFrameId: row.middle_frame_id ?? null,
      closerFrameId: row.closer_frame_id ?? null,
      segments: safeParseSegments(row.segments_json),
    });
    userExamplesByLeaf.set(key, list);
  }

  const leavesByBranch = new Map<string, LeafItem[]>();
  for (const row of leafRows) {
    const bKey = `${row.deck_id}::${row.branch_id}`;
    const lKey = `${row.deck_id}::${row.id}`;
    const list = leavesByBranch.get(bKey) ?? [];
    list.push({
      id: row.id,
      phrase: row.phrase,
      meaning: row.meaning,
      icon: row.icon,
      axisId: row.axis_id,
      note: row.note,
      sampleExamples: samplesByLeaf.get(lKey) ?? [],
      userExamples: userExamplesByLeaf.get(lKey) ?? [],
      quizPassed: row.quiz_passed === 1,
    });
    leavesByBranch.set(bKey, list);
  }

  const axesByDeck = new Map<string, CoreAxis[]>();
  for (const row of axisRows) {
    const list = axesByDeck.get(row.deck_id) ?? [];
    list.push({ id: row.id, label: row.label, color: row.color });
    axesByDeck.set(row.deck_id, list);
  }

  const branchesByDeck = new Map<string, MindmapBranch[]>();
  for (const row of branchRows) {
    const bKey = `${row.deck_id}::${row.id}`;
    const list = branchesByDeck.get(row.deck_id) ?? [];
    list.push({
      id: row.id,
      title: row.title,
      color: row.color,
      position: row.position,
      leaves: leavesByBranch.get(bKey) ?? [],
    });
    branchesByDeck.set(row.deck_id, list);
  }

  const decks: MindmapDeck[] = deckRows.map((d) => ({
    id: d.id,
    word: d.word,
    subtitle: d.subtitle,
    coreAxes: axesByDeck.get(d.id) ?? [],
    branches: branchesByDeck.get(d.id) ?? [],
  }));

  const savedActive = stmtGetSetting.get('active_deck_id') as { value: string } | undefined;
  const activeDeckId =
    savedActive && decks.some((d) => d.id === savedActive.value)
      ? savedActive.value
      : decks[0]?.id ?? DEFAULT_MAKE_DECK.id;

  return {
    decks,
    activeDeckId,
    globalFrames: listGlobalFrames(),
    comboStories: listComboStories(),
    dbFileName: DB_FILE_NAME,
  };
}

export function setActiveDeckId(deckId: string): boolean {
  const exists = stmtGetDeckOrder.get(deckId);
  if (!exists) return false;
  stmtSetSetting.run('active_deck_id', deckId);
  return true;
}

export const upsertDecks = db.transaction(
  (
    decks: MindmapDeck[],
    globalFrames?: GlobalFrame[],
    comboStories?: ComboStory[]
  ): LibraryResponse => {
    for (const deck of decks) {
      insertSingleDeckInternal(deck);
    }
    if (Array.isArray(globalFrames) && globalFrames.length > 0) {
      for (const f of globalFrames) {
        stmtUpsertFrame.run(
          f.id,
          f.category,
          f.text,
          f.meaning,
          f.contextTag,
          f.isDefault ? 1 : 0,
          f.createdAt || new Date().toISOString()
        );
      }
    }
    if (Array.isArray(comboStories) && comboStories.length > 0) {
      for (const s of comboStories) {
        stmtUpsertComboStory.run(
          s.id,
          s.wordId,
          s.title,
          s.source,
          JSON.stringify(s.leafIds),
          s.content,
          s.segments ? JSON.stringify(s.segments) : null,
          s.createdAt || new Date().toISOString()
        );
      }
    }
    if (decks[0]) {
      stmtSetSetting.run('active_deck_id', decks[0].id);
    }
    return getLibrary();
  }
);

export const deleteDeck = db.transaction(
  (deckId: string): { ok: boolean; error?: string; library?: LibraryResponse } => {
    const { count } = stmtCountDecks.get() as { count: number };
    if (count <= 1) {
      return { ok: false, error: 'Không thể xóa bộ từ cuối cùng trong thư viện.' };
    }
    const info = stmtDeleteDeck.run(deckId);
    if (info.changes === 0) {
      return { ok: false, error: 'Không tìm thấy bộ từ cần xóa.' };
    }
    const nextLib = getLibrary();
    stmtSetSetting.run('active_deck_id', nextLib.activeDeckId);
    return { ok: true, library: nextLib };
  }
);

export const saveLeaf = db.transaction(
  (
    deckId: string,
    branchId: string,
    leaf: LeafItem
  ): { ok: boolean; error?: string; library?: LibraryResponse } => {
    const branchExists = stmtGetBranchExists.get(deckId, branchId);
    if (!branchExists) {
      return { ok: false, error: 'Không tìm thấy nhánh mục tiêu trong bộ từ này.' };
    }

    const existing = stmtGetLeaf.get(deckId, leaf.id) as
      | { id: string; branch_id: string; quiz_passed: number; sort_order: number }
      | undefined;

    if (existing) {
      const nextQuizPassed = leaf.quizPassed || existing.quiz_passed === 1 ? 1 : 0;
      stmtUpdateLeaf.run(
        branchId,
        leaf.phrase,
        leaf.meaning,
        leaf.icon,
        leaf.axisId,
        leaf.note,
        nextQuizPassed,
        deckId,
        leaf.id
      );
      stmtDeleteLeafSamples.run(deckId, leaf.id);
      leaf.sampleExamples.forEach((sample, idx) => {
        stmtInsertSample.run(deckId, leaf.id, sample.sentence, sample.blankTarget, idx);
      });
    } else {
      const { max_order } = stmtMaxLeafOrder.get(deckId, branchId) as { max_order: number };
      stmtInsertLeaf.run(
        deckId,
        leaf.id,
        branchId,
        leaf.phrase,
        leaf.meaning,
        leaf.icon,
        leaf.axisId,
        leaf.note,
        leaf.quizPassed ? 1 : 0,
        max_order + 1
      );
      leaf.sampleExamples.forEach((sample, idx) => {
        stmtInsertSample.run(deckId, leaf.id, sample.sentence, sample.blankTarget, idx);
      });
      leaf.userExamples.forEach((ue) => {
        stmtInsertUserExample.run(
          ue.id,
          deckId,
          leaf.id,
          ue.text,
          ue.createdAt || Date.now(),
          normalizeFormulaType(ue.formulaType),
          ue.openerFrameId ?? null,
          ue.middleFrameId ?? null,
          ue.closerFrameId ?? null,
          ue.segments ? JSON.stringify(ue.segments) : null
        );
      });
    }

    return { ok: true, library: getLibrary() };
  }
);

export const deleteLeaf = db.transaction(
  (deckId: string, leafId: string): { ok: boolean; error?: string; library?: LibraryResponse } => {
    const info = stmtDeleteLeaf.run(deckId, leafId);
    if (info.changes === 0) {
      return { ok: false, error: 'Không tìm thấy cụm từ cần xóa.' };
    }
    return { ok: true, library: getLibrary() };
  }
);

export function addUserExample(
  deckId: string,
  leafId: string,
  payload: AddUserExamplePayload
): { ok: boolean; example?: UserExample; error?: string } {
  const leafExists = stmtGetLeaf.get(deckId, leafId);
  if (!leafExists) {
    return { ok: false, error: 'Không tìm thấy cụm từ để lưu ví dụ.' };
  }
  const example: UserExample = {
    id: `ue-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    text: payload.text,
    createdAt: Date.now(),
    formulaType: normalizeFormulaType(payload.formulaType),
    openerFrameId: payload.openerFrameId ?? null,
    middleFrameId: payload.middleFrameId ?? null,
    closerFrameId: payload.closerFrameId ?? null,
    segments: payload.segments ?? null,
  };
  stmtInsertUserExample.run(
    example.id,
    deckId,
    leafId,
    example.text,
    example.createdAt,
    example.formulaType ?? 'free',
    example.openerFrameId ?? null,
    example.middleFrameId ?? null,
    example.closerFrameId ?? null,
    example.segments ? JSON.stringify(example.segments) : null
  );
  return { ok: true, example };
}

export function updateUserExample(
  deckId: string,
  leafId: string,
  exampleId: string,
  payload: AddUserExamplePayload
): boolean {
  const info = stmtUpdateUserExample.run(
    payload.text,
    normalizeFormulaType(payload.formulaType),
    payload.openerFrameId ?? null,
    payload.middleFrameId ?? null,
    payload.closerFrameId ?? null,
    payload.segments ? JSON.stringify(payload.segments) : null,
    exampleId,
    deckId,
    leafId
  );
  return info.changes > 0;
}

export function deleteUserExample(deckId: string, leafId: string, exampleId: string): boolean {
  const info = stmtDeleteUserExample.run(exampleId, deckId, leafId);
  return info.changes > 0;
}

export function markLeafQuizPassed(deckId: string, leafId: string): boolean {
  const info = stmtMarkQuizPassed.run(deckId, leafId);
  return info.changes > 0;
}

// Global Frames CRUD
export function createGlobalFrame(input: {
  category: FrameCategory;
  text: string;
  meaning: string;
  contextTag: string;
}): GlobalFrame {
  const frame: GlobalFrame = {
    id: `frame-user-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    category: input.category,
    text: input.text,
    meaning: input.meaning,
    contextTag: input.contextTag || 'Đời thường',
    isDefault: false,
    createdAt: new Date().toISOString(),
  };
  stmtUpsertFrame.run(
    frame.id,
    frame.category,
    frame.text,
    frame.meaning,
    frame.contextTag,
    0,
    frame.createdAt
  );
  return frame;
}

export function updateGlobalFrame(
  frameId: string,
  input: { category: FrameCategory; text: string; meaning: string; contextTag: string }
): boolean {
  const info = stmtUpdateFrame.run(
    input.category,
    input.text,
    input.meaning,
    input.contextTag || 'Đời thường',
    frameId
  );
  return info.changes > 0;
}

export function deleteGlobalFrame(frameId: string): boolean {
  const info = stmtDeleteFrame.run(frameId);
  return info.changes > 0;
}

// Combo Stories CRUD
export function createComboStory(input: {
  wordId: string | null;
  title: string;
  source: 'template' | 'user';
  leafIds: string[];
  content: string;
  segments: ChunkSegment[] | null;
}): ComboStory {
  const story: ComboStory = {
    id: `combo-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    wordId: input.wordId,
    title: input.title,
    source: input.source,
    leafIds: input.leafIds,
    content: input.content,
    segments: input.segments,
    createdAt: new Date().toISOString(),
  };
  stmtUpsertComboStory.run(
    story.id,
    story.wordId,
    story.title,
    story.source,
    JSON.stringify(story.leafIds),
    story.content,
    story.segments ? JSON.stringify(story.segments) : null,
    story.createdAt
  );
  return story;
}

export function deleteComboStory(storyId: string): boolean {
  const info = stmtDeleteComboStory.run(storyId);
  return info.changes > 0;
}

// Non-destructive merge of prior localStorage decks, examples, and quiz states into SQLite
export const migrateLocalStorageLibrary = db.transaction(
  (
    incomingDecks: MindmapDeck[],
    activeDeckId?: string
  ): {
    migratedDecks: number;
    migratedExamples: number;
    migratedQuizzes: number;
    library: LibraryResponse;
  } => {
    let migratedDecks = 0;
    let migratedExamples = 0;
    let migratedQuizzes = 0;

    for (const deck of incomingDecks) {
      const existingDeck = stmtGetDeckOrder.get(deck.id);
      if (!existingDeck) {
        insertSingleDeckInternal(deck);
        migratedDecks += 1;
        continue;
      }

      for (const branch of deck.branches) {
        const branchExists = stmtGetBranchExists.get(deck.id, branch.id);
        if (!branchExists) continue;

        for (const leaf of branch.leaves) {
          const existingLeaf = stmtGetLeaf.get(deck.id, leaf.id) as
            | { id: string; branch_id: string; quiz_passed: number }
            | undefined;

          if (!existingLeaf) {
            const { max_order } = stmtMaxLeafOrder.get(deck.id, branch.id) as {
              max_order: number;
            };
            stmtInsertLeaf.run(
              deck.id,
              leaf.id,
              branch.id,
              leaf.phrase,
              leaf.meaning,
              leaf.icon,
              leaf.axisId,
              leaf.note,
              leaf.quizPassed ? 1 : 0,
              max_order + 1
            );
            leaf.sampleExamples.forEach((sample, idx) => {
              stmtInsertSample.run(deck.id, leaf.id, sample.sentence, sample.blankTarget, idx);
            });
            leaf.userExamples.forEach((ue) => {
              const id = ue.id || `ue-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
              stmtInsertUserExample.run(
                id,
                deck.id,
                leaf.id,
                ue.text,
                ue.createdAt || Date.now(),
                normalizeFormulaType(ue.formulaType),
                ue.openerFrameId ?? null,
                ue.middleFrameId ?? null,
                ue.closerFrameId ?? null,
                ue.segments ? JSON.stringify(ue.segments) : null
              );
              migratedExamples += 1;
            });
            if (leaf.quizPassed) migratedQuizzes += 1;
          } else {
            if (leaf.quizPassed && existingLeaf.quiz_passed === 0) {
              stmtMarkQuizPassed.run(deck.id, leaf.id);
              migratedQuizzes += 1;
            }
            for (const ue of leaf.userExamples) {
              const duplicate = stmtFindUserExampleByText.get(deck.id, leaf.id, ue.text);
              if (!duplicate) {
                const id = `ue-mig-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
                stmtInsertUserExample.run(
                  id,
                  deck.id,
                  leaf.id,
                  ue.text,
                  ue.createdAt || Date.now(),
                  normalizeFormulaType(ue.formulaType),
                  ue.openerFrameId ?? null,
                  ue.middleFrameId ?? null,
                  ue.closerFrameId ?? null,
                  ue.segments ? JSON.stringify(ue.segments) : null
                );
                migratedExamples += 1;
              }
            }
          }
        }
      }
    }

    if (activeDeckId && stmtGetDeckOrder.get(activeDeckId)) {
      stmtSetSetting.run('active_deck_id', activeDeckId);
    }

    return {
      migratedDecks,
      migratedExamples,
      migratedQuizzes,
      library: getLibrary(),
    };
  }
);

export async function createDatabaseSnapshot(): Promise<string> {
  const snapshotName = `snapshot-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.db`;
  const snapshotPath = path.resolve(DATA_DIR, snapshotName);
  if (!snapshotPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid snapshot path');
  }
  await db.backup(snapshotPath);
  return snapshotPath;
}
