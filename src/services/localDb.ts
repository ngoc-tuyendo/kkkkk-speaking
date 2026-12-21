import type {
  BranchColor,
  BranchPosition,
  ChunkSegment,
  ComboStory,
  FormulaType,
  FrameCategory,
  GlobalFrame,
  LeafItem,
  MindmapBranch,
  MindmapDeck,
  UserExample,
} from '../types/kkkkk';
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
} from '../types/presentation';
import {
  deriveRhythmBeat,
  extractJsonString,
  normalizeActTheme,
  normalizeDomain,
  normalizeMastery,
  normalizeSlotType,
  parsePresentationJsonPayload,
  sanitizeImageUrl,
  sanitizeSlug,
} from '../utils/presentationParser';
import { parseAndValidateImportJson } from '../utils/storage';

const DB_NAME = 'kkkkk_offline_studio_v1';
const DB_VERSION = 1;

const STORES = {
  MINDMAPS: 'verb_mindmaps',
  GLOBAL_FRAMES: 'global_frames',
  COMBO_STORIES: 'combo_stories',
  TRACKS: 'tracks',
  ACTS: 'acts',
  FORMULA_CARDS: 'formula_cards',
  CHUNK_BANK: 'chunk_bank',
  PRACTICE_LOGS: 'practice_logs',
  APP_SETTINGS: 'app_settings',
} as const;

interface StoredMindmapDeck extends MindmapDeck {
  sortOrder?: number;
}

interface StoredTrackRecord {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  sortOrder: number;
}

interface StoredActRecord {
  id: string;
  trackId: string;
  actNumber: number;
  title: string;
  icon: string;
  illustrationSvg: string;
  colorTheme: ActColorTheme;
}

interface StoredFormulaCardRecord extends FormulaCard {
  sortOrder: number;
}

interface StoredSettingRecord {
  key: string;
  value: string;
}

export interface OfflineLibraryData {
  decks: MindmapDeck[];
  activeDeckId: string;
  globalFrames: GlobalFrame[];
  comboStories: ComboStory[];
  dbFileName: string;
}

export interface FullOfflineBackupPayload {
  schema: 'kkkkk-full-offline-backup-v1';
  exportedAt: string;
  decks: MindmapDeck[];
  activeDeckId: string;
  globalFrames: GlobalFrame[];
  comboStories: ComboStory[];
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

let dbPromise: Promise<IDBDatabase> | null = null;
let bootstrapPromise: Promise<{ migratedFromSqlite: boolean }> | null = null;

function createUniqueId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt hoặc WebView không hỗ trợ IndexedDB.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.MINDMAPS)) {
        db.createObjectStore(STORES.MINDMAPS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.GLOBAL_FRAMES)) {
        db.createObjectStore(STORES.GLOBAL_FRAMES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.COMBO_STORIES)) {
        db.createObjectStore(STORES.COMBO_STORIES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.TRACKS)) {
        db.createObjectStore(STORES.TRACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.ACTS)) {
        const actStore = db.createObjectStore(STORES.ACTS, { keyPath: 'id' });
        actStore.createIndex('by_track', 'trackId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.FORMULA_CARDS)) {
        const cardStore = db.createObjectStore(STORES.FORMULA_CARDS, { keyPath: 'id' });
        cardStore.createIndex('by_act', 'actId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.CHUNK_BANK)) {
        const bankStore = db.createObjectStore(STORES.CHUNK_BANK, { keyPath: 'id' });
        bankStore.createIndex('by_slot', 'slotType', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.PRACTICE_LOGS)) {
        const logStore = db.createObjectStore(STORES.PRACTICE_LOGS, { keyPath: 'id' });
        logStore.createIndex('by_card', 'cardId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.APP_SETTINGS)) {
        db.createObjectStore(STORES.APP_SETTINGS, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Không thể mở cơ sở dữ liệu cục bộ IndexedDB.'));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Lỗi thao tác IndexedDB.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Giao dịch IndexedDB thất bại.'));
    tx.onabort = () => reject(tx.error ?? new Error('Giao dịch IndexedDB bị hủy.'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const res = await reqToPromise(tx.objectStore(storeName).getAll());
  return (res as T[]) ?? [];
}

async function getByKey<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const res = await reqToPromise(tx.objectStore(storeName).get(key));
  return res as T | undefined;
}

async function putRecord<T>(storeName: string, value: T): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(value);
  await txDone(tx);
}

async function deleteByKey(storeName: string, key: IDBValidKey): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(key);
  await txDone(tx);
}

async function getSetting(key: string): Promise<string | null> {
  const rec = await getByKey<StoredSettingRecord>(STORES.APP_SETTINGS, key);
  return rec ? rec.value : null;
}

async function setSetting(key: string, value: string): Promise<void> {
  await putRecord<StoredSettingRecord>(STORES.APP_SETTINGS, { key, value });
}

function cloneDeck(deck: MindmapDeck): MindmapDeck {
  return JSON.parse(JSON.stringify(deck)) as MindmapDeck;
}

function stripDeckMeta(deck: StoredMindmapDeck): MindmapDeck {
  const { sortOrder: _ignore, ...clean } = deck;
  return clean;
}

/**
 * Compresses an uploaded image file or Data URL into a compact JPEG/WebP Data URL
 * suitable for 100% offline IndexedDB storage and single-file Full Backup JSON.
 */
export async function compressImageToOfflineDataUrl(
  input: File | string,
  maxWidth = 900,
  quality = 0.8
): Promise<string> {
  const rawDataUrl =
    typeof input === 'string'
      ? input
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('Không thể đọc tệp ảnh.'));
          };
          reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
          reader.readAsDataURL(input);
        });

  if (!rawDataUrl.startsWith('data:image/')) {
    throw new Error('Chỉ hỗ trợ định dạng ảnh PNG, JPG, WebP hoặc GIF.');
  }
  if (rawDataUrl.startsWith('data:image/svg')) {
    throw new Error('Vui lòng chọn ảnh PNG, JPG hoặc WebP (không hỗ trợ SVG tải lên).');
  }

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetW = Math.max(1, Math.round(img.width * ratio));
        const targetH = Math.max(1, Math.round(img.height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(sanitizeImageUrl(rawDataUrl));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Prefer WebP when supported on Safari/iOS 14+, fallback to JPEG
        let compressed = canvas.toDataURL('image/webp', quality);
        if (!compressed.startsWith('data:image/webp')) {
          compressed = canvas.toDataURL('image/jpeg', quality);
        }

        const safe = sanitizeImageUrl(compressed);
        if (!safe) {
          reject(new Error('Ảnh sau khi nén vẫn quá lớn. Vui lòng chọn ảnh nhỏ hơn.'));
          return;
        }
        resolve(safe);
      } catch {
        const fallback = sanitizeImageUrl(rawDataUrl);
        if (fallback) resolve(fallback);
        else reject(new Error('Không thể xử lý ảnh minh họa này.'));
      }
    };
    img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ hoặc bị hỏng.'));
    img.src = rawDataUrl;
  });
}

/**
 * Center-crops and compresses a user profile photo into a compact square Data URL (256x256)
 * for crisp Retina rendering and lightweight offline IndexedDB / JSON backup storage.
 */
export async function compressAvatarToOfflineDataUrl(
  input: File,
  size = 256,
  quality = 0.86
): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Cannot read image file.'));
    };
    reader.onerror = () => reject(new Error('Cannot read image file.'));
    reader.readAsDataURL(input);
  });

  if (!rawDataUrl.startsWith('data:image/') || rawDataUrl.startsWith('data:image/svg')) {
    throw new Error('Please choose a PNG, JPG, or WebP image.');
  }

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const minSide = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.floor((img.width - minSide) / 2));
        const sy = Math.max(0, Math.floor((img.height - minSide) / 2));

        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(sanitizeImageUrl(rawDataUrl));
          return;
        }
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        let compressed = canvas.toDataURL('image/webp', quality);
        if (!compressed.startsWith('data:image/webp')) {
          compressed = canvas.toDataURL('image/jpeg', quality);
        }

        const safe = sanitizeImageUrl(compressed);
        if (!safe) {
          reject(new Error('Image is too large. Please choose a smaller photo.'));
          return;
        }
        resolve(safe);
      } catch {
        reject(new Error('Failed to process photo.'));
      }
    };
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = rawDataUrl;
  });
}

async function tryInlineLocalUploadUrl(url: string): Promise<string> {
  if (!url || !url.startsWith('/uploads/')) return sanitizeImageUrl(url);
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1200);
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return '';
    const blob = await res.blob();
    const file = new File([blob], 'card-image.jpg', { type: blob.type || 'image/jpeg' });
    return await compressImageToOfflineDataUrl(file);
  } catch {
    return '';
  }
}

async function fetchWithShortTimeout<T>(url: string, timeoutMs = 1200): Promise<T | null> {
  if (typeof window === 'undefined') return null;
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
    return null;
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function writeFullSnapshotToStores(snapshot: {
  decks: MindmapDeck[];
  activeDeckId: string;
  globalFrames: GlobalFrame[];
  comboStories: ComboStory[];
  tracks: PresentationTrack[];
  chunkBank: ChunkBankItem[];
  practiceLogs: PracticeLog[];
  settings?: {
    theme?: AppTheme;
    ttsRate?: TtsRate;
    ttsVoiceUri?: string;
    profileName?: string;
    profileAvatar?: string;
  };
  replaceAll?: boolean;
  migratedFromSqlite?: boolean;
}): Promise<void> {
  const db = await openDatabase();
  const allStoreNames = [
    STORES.MINDMAPS,
    STORES.GLOBAL_FRAMES,
    STORES.COMBO_STORIES,
    STORES.TRACKS,
    STORES.ACTS,
    STORES.FORMULA_CARDS,
    STORES.CHUNK_BANK,
    STORES.PRACTICE_LOGS,
    STORES.APP_SETTINGS,
  ];
  const tx = db.transaction(allStoreNames, 'readwrite');

  if (snapshot.replaceAll) {
    tx.objectStore(STORES.MINDMAPS).clear();
    tx.objectStore(STORES.GLOBAL_FRAMES).clear();
    tx.objectStore(STORES.COMBO_STORIES).clear();
    tx.objectStore(STORES.TRACKS).clear();
    tx.objectStore(STORES.ACTS).clear();
    tx.objectStore(STORES.FORMULA_CARDS).clear();
    tx.objectStore(STORES.CHUNK_BANK).clear();
    tx.objectStore(STORES.PRACTICE_LOGS).clear();
  }

  const mindmapStore = tx.objectStore(STORES.MINDMAPS);
  snapshot.decks.forEach((deck, index) => {
    mindmapStore.put({ ...cloneDeck(deck), sortOrder: index } satisfies StoredMindmapDeck);
  });

  const frameStore = tx.objectStore(STORES.GLOBAL_FRAMES);
  snapshot.globalFrames.forEach((frame) => {
    frameStore.put(frame);
  });

  const comboStore = tx.objectStore(STORES.COMBO_STORIES);
  snapshot.comboStories.forEach((story) => {
    comboStore.put(story);
  });

  const trackStore = tx.objectStore(STORES.TRACKS);
  const actStore = tx.objectStore(STORES.ACTS);
  const cardStore = tx.objectStore(STORES.FORMULA_CARDS);

  snapshot.tracks.forEach((track, tIdx) => {
    trackStore.put({
      id: track.id,
      name: track.name,
      description: track.description,
      isActive: Boolean(track.isActive),
      createdAt: track.createdAt || new Date().toISOString(),
      sortOrder: tIdx,
    } satisfies StoredTrackRecord);

    track.acts.forEach((act, aIdx) => {
      actStore.put({
        id: act.id,
        trackId: track.id,
        actNumber: act.actNumber || aIdx + 1,
        title: act.title,
        icon: act.icon || '🎯',
        illustrationSvg: sanitizeImageUrl(act.illustrationSvg) || 'preset:spotlight',
        colorTheme: normalizeActTheme(act.colorTheme, aIdx),
      } satisfies StoredActRecord);

      act.cards.forEach((card, cIdx) => {
        cardStore.put({
          ...card,
          actId: act.id,
          imageUrl: sanitizeImageUrl(card.imageUrl),
          masteryLevel: normalizeMastery(card.masteryLevel),
          reviewCount: Number(card.reviewCount || 0),
          sortOrder: cIdx,
        } satisfies StoredFormulaCardRecord);
      });
    });
  });

  const bankStore = tx.objectStore(STORES.CHUNK_BANK);
  snapshot.chunkBank.forEach((item) => {
    bankStore.put(item);
  });

  const logStore = tx.objectStore(STORES.PRACTICE_LOGS);
  snapshot.practiceLogs.forEach((log) => {
    logStore.put(log);
  });

  const settingsStore = tx.objectStore(STORES.APP_SETTINGS);
  settingsStore.put({
    key: 'active_deck_id',
    value: snapshot.activeDeckId || snapshot.decks[0]?.id || '',
  });
  settingsStore.put({
    key: 'ui_theme',
    value: snapshot.settings?.theme === 'dark' ? 'dark' : 'light',
  });
  const rate = snapshot.settings?.ttsRate;
  settingsStore.put({
    key: 'tts_rate',
    value: String(rate === 0.75 || rate === 1 || rate === 1.2 ? rate : 1),
  });
  settingsStore.put({
    key: 'tts_voice_uri',
    value: typeof snapshot.settings?.ttsVoiceUri === 'string' ? snapshot.settings.ttsVoiceUri : '',
  });
  settingsStore.put({
    key: 'profile_name',
    value: typeof snapshot.settings?.profileName === 'string' ? snapshot.settings.profileName.trim() : '',
  });
  settingsStore.put({
    key: 'profile_avatar',
    value: sanitizeImageUrl(snapshot.settings?.profileAvatar ?? ''),
  });
  settingsStore.put({ key: 'initialized', value: '1' });
  if (snapshot.migratedFromSqlite) {
    settingsStore.put({ key: 'sqlite_migrated', value: '1' });
  }

  await txDone(tx);
}

/**
 * Ensures IndexedDB is ready, automatically migrating existing local Express SQLite
 * data once if available (on Web Preview), or seeding full default datasets offline.
 */
async function pruneLegacyEverydayData(): Promise<void> {
  const cleaned = await getSetting('cleanup_everyday_v1');
  if (cleaned === '1') return;

  const [rawBank, rawCards] = await Promise.all([
    getAllFromStore<ChunkBankItem & { domain?: string }>(STORES.CHUNK_BANK),
    getAllFromStore<StoredFormulaCardRecord & { exampleEveryday?: string }>(STORES.FORMULA_CARDS),
  ]);

  const everydayBankIds = rawBank
    .filter((c) => (c.domain as string) === 'everyday')
    .map((c) => c.id);
  const cardsWithLegacyField = rawCards.filter((c) => 'exampleEveryday' in c);

  if (everydayBankIds.length > 0 || cardsWithLegacyField.length > 0) {
    const db = await openDatabase();
    const tx = db.transaction([STORES.CHUNK_BANK, STORES.FORMULA_CARDS], 'readwrite');
    const bankStore = tx.objectStore(STORES.CHUNK_BANK);
    const cardStore = tx.objectStore(STORES.FORMULA_CARDS);

    everydayBankIds.forEach((id) => bankStore.delete(id));
    cardsWithLegacyField.forEach((card) => {
      const { exampleEveryday: _removed, ...rest } = card;
      cardStore.put(rest);
    });
    await txDone(tx);
  }

  await setSetting('cleanup_everyday_v1', '1');
}

async function migrateChunkBankV2(): Promise<void> {
  const migrated = await getSetting('chunk_bank_v2_migrated');
  if (migrated === '1') return;

  const { DEFAULT_CHUNK_BANK } = await import('../data/presentationSeeds');
  const existing = await getAllFromStore<ChunkBankItem>(STORES.CHUNK_BANK);

  const db = await openDatabase();
  const tx = db.transaction([STORES.CHUNK_BANK], 'readwrite');
  const bankStore = tx.objectStore(STORES.CHUNK_BANK);

  // Remove legacy default seed items (cb-*) while preserving user-created custom chunks
  existing.forEach((item) => {
    if (item.id.startsWith('cb-')) {
      bankStore.delete(item.id);
    }
  });

  DEFAULT_CHUNK_BANK.forEach((item) => {
    bankStore.put(item);
  });

  await txDone(tx);
  await setSetting('chunk_bank_v2_migrated', '1');
}

/**
 * Idempotent startup sync for modular verb seed packs (`src/data/verbs/*`).
 * Only inserts missing decks, missing leaves, or missing combo templates.
 * Never deletes or overwrites user-created examples, quiz progress, or edits.
 */
async function syncSeedVerbPacks(): Promise<void> {
  const { SEED_VERB_PACKS } = await import('../data/verbs');
  if (SEED_VERB_PACKS.length === 0) return;

  const [existingDecks, existingStories] = await Promise.all([
    getAllFromStore<StoredMindmapDeck>(STORES.MINDMAPS),
    getAllFromStore<ComboStory>(STORES.COMBO_STORIES),
  ]);

  const deckMap = new Map(existingDecks.map((d) => [d.id, d]));
  const storyIdSet = new Set(existingStories.map((s) => s.id));
  let nextSortOrder =
    existingDecks.reduce((max, d, idx) => Math.max(max, d.sortOrder ?? idx), -1) + 1;

  const decksToPut: StoredMindmapDeck[] = [];
  const storiesToPut: ComboStory[] = [];
  const nowIso = new Date().toISOString();

  for (const pack of SEED_VERB_PACKS) {
    const currentDeck = deckMap.get(pack.deck.id);
    if (!currentDeck) {
      decksToPut.push({ ...pack.deck, sortOrder: nextSortOrder++ });
    } else {
      const existingLeafIds = new Set<string>();
      currentDeck.branches.forEach((br) => br.leaves.forEach((l) => existingLeafIds.add(l.id)));

      let mutated = false;
      const mergedBranches = currentDeck.branches.map((br) => {
        const seedBranch = pack.deck.branches.find((sb) => sb.id === br.id);
        if (!seedBranch) return br;
        const missingLeaves = seedBranch.leaves.filter((sl) => !existingLeafIds.has(sl.id));
        if (missingLeaves.length === 0) return br;
        mutated = true;
        return { ...br, leaves: [...br.leaves, ...missingLeaves] };
      });

      if (mutated) {
        decksToPut.push({ ...currentDeck, branches: mergedBranches });
      }
    }

    for (const template of pack.comboTemplates) {
      if (!storyIdSet.has(template.id)) {
        storiesToPut.push({ ...template, createdAt: nowIso });
        storyIdSet.add(template.id);
      }
    }
  }

  if (decksToPut.length === 0 && storiesToPut.length === 0) return;

  const db = await openDatabase();
  const tx = db.transaction([STORES.MINDMAPS, STORES.COMBO_STORIES], 'readwrite');
  const deckStore = tx.objectStore(STORES.MINDMAPS);
  const storyStore = tx.objectStore(STORES.COMBO_STORIES);

  decksToPut.forEach((deck) => deckStore.put(deck));
  storiesToPut.forEach((story) => storyStore.put(story));

  await txDone(tx);
}

async function clearMindmapsV1(): Promise<void> {
  const cleared = await getSetting('mindmaps_cleared_v1');
  if (cleared === '1') return;

  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.MINDMAPS, STORES.COMBO_STORIES, STORES.APP_SETTINGS],
    'readwrite'
  );
  tx.objectStore(STORES.MINDMAPS).clear();
  tx.objectStore(STORES.COMBO_STORIES).clear();
  tx.objectStore(STORES.APP_SETTINGS).put({ key: 'active_deck_id', value: '' });
  tx.objectStore(STORES.APP_SETTINGS).put({ key: 'mindmaps_cleared_v1', value: '1' });
  await txDone(tx);
}

async function clearFramesV1(): Promise<void> {
  const cleared = await getSetting('frames_cleared_v1');
  if (cleared === '1') return;

  const db = await openDatabase();
  const tx = db.transaction([STORES.GLOBAL_FRAMES, STORES.APP_SETTINGS], 'readwrite');
  tx.objectStore(STORES.GLOBAL_FRAMES).clear();
  tx.objectStore(STORES.APP_SETTINGS).put({ key: 'frames_cleared_v1', value: '1' });
  await txDone(tx);
}

async function clearTracksV1(): Promise<void> {
  const cleared = await getSetting('tracks_cleared_v1');
  if (cleared === '1') return;

  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.TRACKS, STORES.ACTS, STORES.FORMULA_CARDS, STORES.APP_SETTINGS],
    'readwrite'
  );
  tx.objectStore(STORES.TRACKS).clear();
  tx.objectStore(STORES.ACTS).clear();
  tx.objectStore(STORES.FORMULA_CARDS).clear();
  tx.objectStore(STORES.APP_SETTINGS).put({ key: 'tracks_cleared_v1', value: '1' });
  await txDone(tx);
}

export function ensureLocalDbReady(): Promise<{ migratedFromSqlite: boolean }> {
  if (bootstrapPromise) return bootstrapPromise;

  bootstrapPromise = (async () => {
    const initialized = await getSetting('initialized');

    if (initialized === '1') {
      await pruneLegacyEverydayData();
      await migrateChunkBankV2();
      await clearMindmapsV1();
      await clearFramesV1();
      await clearTracksV1();
      await syncSeedVerbPacks();
      return { migratedFromSqlite: false };
    }

    const presMod = await import('../data/presentationSeeds');
    const { DEFAULT_CHUNK_BANK } = presMod;

    // Attempt one-time seamless pull from Express SQLite if running in local dev/Web Preview
    const [legacyLib, legacyWs] = await Promise.all([
      fetchWithShortTimeout<OfflineLibraryData>('/api/library', 1400),
      fetchWithShortTimeout<PresentationWorkspaceData>('/api/presentation/workspace', 1400),
    ]);

    if (legacyLib && Array.isArray(legacyLib.decks) && legacyLib.decks.length > 0) {
      const bankToSave =
        legacyWs && Array.isArray(legacyWs.chunkBank) && legacyWs.chunkBank.length > 0
          ? legacyWs.chunkBank
          : DEFAULT_CHUNK_BANK;

      const logsToSave =
        legacyWs && Array.isArray(legacyWs.practiceLogs) ? legacyWs.practiceLogs : [];

      await writeFullSnapshotToStores({
        decks: [],
        activeDeckId: '',
        globalFrames: [],
        comboStories: [],
        tracks: [],
        chunkBank: bankToSave,
        practiceLogs: logsToSave,
        settings: legacyWs?.settings,
        replaceAll: true,
        migratedFromSqlite: true,
      });

      await setSetting('mindmaps_cleared_v1', '1');
      await setSetting('frames_cleared_v1', '1');
      await setSetting('tracks_cleared_v1', '1');
      await migrateChunkBankV2();
      await syncSeedVerbPacks();
      return { migratedFromSqlite: true };
    }

    // Pure offline seed (Capacitor iOS or fresh browser)
    await writeFullSnapshotToStores({
      decks: [],
      activeDeckId: '',
      globalFrames: [],
      comboStories: [],
      tracks: [],
      chunkBank: DEFAULT_CHUNK_BANK,
      practiceLogs: [],
      settings: { theme: 'light', ttsRate: 1 },
      replaceAll: true,
      migratedFromSqlite: false,
    });

    await setSetting('chunk_bank_v2_migrated', '1');
    await setSetting('mindmaps_cleared_v1', '1');
    await setSetting('frames_cleared_v1', '1');
    await setSetting('tracks_cleared_v1', '1');
    await syncSeedVerbPacks();
    return { migratedFromSqlite: false };
  })();

  return bootstrapPromise;
}

// =====================================================================
// VERB MINDMAP, GLOBAL FRAMES & COMBO STORIES (IndexedDB)
// =====================================================================

export async function getOfflineLibrary(): Promise<OfflineLibraryData> {
  await ensureLocalDbReady();
  const [rawDecks, rawFrames, rawStories, savedActiveDeckId] = await Promise.all([
    getAllFromStore<StoredMindmapDeck>(STORES.MINDMAPS),
    getAllFromStore<GlobalFrame>(STORES.GLOBAL_FRAMES),
    getAllFromStore<ComboStory>(STORES.COMBO_STORIES),
    getSetting('active_deck_id'),
  ]);

  const decks = [...rawDecks]
    .sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999))
    .map(stripDeckMeta);

  const globalFrames = [...rawFrames].sort((a, b) =>
    (a.createdAt || '').localeCompare(b.createdAt || '')
  );

  const comboStories = [...rawStories].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );

  const activeDeckId =
    savedActiveDeckId && decks.some((d) => d.id === savedActiveDeckId)
      ? savedActiveDeckId
      : decks[0]?.id ?? '';

  return {
    decks,
    activeDeckId,
    globalFrames,
    comboStories,
    dbFileName: 'IndexedDB (Offline)',
  };
}

export async function setOfflineActiveDeckId(deckId: string): Promise<void> {
  await ensureLocalDbReady();
  await setSetting('active_deck_id', deckId);
}

export async function upsertOfflineMindmapImport(payload: {
  decks: MindmapDeck[];
  globalFrames?: GlobalFrame[];
  comboStories?: ComboStory[];
}): Promise<{ importedCount: number; library: OfflineLibraryData }> {
  await ensureLocalDbReady();
  const existingDecks = await getAllFromStore<StoredMindmapDeck>(STORES.MINDMAPS);
  const existingMap = new Map(existingDecks.map((d) => [d.id, d]));
  let nextSort = existingDecks.reduce((max, d) => Math.max(max, d.sortOrder ?? 0), 0) + 1;

  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.MINDMAPS, STORES.GLOBAL_FRAMES, STORES.COMBO_STORIES, STORES.APP_SETTINGS],
    'readwrite'
  );

  const mindmapStore = tx.objectStore(STORES.MINDMAPS);
  for (const deck of payload.decks) {
    const prev = existingMap.get(deck.id);
    const mergedDeck = cloneDeck(deck);

    // Preserve existing user examples & quizPassed if updating an existing deck without overriding them
    if (prev) {
      const prevLeafMap = new Map<string, LeafItem>();
      prev.branches.forEach((br) => br.leaves.forEach((l) => prevLeafMap.set(l.id, l)));
      mergedDeck.branches.forEach((br) => {
        br.leaves.forEach((leaf) => {
          const oldLeaf = prevLeafMap.get(leaf.id);
          if (oldLeaf) {
            const seenIds = new Set(leaf.userExamples.map((e) => e.id));
            const mergedExamples = [
              ...leaf.userExamples,
              ...oldLeaf.userExamples.filter((e) => !seenIds.has(e.id)),
            ];
            leaf.userExamples = mergedExamples;
            leaf.quizPassed = Boolean(leaf.quizPassed || oldLeaf.quizPassed);
          }
        });
      });
    }

    mindmapStore.put({
      ...mergedDeck,
      sortOrder: prev?.sortOrder ?? nextSort++,
    } satisfies StoredMindmapDeck);

    // Extract optional comboTemplates attached to imported deck JSON
    if (Array.isArray(deck.comboTemplates)) {
      const comboStore = tx.objectStore(STORES.COMBO_STORIES);
      for (const tpl of deck.comboTemplates) {
        comboStore.put({
          id: tpl.id || createUniqueId('combo'),
          wordId: deck.id,
          title: tpl.title,
          source: 'template',
          leafIds: tpl.leafIds,
          content: tpl.content,
          segments: tpl.segments ?? null,
          createdAt: new Date().toISOString(),
        } satisfies ComboStory);
      }
    }
  }

  if (Array.isArray(payload.globalFrames)) {
    const frameStore = tx.objectStore(STORES.GLOBAL_FRAMES);
    for (const frame of payload.globalFrames) {
      frameStore.put({
        ...frame,
        createdAt: frame.createdAt || new Date().toISOString(),
      });
    }
  }

  if (Array.isArray(payload.comboStories)) {
    const comboStore = tx.objectStore(STORES.COMBO_STORIES);
    for (const story of payload.comboStories) {
      comboStore.put({
        ...story,
        createdAt: story.createdAt || new Date().toISOString(),
      });
    }
  }

  if (payload.decks[0]?.id) {
    tx.objectStore(STORES.APP_SETTINGS).put({
      key: 'active_deck_id',
      value: payload.decks[0].id,
    });
  }

  await txDone(tx);
  const library = await getOfflineLibrary();
  return { importedCount: payload.decks.length, library };
}

export async function createOfflineDeck(payload: {
  word: string;
  subtitle: string;
}): Promise<{ deck: MindmapDeck; library: OfflineLibraryData }> {
  await ensureLocalDbReady();
  const cleanWord = payload.word.trim();
  if (!cleanWord) throw new Error('Deck name is required.');

  const existing = await getAllFromStore<StoredMindmapDeck>(STORES.MINDMAPS);
  const nextSort = existing.reduce((max, d) => Math.max(max, d.sortOrder ?? 0), 0) + 1;
  const deckId = `${sanitizeSlug(cleanWord, 'deck')}-${Date.now().toString(36).slice(-4)}`;

  const newDeck: StoredMindmapDeck = {
    id: deckId,
    word: cleanWord,
    subtitle: payload.subtitle.trim(),
    coreAxes: [
      { id: 1, label: 'Core 1', color: 'blue' },
      { id: 2, label: 'Core 2', color: 'orange' },
      { id: 3, label: 'Core 3', color: 'green' },
      { id: 4, label: 'Core 4', color: 'purple' },
    ],
    branches: [
      { id: `${deckId}-b1`, title: 'Branch 1', color: 'blue', position: 'top-left', leaves: [] },
      { id: `${deckId}-b2`, title: 'Branch 2', color: 'orange', position: 'top-right', leaves: [] },
      { id: `${deckId}-b3`, title: 'Branch 3', color: 'green', position: 'bottom-left', leaves: [] },
      { id: `${deckId}-b4`, title: 'Branch 4', color: 'purple', position: 'bottom-right', leaves: [] },
    ],
    sortOrder: nextSort,
  };

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, newDeck);
  await setSetting('active_deck_id', deckId);
  const library = await getOfflineLibrary();
  const { sortOrder: _s, ...plainDeck } = newDeck;
  void _s;
  return { deck: plainDeck, library };
}

export async function updateOfflineDeck(
  deckId: string,
  payload: { word: string; subtitle: string }
): Promise<OfflineLibraryData> {
  await ensureLocalDbReady();
  const existing = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!existing) throw new Error('Deck not found.');

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, {
    ...existing,
    word: payload.word.trim() || existing.word,
    subtitle: payload.subtitle.trim(),
  });
  return getOfflineLibrary();
}

export async function createOfflineBranch(
  deckId: string,
  payload: { title: string; color: BranchColor }
): Promise<OfflineLibraryData> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Deck not found.');

  const cleanTitle = payload.title.trim();
  if (!cleanTitle) throw new Error('Branch title is required.');

  const positions: BranchPosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
  const nextBranch: MindmapBranch = {
    id: createUniqueId(`${deckId}-b`),
    title: cleanTitle,
    color: payload.color || 'blue',
    position: positions[deck.branches.length % positions.length],
    leaves: [],
  };

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, {
    ...deck,
    branches: [...deck.branches, nextBranch],
  });
  return getOfflineLibrary();
}

export async function updateOfflineBranch(
  deckId: string,
  branchId: string,
  payload: { title: string; color: BranchColor }
): Promise<OfflineLibraryData> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Deck not found.');

  const nextBranches = deck.branches.map((br) =>
    br.id === branchId
      ? {
          ...br,
          title: payload.title.trim() || br.title,
          color: payload.color || br.color,
        }
      : br
  );

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, {
    ...deck,
    branches: nextBranches,
  });
  return getOfflineLibrary();
}

export async function deleteOfflineBranch(
  deckId: string,
  branchId: string
): Promise<OfflineLibraryData> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Deck not found.');

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, {
    ...deck,
    branches: deck.branches.filter((br) => br.id !== branchId),
  });
  return getOfflineLibrary();
}

export async function reorderOfflineBranches(
  deckId: string,
  orderedBranchIds: string[]
): Promise<OfflineLibraryData> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Deck not found.');

  const byId = new Map(deck.branches.map((b) => [b.id, b]));
  const positions: BranchPosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
  const nextBranches: MindmapBranch[] = [];
  const seen = new Set<string>();
  for (const id of orderedBranchIds) {
    const found = byId.get(id);
    if (found && !seen.has(id)) {
      nextBranches.push(found);
      seen.add(id);
    }
  }
  for (const br of deck.branches) {
    if (!seen.has(br.id)) nextBranches.push(br);
  }

  const withPositions = nextBranches.map((br, idx) => ({
    ...br,
    position: positions[idx % positions.length],
  }));

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, {
    ...deck,
    branches: withPositions,
  });
  return getOfflineLibrary();
}

export async function deleteOfflineDeck(deckId: string): Promise<OfflineLibraryData> {
  await ensureLocalDbReady();
  const [all, allStories] = await Promise.all([
    getAllFromStore<StoredMindmapDeck>(STORES.MINDMAPS),
    getAllFromStore<ComboStory>(STORES.COMBO_STORIES),
  ]);
  const db = await openDatabase();
  const tx = db.transaction([STORES.MINDMAPS, STORES.COMBO_STORIES], 'readwrite');
  tx.objectStore(STORES.MINDMAPS).delete(deckId);
  allStories
    .filter((s) => s.wordId === deckId)
    .forEach((s) => tx.objectStore(STORES.COMBO_STORIES).delete(s.id));
  await txDone(tx);

  const currentActive = await getSetting('active_deck_id');
  if (currentActive === deckId) {
    const remaining = all.find((d) => d.id !== deckId);
    await setSetting('active_deck_id', remaining?.id ?? '');
  }
  return getOfflineLibrary();
}

export async function saveOfflineLeaf(
  deckId: string,
  targetBranchId: string,
  leaf: LeafItem
): Promise<{ leaf: LeafItem; library: OfflineLibraryData }> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Không tìm thấy bộ từ trong IndexedDB.');

  const cleanLeaf: LeafItem = {
    ...leaf,
    id: leaf.id?.trim() || createUniqueId('leaf'),
  };

  let inserted = false;
  const nextBranches = deck.branches.map((br) => {
    const filtered = br.leaves.filter((l) => l.id !== cleanLeaf.id);
    if (br.id === targetBranchId) {
      const existingIdx = br.leaves.findIndex((l) => l.id === cleanLeaf.id);
      if (existingIdx >= 0) {
        const updated = [...br.leaves];
        updated[existingIdx] = cleanLeaf;
        inserted = true;
        return { ...br, leaves: updated };
      }
      inserted = true;
      return { ...br, leaves: [...filtered, cleanLeaf] };
    }
    return { ...br, leaves: filtered };
  });

  if (!inserted && nextBranches.length > 0) {
    nextBranches[0] = { ...nextBranches[0], leaves: [...nextBranches[0].leaves, cleanLeaf] };
  }

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, { ...deck, branches: nextBranches });
  const library = await getOfflineLibrary();
  return { leaf: cleanLeaf, library };
}

export async function deleteOfflineLeaf(
  deckId: string,
  leafId: string
): Promise<OfflineLibraryData> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Không tìm thấy bộ từ.');

  const nextBranches = deck.branches.map((br) => ({
    ...br,
    leaves: br.leaves.filter((l) => l.id !== leafId),
  }));

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, { ...deck, branches: nextBranches });
  return getOfflineLibrary();
}

export async function moveOfflineLeaf(
  deckId: string,
  leafId: string,
  targetBranchId: string,
  targetIndex?: number
): Promise<OfflineLibraryData> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Không tìm thấy bộ từ.');

  let movingLeaf: LeafItem | null = null;
  const withoutLeaf = deck.branches.map((br) => {
    const found = br.leaves.find((l) => l.id === leafId);
    if (found) movingLeaf = found;
    return {
      ...br,
      leaves: br.leaves.filter((l) => l.id !== leafId),
    };
  });

  if (!movingLeaf) return getOfflineLibrary();
  const leafToInsert: LeafItem = movingLeaf;

  const nextBranches = withoutLeaf.map((br) => {
    if (br.id !== targetBranchId) return br;
    const nextLeaves = [...br.leaves];
    const insertAt =
      typeof targetIndex === 'number' && Number.isFinite(targetIndex)
        ? Math.max(0, Math.min(nextLeaves.length, Math.floor(targetIndex)))
        : nextLeaves.length;
    nextLeaves.splice(insertAt, 0, leafToInsert);
    return { ...br, leaves: nextLeaves };
  });

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, { ...deck, branches: nextBranches });
  return getOfflineLibrary();
}

export async function addOfflineUserExample(
  deckId: string,
  leafId: string,
  payload: {
    text: string;
    formulaType?: FormulaType;
    openerFrameId?: string | null;
    middleFrameId?: string | null;
    closerFrameId?: string | null;
    segments?: ChunkSegment[] | null;
  }
): Promise<UserExample> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Không tìm thấy bộ từ.');

  const cleanText = payload.text.trim();
  if (!cleanText) throw new Error('Nội dung câu ví dụ không được để trống.');

  const example: UserExample = {
    id: createUniqueId('ex'),
    text: cleanText,
    createdAt: Date.now(),
    formulaType: payload.formulaType ?? 'free',
    openerFrameId: payload.openerFrameId ?? null,
    middleFrameId: payload.middleFrameId ?? null,
    closerFrameId: payload.closerFrameId ?? null,
    segments: payload.segments ?? null,
  };

  const nextBranches = deck.branches.map((br) => ({
    ...br,
    leaves: br.leaves.map((l) =>
      l.id !== leafId ? l : { ...l, userExamples: [example, ...l.userExamples] }
    ),
  }));

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, { ...deck, branches: nextBranches });
  return example;
}

export async function updateOfflineUserExample(
  deckId: string,
  leafId: string,
  exampleId: string,
  payload: {
    text: string;
    formulaType?: FormulaType;
    openerFrameId?: string | null;
    middleFrameId?: string | null;
    closerFrameId?: string | null;
    segments?: ChunkSegment[] | null;
  }
): Promise<void> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Không tìm thấy bộ từ.');

  const cleanText = payload.text.trim();
  if (!cleanText) throw new Error('Nội dung câu ví dụ không được để trống.');

  const nextBranches = deck.branches.map((br) => ({
    ...br,
    leaves: br.leaves.map((l) =>
      l.id !== leafId
        ? l
        : {
            ...l,
            userExamples: l.userExamples.map((ue) =>
              ue.id !== exampleId
                ? ue
                : {
                    ...ue,
                    text: cleanText,
                    formulaType: payload.formulaType ?? ue.formulaType,
                    openerFrameId: payload.openerFrameId ?? ue.openerFrameId,
                    middleFrameId: payload.middleFrameId ?? ue.middleFrameId,
                    closerFrameId: payload.closerFrameId ?? ue.closerFrameId,
                    segments: payload.segments ?? null,
                  }
            ),
          }
    ),
  }));

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, { ...deck, branches: nextBranches });
}

export async function deleteOfflineUserExample(
  deckId: string,
  leafId: string,
  exampleId: string
): Promise<void> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) throw new Error('Không tìm thấy bộ từ.');

  const nextBranches = deck.branches.map((br) => ({
    ...br,
    leaves: br.leaves.map((l) =>
      l.id !== leafId
        ? l
        : { ...l, userExamples: l.userExamples.filter((ue) => ue.id !== exampleId) }
    ),
  }));

  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, { ...deck, branches: nextBranches });
}

export async function markOfflineQuizPassed(deckId: string, leafId: string): Promise<void> {
  await ensureLocalDbReady();
  const deck = await getByKey<StoredMindmapDeck>(STORES.MINDMAPS, deckId);
  if (!deck) return;

  const nextBranches = deck.branches.map((br) => ({
    ...br,
    leaves: br.leaves.map((l) => (l.id !== leafId ? l : { ...l, quizPassed: true })),
  }));
  await putRecord<StoredMindmapDeck>(STORES.MINDMAPS, { ...deck, branches: nextBranches });
}

export async function createOfflineFrame(payload: {
  category: FrameCategory;
  text: string;
  meaning: string;
  contextTag: string;
}): Promise<GlobalFrame> {
  await ensureLocalDbReady();
  const cleanText = payload.text.trim();
  if (!cleanText) throw new Error('Nội dung khung không được để trống.');

  const frame: GlobalFrame = {
    id: createUniqueId('frame'),
    category: payload.category,
    text: cleanText,
    meaning: payload.meaning.trim(),
    contextTag: payload.contextTag.trim() || 'Thảo luận',
    isDefault: false,
    createdAt: new Date().toISOString(),
  };
  await putRecord<GlobalFrame>(STORES.GLOBAL_FRAMES, frame);
  return frame;
}

export async function updateOfflineFrame(
  frameId: string,
  payload: {
    category: FrameCategory;
    text: string;
    meaning: string;
    contextTag: string;
  }
): Promise<GlobalFrame[]> {
  await ensureLocalDbReady();
  const existing = await getByKey<GlobalFrame>(STORES.GLOBAL_FRAMES, frameId);
  if (!existing) throw new Error('Không tìm thấy khung cần cập nhật.');

  const updated: GlobalFrame = {
    ...existing,
    category: payload.category,
    text: payload.text.trim(),
    meaning: payload.meaning.trim(),
    contextTag: payload.contextTag.trim() || 'Thảo luận',
  };
  await putRecord<GlobalFrame>(STORES.GLOBAL_FRAMES, updated);
  const lib = await getOfflineLibrary();
  return lib.globalFrames;
}

export async function deleteOfflineFrame(frameId: string): Promise<void> {
  await ensureLocalDbReady();
  await deleteByKey(STORES.GLOBAL_FRAMES, frameId);
}

export async function createOfflineComboStory(payload: {
  wordId: string | null;
  title: string;
  source: 'template' | 'user';
  leafIds: string[];
  content: string;
  segments: ChunkSegment[] | null;
}): Promise<ComboStory> {
  await ensureLocalDbReady();
  const cleanContent = payload.content.trim();
  if (!cleanContent) throw new Error('Nội dung đoạn Mini-Story không được để trống.');

  const story: ComboStory = {
    id: createUniqueId('combo'),
    wordId: payload.wordId,
    title: payload.title.trim() || 'Đoạn hội thoại tự luyện',
    source: payload.source,
    leafIds: payload.leafIds,
    content: cleanContent,
    segments: payload.segments ?? null,
    createdAt: new Date().toISOString(),
  };
  await putRecord<ComboStory>(STORES.COMBO_STORIES, story);
  return story;
}

export async function deleteOfflineComboStory(storyId: string): Promise<void> {
  await ensureLocalDbReady();
  await deleteByKey(STORES.COMBO_STORIES, storyId);
}

// =====================================================================
// TRACKS STUDIO (IndexedDB)
// =====================================================================

export async function getOfflineUiPreferences(): Promise<{
  theme: AppTheme;
  ttsRate: TtsRate;
  ttsVoiceUri: string;
  profileName: string;
  profileAvatar: string;
}> {
  await ensureLocalDbReady();
  const [rawTheme, rawRate, rawVoiceUri, rawProfileName, rawProfileAvatar] = await Promise.all([
    getSetting('ui_theme'),
    getSetting('tts_rate'),
    getSetting('tts_voice_uri'),
    getSetting('profile_name'),
    getSetting('profile_avatar'),
  ]);
  const theme: AppTheme = rawTheme === 'dark' ? 'dark' : 'light';
  const parsedRate = Number(rawRate);
  const ttsRate: TtsRate =
    parsedRate === 0.75 || parsedRate === 1 || parsedRate === 1.2 ? parsedRate : 1;
  const ttsVoiceUri = typeof rawVoiceUri === 'string' ? rawVoiceUri.trim() : '';
  const profileName = typeof rawProfileName === 'string' ? rawProfileName.trim() : '';
  const profileAvatar = sanitizeImageUrl(rawProfileAvatar ?? '');
  return { theme, ttsRate, ttsVoiceUri, profileName, profileAvatar };
}

export async function saveOfflineUiPreferences(payload: {
  theme?: AppTheme;
  ttsRate?: TtsRate;
  ttsVoiceUri?: string;
  profileName?: string;
  profileAvatar?: string;
}): Promise<{
  theme: AppTheme;
  ttsRate: TtsRate;
  ttsVoiceUri: string;
  profileName: string;
  profileAvatar: string;
}> {
  await ensureLocalDbReady();
  if (payload.theme === 'light' || payload.theme === 'dark') {
    await setSetting('ui_theme', payload.theme);
  }
  if (payload.ttsRate === 0.75 || payload.ttsRate === 1 || payload.ttsRate === 1.2) {
    await setSetting('tts_rate', String(payload.ttsRate));
  }
  if (typeof payload.ttsVoiceUri === 'string') {
    await setSetting('tts_voice_uri', payload.ttsVoiceUri.trim());
  }
  if (typeof payload.profileName === 'string') {
    await setSetting('profile_name', payload.profileName.trim().slice(0, 60));
  }
  if (typeof payload.profileAvatar === 'string') {
    await setSetting('profile_avatar', payload.profileAvatar ? sanitizeImageUrl(payload.profileAvatar) : '');
  }
  return getOfflineUiPreferences();
}

export async function getOfflinePresentationWorkspace(): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const [rawTracks, rawActs, rawCards, rawBank, rawLogs, settings] = await Promise.all([
    getAllFromStore<StoredTrackRecord>(STORES.TRACKS),
    getAllFromStore<StoredActRecord>(STORES.ACTS),
    getAllFromStore<StoredFormulaCardRecord>(STORES.FORMULA_CARDS),
    getAllFromStore<ChunkBankItem>(STORES.CHUNK_BANK),
    getAllFromStore<PracticeLog>(STORES.PRACTICE_LOGS),
    getOfflineUiPreferences(),
  ]);

  const cardsByAct = new Map<string, FormulaCard[]>();
  const sortedCards = [...rawCards].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  for (const card of sortedCards) {
    const { sortOrder: _ignore, ...cleanCard } = card;
    const list = cardsByAct.get(card.actId) ?? [];
    list.push(cleanCard);
    cardsByAct.set(card.actId, list);
  }

  const actsByTrack = new Map<string, PresentationAct[]>();
  const sortedActs = [...rawActs].sort((a, b) => a.actNumber - b.actNumber);
  for (const act of sortedActs) {
    const list = actsByTrack.get(act.trackId) ?? [];
    list.push({
      ...act,
      cards: cardsByAct.get(act.id) ?? [],
    });
    actsByTrack.set(act.trackId, list);
  }

  const sortedTracks = [...rawTracks].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  const tracks: PresentationTrack[] = sortedTracks.map((tr) => ({
    id: tr.id,
    name: tr.name,
    description: tr.description,
    isActive: tr.isActive,
    createdAt: tr.createdAt,
    acts: actsByTrack.get(tr.id) ?? [],
  }));

  if (tracks.length > 0 && !tracks.some((t) => t.isActive)) {
    tracks[0].isActive = true;
  }

  const practiceLogs = [...rawLogs].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );

  return {
    tracks,
    chunkBank: rawBank.filter((c) => (c.domain as string) !== 'everyday'),
    practiceLogs,
    settings,
  };
}

export async function createOfflineTrack(payload: {
  name: string;
  description: string;
}): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const cleanName = payload.name.trim();
  if (!cleanName) throw new Error('Tên Track không được để trống.');

  const existing = await getAllFromStore<StoredTrackRecord>(STORES.TRACKS);
  const nextSort = existing.reduce((m, t) => Math.max(m, t.sortOrder ?? 0), 0) + 1;
  const trackId = `${sanitizeSlug(cleanName, 'track')}-${Date.now().toString(36).slice(-4)}`;

  const defaultActs: StoredActRecord[] = [
    {
      id: `${trackId}-act-1`,
      trackId,
      actNumber: 1,
      title: 'ACT 1: Hook & Frame',
      icon: '🎯',
      illustrationSvg: 'preset:spotlight',
      colorTheme: 'blue',
    },
    {
      id: `${trackId}-act-2`,
      trackId,
      actNumber: 2,
      title: 'ACT 2: Core Evidence',
      icon: '🔬',
      illustrationSvg: 'preset:pipeline',
      colorTheme: 'indigo',
    },
    {
      id: `${trackId}-act-3`,
      trackId,
      actNumber: 3,
      title: 'ACT 3: Trade-offs & Nuance',
      icon: '⚖️',
      illustrationSvg: 'preset:balance',
      colorTheme: 'amber',
    },
    {
      id: `${trackId}-act-4`,
      trackId,
      actNumber: 4,
      title: 'ACT 4: Takeaway & Q&A',
      icon: '🧭',
      illustrationSvg: 'preset:compass',
      colorTheme: 'emerald',
    },
  ];

  const db = await openDatabase();
  const tx = db.transaction([STORES.TRACKS, STORES.ACTS], 'readwrite');
  const trackStore = tx.objectStore(STORES.TRACKS);
  for (const prev of existing) {
    if (prev.isActive) trackStore.put({ ...prev, isActive: false });
  }
  trackStore.put({
    id: trackId,
    name: cleanName,
    description: payload.description.trim(),
    isActive: true,
    createdAt: new Date().toISOString(),
    sortOrder: nextSort,
  } satisfies StoredTrackRecord);

  const actStore = tx.objectStore(STORES.ACTS);
  defaultActs.forEach((act) => actStore.put(act));
  await txDone(tx);

  return getOfflinePresentationWorkspace();
}

export async function updateOfflineTrack(
  trackId: string,
  payload: { name: string; description: string }
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const existing = await getByKey<StoredTrackRecord>(STORES.TRACKS, trackId);
  if (!existing) throw new Error('Không tìm thấy Track cần cập nhật.');

  await putRecord<StoredTrackRecord>(STORES.TRACKS, {
    ...existing,
    name: payload.name.trim() || existing.name,
    description: payload.description.trim(),
  });
  return getOfflinePresentationWorkspace();
}

export async function activateOfflineTrack(trackId: string): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const all = await getAllFromStore<StoredTrackRecord>(STORES.TRACKS);
  const db = await openDatabase();
  const tx = db.transaction(STORES.TRACKS, 'readwrite');
  const store = tx.objectStore(STORES.TRACKS);
  for (const tr of all) {
    store.put({ ...tr, isActive: tr.id === trackId });
  }
  await txDone(tx);
  return getOfflinePresentationWorkspace();
}

export async function deleteOfflineTrack(trackId: string): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const [tracks, acts, cards] = await Promise.all([
    getAllFromStore<StoredTrackRecord>(STORES.TRACKS),
    getAllFromStore<StoredActRecord>(STORES.ACTS),
    getAllFromStore<StoredFormulaCardRecord>(STORES.FORMULA_CARDS),
  ]);

  const actIds = new Set(acts.filter((a) => a.trackId === trackId).map((a) => a.id));
  const db = await openDatabase();
  const tx = db.transaction([STORES.TRACKS, STORES.ACTS, STORES.FORMULA_CARDS], 'readwrite');
  tx.objectStore(STORES.TRACKS).delete(trackId);
  actIds.forEach((id) => tx.objectStore(STORES.ACTS).delete(id));
  cards.forEach((c) => {
    if (actIds.has(c.actId)) tx.objectStore(STORES.FORMULA_CARDS).delete(c.id);
  });

  const remaining = tracks.filter((t) => t.id !== trackId);
  if (remaining.length > 0 && !remaining.some((t) => t.isActive)) {
    tx.objectStore(STORES.TRACKS).put({ ...remaining[0], isActive: true });
  }
  await txDone(tx);

  return getOfflinePresentationWorkspace();
}

export async function createOfflineAct(
  trackId: string,
  payload: {
    title: string;
    icon: string;
    colorTheme: ActColorTheme;
    illustrationSvg?: string;
  }
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const cleanTitle = payload.title.trim();
  if (!cleanTitle) throw new Error('Action title is required.');

  const allActs = await getAllFromStore<StoredActRecord>(STORES.ACTS);
  const trackActs = allActs.filter((a) => a.trackId === trackId);
  const nextActNumber = trackActs.reduce((m, a) => Math.max(m, a.actNumber ?? 0), 0) + 1;

  const act: StoredActRecord = {
    id: createUniqueId(`${trackId}-act`),
    trackId,
    actNumber: nextActNumber,
    title: cleanTitle,
    icon: payload.icon.trim() || '🎯',
    illustrationSvg: sanitizeImageUrl(payload.illustrationSvg || 'preset:spotlight'),
    colorTheme: payload.colorTheme || 'blue',
  };

  await putRecord<StoredActRecord>(STORES.ACTS, act);
  return getOfflinePresentationWorkspace();
}

export async function updateOfflineAct(
  actId: string,
  payload: {
    title: string;
    icon: string;
    colorTheme: ActColorTheme;
    illustrationSvg?: string;
  }
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const existing = await getByKey<StoredActRecord>(STORES.ACTS, actId);
  if (!existing) throw new Error('Action not found.');

  const updated: StoredActRecord = {
    ...existing,
    title: payload.title.trim() || existing.title,
    icon: payload.icon.trim() || existing.icon,
    colorTheme: payload.colorTheme || existing.colorTheme,
    illustrationSvg:
      payload.illustrationSvg !== undefined
        ? sanitizeImageUrl(payload.illustrationSvg)
        : existing.illustrationSvg,
  };

  await putRecord<StoredActRecord>(STORES.ACTS, updated);
  return getOfflinePresentationWorkspace();
}

export async function deleteOfflineAct(actId: string): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const [acts, cards] = await Promise.all([
    getAllFromStore<StoredActRecord>(STORES.ACTS),
    getAllFromStore<StoredFormulaCardRecord>(STORES.FORMULA_CARDS),
  ]);
  const target = acts.find((a) => a.id === actId);
  if (!target) return getOfflinePresentationWorkspace();

  const db = await openDatabase();
  const tx = db.transaction([STORES.ACTS, STORES.FORMULA_CARDS], 'readwrite');
  tx.objectStore(STORES.ACTS).delete(actId);
  cards.forEach((c) => {
    if (c.actId === actId) tx.objectStore(STORES.FORMULA_CARDS).delete(c.id);
  });

  const remainingTrackActs = acts
    .filter((a) => a.trackId === target.trackId && a.id !== actId)
    .sort((a, b) => a.actNumber - b.actNumber);
  remainingTrackActs.forEach((act, idx) => {
    if (act.actNumber !== idx + 1) {
      tx.objectStore(STORES.ACTS).put({ ...act, actNumber: idx + 1 });
    }
  });
  await txDone(tx);

  return getOfflinePresentationWorkspace();
}

export async function reorderOfflineActs(
  trackId: string,
  orderedActIds: string[]
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const acts = await getAllFromStore<StoredActRecord>(STORES.ACTS);
  const trackActs = acts.filter((a) => a.trackId === trackId);
  const byId = new Map(trackActs.map((a) => [a.id, a]));

  const nextList: StoredActRecord[] = [];
  const seen = new Set<string>();
  for (const id of orderedActIds) {
    const found = byId.get(id);
    if (found && !seen.has(id)) {
      nextList.push(found);
      seen.add(id);
    }
  }
  for (const act of trackActs.sort((a, b) => a.actNumber - b.actNumber)) {
    if (!seen.has(act.id)) {
      nextList.push(act);
    }
  }

  const db = await openDatabase();
  const tx = db.transaction(STORES.ACTS, 'readwrite');
  const store = tx.objectStore(STORES.ACTS);
  nextList.forEach((act, idx) => {
    const nextNum = idx + 1;
    if (act.actNumber !== nextNum) {
      store.put({ ...act, actNumber: nextNum });
    }
  });
  await txDone(tx);

  return getOfflinePresentationWorkspace();
}

export async function createOfflineFormulaCard(
  actId: string,
  payload: Omit<FormulaCard, 'id' | 'actId' | 'masteryLevel' | 'reviewCount'>
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const existingCards = await getAllFromStore<StoredFormulaCardRecord>(STORES.FORMULA_CARDS);
  const actCards = existingCards.filter((c) => c.actId === actId);
  const nextSort = actCards.reduce((m, c) => Math.max(m, c.sortOrder ?? 0), 0) + 1;

  const opener = payload.openerText.trim();
  const core = payload.coreText.trim();
  const closer = payload.closerText.trim();
  const fullTemplate = payload.fullTemplate.trim();
  if (!fullTemplate) throw new Error('Công thức Full Template không được để trống.');

  const card: StoredFormulaCardRecord = {
    id: createUniqueId('card'),
    actId,
    intentTag: payload.intentTag.trim() || 'Highlight',
    icon: payload.icon.trim() || '💡',
    fullTemplate,
    rhythmBeat: deriveRhythmBeat(payload.rhythmBeat, opener, core, closer, fullTemplate),
    openerText: opener,
    coreText: core,
    closerText: closer,
    exampleAcademic: payload.exampleAcademic.trim(),
    imageUrl: sanitizeImageUrl(payload.imageUrl),
    masteryLevel: 0,
    reviewCount: 0,
    sortOrder: nextSort,
  };

  await putRecord<StoredFormulaCardRecord>(STORES.FORMULA_CARDS, card);
  return getOfflinePresentationWorkspace();
}

export async function updateOfflineFormulaCard(
  cardId: string,
  payload: Omit<FormulaCard, 'id' | 'masteryLevel' | 'reviewCount'>
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const existing = await getByKey<StoredFormulaCardRecord>(STORES.FORMULA_CARDS, cardId);
  if (!existing) throw new Error('Không tìm thấy thẻ công thức.');

  const opener = payload.openerText.trim();
  const core = payload.coreText.trim();
  const closer = payload.closerText.trim();
  const fullTemplate = payload.fullTemplate.trim() || existing.fullTemplate;

  const updated: StoredFormulaCardRecord = {
    ...existing,
    actId: payload.actId || existing.actId,
    intentTag: payload.intentTag.trim() || existing.intentTag,
    icon: payload.icon.trim() || existing.icon,
    fullTemplate,
    rhythmBeat: deriveRhythmBeat(payload.rhythmBeat, opener, core, closer, fullTemplate),
    openerText: opener,
    coreText: core,
    closerText: closer,
    exampleAcademic: payload.exampleAcademic.trim(),
    imageUrl: sanitizeImageUrl(payload.imageUrl),
  };

  await putRecord<StoredFormulaCardRecord>(STORES.FORMULA_CARDS, updated);
  return getOfflinePresentationWorkspace();
}

export async function rateOfflineCardMastery(
  cardId: string,
  masteryLevel: MasteryLevel
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const existing = await getByKey<StoredFormulaCardRecord>(STORES.FORMULA_CARDS, cardId);
  if (!existing) throw new Error('Không tìm thấy thẻ công thức.');

  await putRecord<StoredFormulaCardRecord>(STORES.FORMULA_CARDS, {
    ...existing,
    masteryLevel: normalizeMastery(masteryLevel),
    reviewCount: (existing.reviewCount || 0) + 1,
  });
  return getOfflinePresentationWorkspace();
}

export async function deleteOfflineFormulaCard(
  cardId: string
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  await deleteByKey(STORES.FORMULA_CARDS, cardId);
  return getOfflinePresentationWorkspace();
}

export async function saveOfflineChunkBankItem(
  payload: Partial<ChunkBankItem> & { slotType: ChunkSlotType; phrase: string }
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  const slotType = normalizeSlotType(payload.slotType);
  const phrase = payload.phrase.trim();
  if (!slotType || !phrase) throw new Error('Vui lòng nhập đầy đủ loại khối và nội dung cụm.');

  const item: ChunkBankItem = {
    id: payload.id?.trim() || createUniqueId('cb'),
    slotType,
    categoryTag: payload.categoryTag?.trim() || '',
    domain: normalizeDomain(payload.domain) as ChunkDomain,
    icon: payload.icon?.trim() || '🧩',
    phrase,
    trackId: payload.trackId ?? null,
    visualHint: payload.visualHint?.trim() || '',
  };
  await putRecord<ChunkBankItem>(STORES.CHUNK_BANK, item);
  return getOfflinePresentationWorkspace();
}

export async function deleteOfflineChunkBankItem(
  itemId: string
): Promise<PresentationWorkspaceData> {
  await ensureLocalDbReady();
  await deleteByKey(STORES.CHUNK_BANK, itemId);
  return getOfflinePresentationWorkspace();
}

export async function addOfflinePracticeLog(payload: {
  cardId: string | null;
  sourceType: PracticeLogSource;
  customSentence: string;
  contextNote: string;
}): Promise<PracticeLog> {
  await ensureLocalDbReady();
  const cleanSentence = payload.customSentence.trim();
  if (!cleanSentence) throw new Error('Câu thực hành không được để trống.');

  const log: PracticeLog = {
    id: createUniqueId('plog'),
    cardId: payload.cardId ?? null,
    sourceType: payload.sourceType,
    customSentence: cleanSentence,
    contextNote: payload.contextNote.trim(),
    createdAt: new Date().toISOString(),
  };
  await putRecord<PracticeLog>(STORES.PRACTICE_LOGS, log);
  return log;
}

export async function deleteOfflinePracticeLog(logId: string): Promise<void> {
  await ensureLocalDbReady();
  await deleteByKey(STORES.PRACTICE_LOGS, logId);
}

export async function importOfflinePresentation(content: string): Promise<{
  importedTracks: number;
  importedChunks: number;
  workspace: PresentationWorkspaceData;
}> {
  await ensureLocalDbReady();
  let parsed: {
    ok: boolean;
    tracks?: PresentationTrack[];
    chunkBank?: ChunkBankItem[];
    error?: string;
  };

  try {
    const cleaned = extractJsonString(content);
    const jsonObj: unknown = JSON.parse(cleaned);
    parsed = parsePresentationJsonPayload(jsonObj);
  } catch (err) {
    throw new Error(
      `JSON không đúng cú pháp: ${err instanceof Error ? err.message : 'Lỗi phân tích'}`
    );
  }

  if (!parsed.ok) {
    throw new Error(parsed.error || 'Dữ liệu nhập vào không hợp lệ.');
  }

  const parsedTracks: PresentationTrack[] = parsed.tracks ?? [];
  const parsedChunkBank: ChunkBankItem[] = parsed.chunkBank ?? [];

  const existingTracks = await getAllFromStore<StoredTrackRecord>(STORES.TRACKS);
  let nextSort = existingTracks.reduce((m, t) => Math.max(m, t.sortOrder ?? 0), 0) + 1;

  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.TRACKS, STORES.ACTS, STORES.FORMULA_CARDS, STORES.CHUNK_BANK],
    'readwrite'
  );
  const trackStore = tx.objectStore(STORES.TRACKS);
  const actStore = tx.objectStore(STORES.ACTS);
  const cardStore = tx.objectStore(STORES.FORMULA_CARDS);
  const bankStore = tx.objectStore(STORES.CHUNK_BANK);

  if (parsedTracks.length > 0) {
    for (const prev of existingTracks) {
      if (prev.isActive) trackStore.put({ ...prev, isActive: false });
    }
  }

  parsedTracks.forEach((track, tIdx) => {
    trackStore.put({
      id: track.id,
      name: track.name,
      description: track.description,
      isActive: tIdx === 0,
      createdAt: track.createdAt || new Date().toISOString(),
      sortOrder: nextSort++,
    } satisfies StoredTrackRecord);

    track.acts.forEach((act, aIdx) => {
      actStore.put({
        id: act.id,
        trackId: track.id,
        actNumber: act.actNumber || aIdx + 1,
        title: act.title,
        icon: act.icon || '🎯',
        illustrationSvg: sanitizeImageUrl(act.illustrationSvg) || 'preset:spotlight',
        colorTheme: normalizeActTheme(act.colorTheme, aIdx),
      } satisfies StoredActRecord);

      act.cards.forEach((card, cIdx) => {
        cardStore.put({
          ...card,
          actId: act.id,
          imageUrl: sanitizeImageUrl(card.imageUrl),
          masteryLevel: normalizeMastery(card.masteryLevel),
          reviewCount: Number(card.reviewCount || 0),
          sortOrder: cIdx,
        } satisfies StoredFormulaCardRecord);
      });
    });
  });

  parsedChunkBank.forEach((item) => {
    bankStore.put(item);
  });

  await txDone(tx);
  const workspace = await getOfflinePresentationWorkspace();
  return {
    importedTracks: parsedTracks.length,
    importedChunks: parsedChunkBank.length,
    workspace,
  };
}

// =====================================================================
// FULL 1-FILE OFFLINE BACKUP (ALL 9 INDEXEDDB STORES)
// =====================================================================

export async function exportFullOfflineBackup(): Promise<FullOfflineBackupPayload> {
  const [library, workspace] = await Promise.all([
    getOfflineLibrary(),
    getOfflinePresentationWorkspace(),
  ]);

  return {
    schema: 'kkkkk-full-offline-backup-v1',
    exportedAt: new Date().toISOString(),
    decks: library.decks,
    activeDeckId: library.activeDeckId,
    globalFrames: library.globalFrames,
    comboStories: library.comboStories,
    tracks: workspace.tracks,
    chunkBank: workspace.chunkBank,
    practiceLogs: workspace.practiceLogs,
    settings: workspace.settings,
  };
}

export async function importFullOfflineBackup(rawJson: string): Promise<{
  decksCount: number;
  tracksCount: number;
  chunksCount: number;
  logsCount: number;
  library: OfflineLibraryData;
  workspace: PresentationWorkspaceData;
}> {
  await ensureLocalDbReady();
  let parsed: Record<string, unknown>;
  try {
    const obj = JSON.parse(rawJson.trim());
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new Error('JSON phải là một đối tượng hợp lệ.');
    }
    parsed = obj as Record<string, unknown>;
  } catch (err) {
    throw new Error(
      err instanceof Error ? `Lỗi cú pháp JSON: ${err.message}` : 'Tệp JSON không hợp lệ.'
    );
  }

  let decksCount = 0;
  let tracksCount = 0;
  let chunksCount = 0;
  let logsCount = 0;

  // Case 1: Full Offline Backup v1 (contains both Mindmap + Presentation stores)
  if (parsed.schema === 'kkkkk-full-offline-backup-v1') {
    const rawDecks = Array.isArray(parsed.decks) ? parsed.decks : [];
    const mindmapCheck =
      rawDecks.length > 0
        ? parseAndValidateImportJson(
            JSON.stringify({
              decks: rawDecks,
              globalFrames: parsed.globalFrames,
              comboStories: parsed.comboStories,
            })
          )
        : null;

    if (mindmapCheck && !mindmapCheck.ok) {
      throw new Error(mindmapCheck.error || 'Dữ liệu Mindmap trong tệp Backup không hợp lệ.');
    }

    const presentationCheck = parsePresentationJsonPayload({
      tracks: parsed.tracks ?? [],
      chunkBank: parsed.chunkBank ?? [],
    });

    const validatedTracks = presentationCheck.ok ? (presentationCheck.tracks ?? []) : [];
    const validatedBank = presentationCheck.ok ? (presentationCheck.chunkBank ?? []) : [];

    const validatedLogs: PracticeLog[] = Array.isArray(parsed.practiceLogs)
      ? parsed.practiceLogs
          .filter(
            (l): l is Record<string, unknown> =>
              Boolean(l) && typeof l === 'object' && typeof (l as Record<string, unknown>).customSentence === 'string'
          )
          .map((l) => ({
            id: typeof l.id === 'string' && l.id.trim() ? l.id.trim() : createUniqueId('plog'),
            cardId: typeof l.cardId === 'string' ? l.cardId : null,
            sourceType:
              l.sourceType === 'builder' || l.sourceType === 'mindmap_leaf'
                ? l.sourceType
                : 'formula_card',
            customSentence: String(l.customSentence).trim(),
            contextNote: typeof l.contextNote === 'string' ? l.contextNote.trim() : '',
            createdAt: typeof l.createdAt === 'string' ? l.createdAt : new Date().toISOString(),
          }))
      : [];

    const settingsObj =
      parsed.settings && typeof parsed.settings === 'object'
        ? (parsed.settings as Record<string, unknown>)
        : {};
    const theme: AppTheme = settingsObj.theme === 'dark' ? 'dark' : 'light';
    const rateNum = Number(settingsObj.ttsRate);
    const ttsRate: TtsRate = rateNum === 0.75 || rateNum === 1 || rateNum === 1.2 ? rateNum : 1;
    const ttsVoiceUri =
      typeof settingsObj.ttsVoiceUri === 'string' ? settingsObj.ttsVoiceUri.trim() : '';
    const profileName =
      typeof settingsObj.profileName === 'string' ? settingsObj.profileName.trim().slice(0, 60) : '';
    const profileAvatar = sanitizeImageUrl(settingsObj.profileAvatar ?? '');

    const existingLib = await getOfflineLibrary();
    const existingWs = await getOfflinePresentationWorkspace();

    const finalDecks =
      mindmapCheck?.decks && mindmapCheck.decks.length > 0 ? mindmapCheck.decks : existingLib.decks;
    const finalFrames =
      mindmapCheck?.globalFrames && mindmapCheck.globalFrames.length > 0
        ? mindmapCheck.globalFrames
        : existingLib.globalFrames;
    const finalCombos =
      mindmapCheck?.comboStories && mindmapCheck.comboStories.length > 0
        ? mindmapCheck.comboStories
        : existingLib.comboStories;
    const finalTracks = validatedTracks.length > 0 ? validatedTracks : existingWs.tracks;
    const finalBank = validatedBank.length > 0 ? validatedBank : existingWs.chunkBank;

    await writeFullSnapshotToStores({
      decks: finalDecks,
      activeDeckId:
        typeof parsed.activeDeckId === 'string' ? parsed.activeDeckId : finalDecks[0]?.id || 'make',
      globalFrames: finalFrames,
      comboStories: finalCombos,
      tracks: finalTracks,
      chunkBank: finalBank,
      practiceLogs: validatedLogs,
      settings: { theme, ttsRate, ttsVoiceUri, profileName, profileAvatar },
      replaceAll: true,
    });

    decksCount = finalDecks.length;
    tracksCount = finalTracks.length;
    chunksCount = finalBank.length;
    logsCount = validatedLogs.length;
  } else {
    // Fallback: try Mindmap JSON or Presentation JSON
    const mindmapAttempt = parseAndValidateImportJson(rawJson);
    if (mindmapAttempt.ok && mindmapAttempt.decks) {
      await upsertOfflineMindmapImport({
        decks: mindmapAttempt.decks,
        globalFrames: mindmapAttempt.globalFrames,
        comboStories: mindmapAttempt.comboStories,
      });
      decksCount = mindmapAttempt.decks.length;
    } else {
      const presAttempt = parsePresentationJsonPayload(parsed);
      if (presAttempt.ok) {
        const res = await importOfflinePresentation(rawJson);
        tracksCount = res.importedTracks;
        chunksCount = res.importedChunks;
      } else {
        throw new Error('Tệp JSON không khớp định dạng Full Backup, Mindmap hay Presentation Track.');
      }
    }
  }

  const [library, workspace] = await Promise.all([
    getOfflineLibrary(),
    getOfflinePresentationWorkspace(),
  ]);

  return { decksCount, tracksCount, chunksCount, logsCount, library, workspace };
}
