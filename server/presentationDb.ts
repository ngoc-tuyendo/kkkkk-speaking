import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_CHUNK_BANK,
  DEFAULT_PRESENTATION_TRACKS,
} from '../src/data/presentationSeeds.ts';
import type {
  ActColorTheme,
  AppTheme,
  ChunkBankItem,
  ChunkDomain,
  ChunkSlotType,
  FormulaCard,
  MasteryLevel,
  PracticeLog,
  PracticeLogSource,
  PresentationAct,
  PresentationTrack,
  PresentationWorkspaceData,
  TtsRate,
} from '../src/types/presentation.ts';
import {
  normalizeActTheme,
  normalizeDomain,
  normalizeMastery,
  normalizeSlotType,
  sanitizeImageUrl,
  sanitizeSlug,
} from '../src/utils/presentationParser.ts';
import { DATA_DIR, db, getAppSetting, setAppSetting } from './db.ts';

export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Non-destructive creation of 5 new ChunkFlow tables in the same SQLite database
db.exec(`
  CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS acts (
    id TEXT PRIMARY KEY,
    track_id TEXT NOT NULL,
    act_number INTEGER NOT NULL,
    title TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT '🎯',
    illustration_svg TEXT NOT NULL DEFAULT 'preset:spotlight',
    color_theme TEXT NOT NULL DEFAULT 'blue',
    FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS formula_cards (
    id TEXT PRIMARY KEY,
    act_id TEXT NOT NULL,
    intent_tag TEXT NOT NULL DEFAULT 'Highlight',
    icon TEXT NOT NULL DEFAULT '💡',
    full_template TEXT NOT NULL,
    rhythm_beat TEXT NOT NULL DEFAULT '',
    opener_text TEXT NOT NULL DEFAULT '',
    core_text TEXT NOT NULL DEFAULT '',
    closer_text TEXT NOT NULL DEFAULT '',
    example_academic TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    mastery_level INTEGER NOT NULL DEFAULT 0,
    review_count INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (act_id) REFERENCES acts(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS chunk_bank (
    id TEXT PRIMARY KEY,
    slot_type TEXT NOT NULL,
    category_tag TEXT NOT NULL DEFAULT 'Highlight',
    domain TEXT NOT NULL DEFAULT 'academic',
    icon TEXT NOT NULL DEFAULT '🧩',
    phrase TEXT NOT NULL,
    track_id TEXT,
    visual_hint TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS practice_logs (
    id TEXT PRIMARY KEY,
    card_id TEXT,
    source_type TEXT NOT NULL DEFAULT 'formula_card',
    custom_sentence TEXT NOT NULL,
    context_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_acts_track ON acts(track_id, act_number);
  CREATE INDEX IF NOT EXISTS idx_cards_act ON formula_cards(act_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_chunk_bank_slot ON chunk_bank(slot_type, domain);
  CREATE INDEX IF NOT EXISTS idx_practice_logs_card ON practice_logs(card_id, created_at);
`);

// Prepared statements
const stmtCountTracks = db.prepare('SELECT COUNT(*) AS count FROM tracks');
const stmtCountChunkBank = db.prepare('SELECT COUNT(*) AS count FROM chunk_bank');

const stmtSelectTracks = db.prepare(
  'SELECT id, name, description, is_active, created_at FROM tracks ORDER BY is_active DESC, created_at ASC, rowid ASC'
);
const stmtSelectActs = db.prepare(
  'SELECT id, track_id, act_number, title, icon, illustration_svg, color_theme FROM acts ORDER BY act_number ASC, rowid ASC'
);
const stmtSelectCards = db.prepare(
  'SELECT id, act_id, intent_tag, icon, full_template, rhythm_beat, opener_text, core_text, closer_text, example_academic, image_url, mastery_level, review_count, sort_order FROM formula_cards ORDER BY sort_order ASC, rowid ASC'
);
const stmtSelectChunkBank = db.prepare(
  'SELECT id, slot_type, category_tag, domain, icon, phrase, track_id, visual_hint FROM chunk_bank ORDER BY rowid ASC'
);
const stmtSelectPracticeLogs = db.prepare(
  'SELECT id, card_id, source_type, custom_sentence, context_note, created_at FROM practice_logs ORDER BY created_at DESC, rowid DESC LIMIT 300'
);

const stmtInsertTrack = db.prepare(
  'INSERT INTO tracks (id, name, description, is_active, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description'
);
const stmtUpdateTrack = db.prepare(
  'UPDATE tracks SET name = ?, description = ? WHERE id = ?'
);
const stmtDeleteTrack = db.prepare('DELETE FROM tracks WHERE id = ?');
const stmtClearActiveTracks = db.prepare('UPDATE tracks SET is_active = 0');
const stmtSetTrackActive = db.prepare('UPDATE tracks SET is_active = 1 WHERE id = ?');
const stmtGetTrack = db.prepare('SELECT id FROM tracks WHERE id = ?');

const stmtInsertAct = db.prepare(
  'INSERT INTO acts (id, track_id, act_number, title, icon, illustration_svg, color_theme) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET act_number = excluded.act_number, title = excluded.title, icon = excluded.icon, illustration_svg = excluded.illustration_svg, color_theme = excluded.color_theme'
);
const stmtUpdateAct = db.prepare(
  'UPDATE acts SET act_number = ?, title = ?, icon = ?, illustration_svg = ?, color_theme = ? WHERE id = ?'
);
const stmtDeleteAct = db.prepare('DELETE FROM acts WHERE id = ?');
const stmtGetAct = db.prepare('SELECT id, track_id FROM acts WHERE id = ?');

const stmtMaxCardOrder = db.prepare(
  'SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM formula_cards WHERE act_id = ?'
);
const stmtInsertCard = db.prepare(
  `INSERT INTO formula_cards (
    id, act_id, intent_tag, icon, full_template, rhythm_beat,
    opener_text, core_text, closer_text, example_academic,
    image_url, mastery_level, review_count, sort_order
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    act_id = excluded.act_id,
    intent_tag = excluded.intent_tag,
    icon = excluded.icon,
    full_template = excluded.full_template,
    rhythm_beat = excluded.rhythm_beat,
    opener_text = excluded.opener_text,
    core_text = excluded.core_text,
    closer_text = excluded.closer_text,
    example_academic = excluded.example_academic,
    image_url = excluded.image_url`
);
const stmtUpdateCard = db.prepare(
  `UPDATE formula_cards SET
    act_id = ?, intent_tag = ?, icon = ?, full_template = ?, rhythm_beat = ?,
    opener_text = ?, core_text = ?, closer_text = ?, example_academic = ?,
    image_url = ?
  WHERE id = ?`
);
const stmtUpdateCardMastery = db.prepare(
  'UPDATE formula_cards SET mastery_level = ?, review_count = review_count + 1 WHERE id = ?'
);
const stmtDeleteCard = db.prepare('DELETE FROM formula_cards WHERE id = ?');

const stmtUpsertChunk = db.prepare(
  `INSERT INTO chunk_bank (id, slot_type, category_tag, domain, icon, phrase, track_id, visual_hint)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(id) DO UPDATE SET
     slot_type = excluded.slot_type,
     category_tag = excluded.category_tag,
     domain = excluded.domain,
     icon = excluded.icon,
     phrase = excluded.phrase,
     track_id = excluded.track_id,
     visual_hint = excluded.visual_hint`
);
const stmtDeleteChunk = db.prepare('DELETE FROM chunk_bank WHERE id = ?');

const stmtInsertPracticeLog = db.prepare(
  'INSERT INTO practice_logs (id, card_id, source_type, custom_sentence, context_note, created_at) VALUES (?, ?, ?, ?, ?, ?)'
);
const stmtDeletePracticeLog = db.prepare('DELETE FROM practice_logs WHERE id = ?');

function insertTrackHierarchyInternal(track: PresentationTrack): void {
  stmtInsertTrack.run(
    track.id,
    track.name,
    track.description,
    track.isActive ? 1 : 0,
    track.createdAt || new Date().toISOString()
  );

  for (const act of track.acts) {
    stmtInsertAct.run(
      act.id,
      track.id,
      act.actNumber,
      act.title,
      act.icon || '🎯',
      sanitizeImageUrl(act.illustrationSvg) || 'preset:spotlight',
      normalizeActTheme(act.colorTheme, act.actNumber - 1)
    );

    act.cards.forEach((card, idx) => {
      stmtInsertCard.run(
        card.id,
        act.id,
        card.intentTag,
        card.icon || '💡',
        card.fullTemplate,
        card.rhythmBeat,
        card.openerText,
        card.coreText,
        card.closerText,
        card.exampleAcademic,
        sanitizeImageUrl(card.imageUrl),
        normalizeMastery(card.masteryLevel),
        Math.max(0, Math.floor(card.reviewCount || 0)),
        idx
      );
    });
  }
}

// Safe seeding: only seeds Track A, Track B, and Chunk Bank when empty
const seedPresentationDefaults = db.transaction(() => {
  const { count: trackCount } = stmtCountTracks.get() as { count: number };
  if (trackCount === 0) {
    for (const track of DEFAULT_PRESENTATION_TRACKS) {
      insertTrackHierarchyInternal(track);
    }
  }

  const { count: bankCount } = stmtCountChunkBank.get() as { count: number };
  if (bankCount === 0) {
    for (const item of DEFAULT_CHUNK_BANK) {
      stmtUpsertChunk.run(
        item.id,
        item.slotType,
        item.categoryTag,
        item.domain,
        item.icon,
        item.phrase,
        item.trackId,
        item.visualHint
      );
    }
  } else {
    // Clean up any legacy everyday items in existing SQLite DBs
    db.exec("DELETE FROM chunk_bank WHERE LOWER(domain) = 'everyday'");
  }

  // Drop legacy example_everyday column if present on older SQLite DBs
  const cardCols = db.prepare('PRAGMA table_info(formula_cards)').all() as { name: string }[];
  if (cardCols.some((c) => c.name === 'example_everyday')) {
    try {
      db.exec('ALTER TABLE formula_cards DROP COLUMN example_everyday');
    } catch {
      // ignore if older SQLite build does not support DROP COLUMN
    }
  }
});
seedPresentationDefaults();

export function getUiPreferences(): { theme: AppTheme; ttsRate: TtsRate } {
  const rawTheme = getAppSetting('ui_theme');
  const theme: AppTheme = rawTheme === 'dark' ? 'dark' : 'light';
  const rawRate = Number(getAppSetting('tts_rate'));
  const ttsRate: TtsRate = rawRate === 0.75 || rawRate === 1.2 ? rawRate : 1;
  return { theme, ttsRate };
}

export function saveUiPreferences(prefs: {
  theme?: AppTheme;
  ttsRate?: TtsRate;
}): { theme: AppTheme; ttsRate: TtsRate } {
  if (prefs.theme === 'light' || prefs.theme === 'dark') {
    setAppSetting('ui_theme', prefs.theme);
  }
  if (prefs.ttsRate === 0.75 || prefs.ttsRate === 1 || prefs.ttsRate === 1.2) {
    setAppSetting('tts_rate', String(prefs.ttsRate));
  }
  return getUiPreferences();
}

export function getPresentationWorkspace(): PresentationWorkspaceData {
  const trackRows = stmtSelectTracks.all() as {
    id: string;
    name: string;
    description: string;
    is_active: number;
    created_at: string;
  }[];
  const actRows = stmtSelectActs.all() as {
    id: string;
    track_id: string;
    act_number: number;
    title: string;
    icon: string;
    illustration_svg: string;
    color_theme: ActColorTheme;
  }[];
  const cardRows = stmtSelectCards.all() as {
    id: string;
    act_id: string;
    intent_tag: string;
    icon: string;
    full_template: string;
    rhythm_beat: string;
    opener_text: string;
    core_text: string;
    closer_text: string;
    example_academic: string;
    image_url: string;
    mastery_level: number;
    review_count: number;
    sort_order: number;
  }[];
  const bankRows = stmtSelectChunkBank.all() as {
    id: string;
    slot_type: ChunkSlotType;
    category_tag: string;
    domain: ChunkDomain;
    icon: string;
    phrase: string;
    track_id: string | null;
    visual_hint: string;
  }[];
  const logRows = stmtSelectPracticeLogs.all() as {
    id: string;
    card_id: string | null;
    source_type: PracticeLogSource;
    custom_sentence: string;
    context_note: string;
    created_at: string;
  }[];

  const cardsByAct = new Map<string, FormulaCard[]>();
  for (const r of cardRows) {
    const list = cardsByAct.get(r.act_id) ?? [];
    list.push({
      id: r.id,
      actId: r.act_id,
      intentTag: r.intent_tag,
      icon: r.icon,
      fullTemplate: r.full_template,
      rhythmBeat: r.rhythm_beat,
      openerText: r.opener_text,
      coreText: r.core_text,
      closerText: r.closer_text,
      exampleAcademic: r.example_academic,
      imageUrl: sanitizeImageUrl(r.image_url),
      masteryLevel: normalizeMastery(r.mastery_level),
      reviewCount: r.review_count,
      sortOrder: r.sort_order,
    });
    cardsByAct.set(r.act_id, list);
  }

  const actsByTrack = new Map<string, PresentationAct[]>();
  for (const r of actRows) {
    const list = actsByTrack.get(r.track_id) ?? [];
    list.push({
      id: r.id,
      trackId: r.track_id,
      actNumber: r.act_number,
      title: r.title,
      icon: r.icon,
      illustrationSvg: sanitizeImageUrl(r.illustration_svg) || 'preset:spotlight',
      colorTheme: normalizeActTheme(r.color_theme, r.act_number - 1),
      cards: cardsByAct.get(r.id) ?? [],
    });
    actsByTrack.set(r.track_id, list);
  }

  const tracks: PresentationTrack[] = trackRows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    isActive: r.is_active === 1,
    createdAt: r.created_at,
    acts: actsByTrack.get(r.id) ?? [],
  }));

  const chunkBank: ChunkBankItem[] = bankRows.map((r) => ({
    id: r.id,
    slotType: normalizeSlotType(r.slot_type) ?? 'OPENER',
    categoryTag: r.category_tag,
    domain: normalizeDomain(r.domain),
    icon: r.icon,
    phrase: r.phrase,
    trackId: r.track_id,
    visualHint: r.visual_hint,
  }));

  const practiceLogs: PracticeLog[] = logRows.map((r) => ({
    id: r.id,
    cardId: r.card_id,
    sourceType:
      r.source_type === 'builder' || r.source_type === 'mindmap_leaf'
        ? r.source_type
        : 'formula_card',
    customSentence: r.custom_sentence,
    contextNote: r.context_note,
    createdAt: r.created_at,
  }));

  return {
    tracks,
    chunkBank,
    practiceLogs,
    settings: getUiPreferences(),
  };
}

export const createTrack = db.transaction(
  (input: { name: string; description: string }): PresentationWorkspaceData => {
    const trackId = sanitizeSlug(
      `${input.name}-${crypto.randomBytes(2).toString('hex')}`,
      `track-${Date.now()}`
    );
    const now = new Date().toISOString();
    stmtInsertTrack.run(trackId, input.name, input.description, 0, now);

    const defaultActs: { num: number; title: string; icon: string; theme: ActColorTheme; svg: string }[] = [
      { num: 1, title: 'Act 1 · Hook & Framing', icon: '🎯', theme: 'blue', svg: 'preset:spotlight' },
      { num: 2, title: 'Act 2 · Mechanism & Flow', icon: '⚙️', theme: 'indigo', svg: 'preset:pipeline' },
      { num: 3, title: 'Act 3 · Nuance & Trade-off', icon: '⚖️', theme: 'amber', svg: 'preset:balance' },
      { num: 4, title: 'Act 4 · Takeaway & Q&A', icon: '🏁', theme: 'emerald', svg: 'preset:compass' },
    ];
    for (const a of defaultActs) {
      stmtInsertAct.run(`${trackId}-act-${a.num}`, trackId, a.num, a.title, a.icon, a.svg, a.theme);
    }

    return getPresentationWorkspace();
  }
);

export function updateTrack(
  trackId: string,
  input: { name: string; description: string }
): PresentationWorkspaceData | null {
  const info = stmtUpdateTrack.run(input.name, input.description, trackId);
  if (info.changes === 0) return null;
  return getPresentationWorkspace();
}

export const setActiveTrack = db.transaction((trackId: string): boolean => {
  const exists = stmtGetTrack.get(trackId);
  if (!exists) return false;
  stmtClearActiveTracks.run();
  stmtSetTrackActive.run(trackId);
  return true;
});

export const deleteTrack = db.transaction(
  (trackId: string): { ok: boolean; error?: string; workspace?: PresentationWorkspaceData } => {
    const { count } = stmtCountTracks.get() as { count: number };
    if (count <= 1) {
      return { ok: false, error: 'Cần giữ lại ít nhất 1 Presentation Track trong hệ thống.' };
    }
    const info = stmtDeleteTrack.run(trackId);
    if (info.changes === 0) {
      return { ok: false, error: 'Không tìm thấy Track cần xóa.' };
    }
    const workspace = getPresentationWorkspace();
    if (workspace.tracks.length > 0 && !workspace.tracks.some((t) => t.isActive)) {
      stmtSetTrackActive.run(workspace.tracks[0].id);
      return { ok: true, workspace: getPresentationWorkspace() };
    }
    return { ok: true, workspace };
  }
);

export function createAct(
  trackId: string,
  input: {
    actNumber: number;
    title: string;
    icon: string;
    illustrationSvg: string;
    colorTheme: ActColorTheme;
  }
): PresentationWorkspaceData | null {
  if (!stmtGetTrack.get(trackId)) return null;
  const actId = sanitizeSlug(
    `${trackId}-act-${input.actNumber}-${crypto.randomBytes(2).toString('hex')}`,
    `act-${Date.now()}`
  );
  stmtInsertAct.run(
    actId,
    trackId,
    input.actNumber,
    input.title,
    input.icon || '🎯',
    sanitizeImageUrl(input.illustrationSvg) || 'preset:spotlight',
    normalizeActTheme(input.colorTheme, input.actNumber - 1)
  );
  return getPresentationWorkspace();
}

export function updateAct(
  actId: string,
  input: {
    actNumber: number;
    title: string;
    icon: string;
    illustrationSvg: string;
    colorTheme: ActColorTheme;
  }
): PresentationWorkspaceData | null {
  const info = stmtUpdateAct.run(
    input.actNumber,
    input.title,
    input.icon || '🎯',
    sanitizeImageUrl(input.illustrationSvg) || 'preset:spotlight',
    normalizeActTheme(input.colorTheme, input.actNumber - 1),
    actId
  );
  if (info.changes === 0) return null;
  return getPresentationWorkspace();
}

export function deleteAct(actId: string): PresentationWorkspaceData | null {
  const info = stmtDeleteAct.run(actId);
  if (info.changes === 0) return null;
  return getPresentationWorkspace();
}

export function createFormulaCard(
  actId: string,
  card: Omit<FormulaCard, 'id' | 'actId' | 'masteryLevel' | 'reviewCount'>
): PresentationWorkspaceData | null {
  if (!stmtGetAct.get(actId)) return null;
  const { max_order } = stmtMaxCardOrder.get(actId) as { max_order: number };
  const id = `card-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  stmtInsertCard.run(
    id,
    actId,
    card.intentTag,
    card.icon || '💡',
    card.fullTemplate,
    card.rhythmBeat,
    card.openerText,
    card.coreText,
    card.closerText,
    card.exampleAcademic,
    sanitizeImageUrl(card.imageUrl),
    0,
    0,
    max_order + 1
  );
  return getPresentationWorkspace();
}

export function updateFormulaCard(
  cardId: string,
  card: Omit<FormulaCard, 'id' | 'masteryLevel' | 'reviewCount'>
): PresentationWorkspaceData | null {
  if (!stmtGetAct.get(card.actId)) return null;
  const info = stmtUpdateCard.run(
    card.actId,
    card.intentTag,
    card.icon || '💡',
    card.fullTemplate,
    card.rhythmBeat,
    card.openerText,
    card.coreText,
    card.closerText,
    card.exampleAcademic,
    sanitizeImageUrl(card.imageUrl),
    cardId
  );
  if (info.changes === 0) return null;
  return getPresentationWorkspace();
}

export function rateFormulaCardMastery(
  cardId: string,
  masteryLevel: MasteryLevel
): PresentationWorkspaceData | null {
  const info = stmtUpdateCardMastery.run(normalizeMastery(masteryLevel), cardId);
  if (info.changes === 0) return null;
  return getPresentationWorkspace();
}

export function deleteFormulaCard(cardId: string): PresentationWorkspaceData | null {
  const info = stmtDeleteCard.run(cardId);
  if (info.changes === 0) return null;
  return getPresentationWorkspace();
}

export function upsertChunkBankItem(item: ChunkBankItem): PresentationWorkspaceData {
  const id = item.id || `cb-${item.slotType.toLowerCase()}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  stmtUpsertChunk.run(
    id,
    item.slotType,
    item.categoryTag,
    item.domain,
    item.icon || '🧩',
    item.phrase,
    item.trackId ?? null,
    item.visualHint || ''
  );
  return getPresentationWorkspace();
}

export function deleteChunkBankItem(itemId: string): PresentationWorkspaceData | null {
  const info = stmtDeleteChunk.run(itemId);
  if (info.changes === 0) return null;
  return getPresentationWorkspace();
}

export function createPracticeLog(input: {
  cardId: string | null;
  sourceType: PracticeLogSource;
  customSentence: string;
  contextNote: string;
}): PracticeLog {
  const log: PracticeLog = {
    id: `plog-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    cardId: input.cardId,
    sourceType: input.sourceType,
    customSentence: input.customSentence,
    contextNote: input.contextNote,
    createdAt: new Date().toISOString(),
  };
  stmtInsertPracticeLog.run(
    log.id,
    log.cardId,
    log.sourceType,
    log.customSentence,
    log.contextNote,
    log.createdAt
  );
  return log;
}

export function deletePracticeLog(logId: string): boolean {
  const info = stmtDeletePracticeLog.run(logId);
  return info.changes > 0;
}

export const importPresentationBundle = db.transaction(
  (tracks: PresentationTrack[], chunkBank: ChunkBankItem[]): PresentationWorkspaceData => {
    for (const track of tracks) {
      insertTrackHierarchyInternal(track);
    }
    for (const item of chunkBank) {
      stmtUpsertChunk.run(
        item.id,
        item.slotType,
        item.categoryTag,
        item.domain,
        item.icon || '🧩',
        item.phrase,
        item.trackId ?? null,
        item.visualHint || ''
      );
    }
    if (tracks[0]) {
      stmtClearActiveTracks.run();
      stmtSetTrackActive.run(tracks[0].id);
    }
    return getPresentationWorkspace();
  }
);

// Confined local image upload helper (PNG, JPEG, WebP, GIF; max 4MB)
const IMAGE_SIGNATURES: { ext: string; mime: string; check: (buf: Buffer) => boolean }[] = [
  {
    ext: '.png',
    mime: 'image/png',
    check: (b) => b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  {
    ext: '.jpg',
    mime: 'image/jpeg',
    check: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  {
    ext: '.webp',
    mime: 'image/webp',
    check: (b) =>
      b.length >= 12 &&
      b.toString('ascii', 0, 4) === 'RIFF' &&
      b.toString('ascii', 8, 12) === 'WEBP',
  },
  {
    ext: '.gif',
    mime: 'image/gif',
    check: (b) => b.length >= 6 && (b.toString('ascii', 0, 6) === 'GIF89a' || b.toString('ascii', 0, 6) === 'GIF87a'),
  },
];

export function saveUploadedCardImage(dataUrl: string): { ok: boolean; imageUrl?: string; error?: string } {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    return { ok: false, error: 'Chỉ hỗ trợ ảnh định dạng PNG, JPG, WebP hoặc GIF.' };
  }

  const base64Body = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
    return { ok: false, error: 'Ảnh tải lên phải nhỏ hơn 4MB.' };
  }

  const matchedSig = IMAGE_SIGNATURES.find((sig) => sig.check(buffer));
  if (!matchedSig) {
    return { ok: false, error: 'Nội dung tệp không khớp định dạng ảnh hợp lệ.' };
  }

  const fileName = `card-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${matchedSig.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, fileName);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    return { ok: false, error: 'Đường dẫn lưu tệp không hợp lệ.' };
  }

  fs.writeFileSync(targetPath, buffer);
  return { ok: true, imageUrl: `/uploads/${fileName}` };
}
