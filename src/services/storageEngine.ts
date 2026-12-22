import { Capacitor } from '@capacitor/core';
import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
  type capSQLiteSet,
  type capSQLiteVersionUpgrade,
} from '@capacitor-community/sqlite';

export const IDB_DB_NAME = 'kkkkk_offline_studio_v1';
export const IDB_DB_VERSION = 1;

export const SQLITE_DB_NAME = 'kkkkk_speaking_studio';
export const SQLITE_SCHEMA_VERSION = 1;

export const STORES = {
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

export type StoreName = (typeof STORES)[keyof typeof STORES];

export const ALL_STORES: readonly StoreName[] = [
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

export type BatchOp =
  | { type: 'clear'; store: StoreName }
  | { type: 'put'; store: StoreName; value: unknown }
  | { type: 'delete'; store: StoreName; key: string };

export interface StorageEngineInfo {
  engine: 'ios-sqlite' | 'native-sqlite' | 'web-indexeddb';
  label: string;
  dbName: string;
  schemaVersion: number;
  location: string;
  icloudBackupEligible: boolean;
  migratedFromIndexedDb: boolean;
}

export interface StorageEngine {
  init(): Promise<void>;
  getInfo(): StorageEngineInfo;
  getAll<T>(store: StoreName): Promise<T[]>;
  getByKey<T>(store: StoreName, key: string): Promise<T | undefined>;
  put<T>(store: StoreName, value: T): Promise<void>;
  delete(store: StoreName, key: string): Promise<void>;
  runBatch(ops: BatchOp[]): Promise<void>;
}

/**
 * Versioned SQLite schema migrations for iOS/Android native storage.
 *
 * How to evolve the database schema in future updates without losing user data:
 * 1. Increment `SQLITE_SCHEMA_VERSION` above (e.g. 1 -> 2).
 * 2. Append a new `{ toVersion: 2, statements: ['ALTER TABLE ...', ...] }` block below.
 * 3. On launch, `@capacitor-community/sqlite` compares SQLite's native `PRAGMA user_version`
 *    against `SQLITE_SCHEMA_VERSION` and executes only newer upgrades inside a transaction.
 */
export const SQLITE_V1_TABLES: string[] = [
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS verb_mindmaps (
    id TEXT PRIMARY KEY NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS global_frames (
    id TEXT PRIMARY KEY NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS combo_stories (
    id TEXT PRIMARY KEY NOT NULL,
    created_at TEXT NOT NULL DEFAULT '',
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 0,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS acts (
    id TEXT PRIMARY KEY NOT NULL,
    track_id TEXT NOT NULL DEFAULT '',
    act_number INTEGER NOT NULL DEFAULT 1,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_acts_track_id ON acts(track_id);`,
  `CREATE TABLE IF NOT EXISTS formula_cards (
    id TEXT PRIMARY KEY NOT NULL,
    act_id TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_formula_cards_act_id ON formula_cards(act_id);`,
  `CREATE TABLE IF NOT EXISTS chunk_bank (
    id TEXT PRIMARY KEY NOT NULL,
    slot_type TEXT NOT NULL DEFAULT '',
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_chunk_bank_slot_type ON chunk_bank(slot_type);`,
  `CREATE TABLE IF NOT EXISTS practice_logs (
    id TEXT PRIMARY KEY NOT NULL,
    card_id TEXT,
    created_at TEXT NOT NULL DEFAULT '',
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_practice_logs_card_id ON practice_logs(card_id);`,
];

export const SQLITE_UPGRADE_STATEMENTS: capSQLiteVersionUpgrade[] = [
  {
    toVersion: 1,
    statements: SQLITE_V1_TABLES,
  },
];

export interface SqlStatementWithValues {
  statement: string;
  values: unknown[];
}

export function buildUpsertStatement(
  store: StoreName,
  value: unknown,
  nowIso = new Date().toISOString()
): SqlStatementWithValues {
  const rec = (value ?? {}) as Record<string, unknown>;

  switch (store) {
    case STORES.APP_SETTINGS:
      return {
        statement:
          'INSERT OR REPLACE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?);',
        values: [String(rec.key ?? ''), String(rec.value ?? ''), nowIso],
      };
    case STORES.MINDMAPS:
      return {
        statement:
          'INSERT OR REPLACE INTO verb_mindmaps (id, sort_order, payload, updated_at) VALUES (?, ?, ?, ?);',
        values: [
          String(rec.id ?? ''),
          Number.isFinite(Number(rec.sortOrder)) ? Number(rec.sortOrder) : 0,
          JSON.stringify(value),
          nowIso,
        ],
      };
    case STORES.GLOBAL_FRAMES:
      return {
        statement:
          'INSERT OR REPLACE INTO global_frames (id, category, payload, updated_at) VALUES (?, ?, ?, ?);',
        values: [
          String(rec.id ?? ''),
          String(rec.category ?? ''),
          JSON.stringify(value),
          nowIso,
        ],
      };
    case STORES.COMBO_STORIES:
      return {
        statement:
          'INSERT OR REPLACE INTO combo_stories (id, created_at, payload, updated_at) VALUES (?, ?, ?, ?);',
        values: [
          String(rec.id ?? ''),
          String(rec.createdAt ?? ''),
          JSON.stringify(value),
          nowIso,
        ],
      };
    case STORES.TRACKS:
      return {
        statement:
          'INSERT OR REPLACE INTO tracks (id, sort_order, is_active, payload, updated_at) VALUES (?, ?, ?, ?, ?);',
        values: [
          String(rec.id ?? ''),
          Number.isFinite(Number(rec.sortOrder)) ? Number(rec.sortOrder) : 0,
          rec.isActive ? 1 : 0,
          JSON.stringify(value),
          nowIso,
        ],
      };
    case STORES.ACTS:
      return {
        statement:
          'INSERT OR REPLACE INTO acts (id, track_id, act_number, payload, updated_at) VALUES (?, ?, ?, ?, ?);',
        values: [
          String(rec.id ?? ''),
          String(rec.trackId ?? ''),
          Number.isFinite(Number(rec.actNumber)) ? Number(rec.actNumber) : 1,
          JSON.stringify(value),
          nowIso,
        ],
      };
    case STORES.FORMULA_CARDS:
      return {
        statement:
          'INSERT OR REPLACE INTO formula_cards (id, act_id, sort_order, payload, updated_at) VALUES (?, ?, ?, ?, ?);',
        values: [
          String(rec.id ?? ''),
          String(rec.actId ?? ''),
          Number.isFinite(Number(rec.sortOrder)) ? Number(rec.sortOrder) : 0,
          JSON.stringify(value),
          nowIso,
        ],
      };
    case STORES.CHUNK_BANK:
      return {
        statement:
          'INSERT OR REPLACE INTO chunk_bank (id, slot_type, payload, updated_at) VALUES (?, ?, ?, ?);',
        values: [
          String(rec.id ?? ''),
          String(rec.slotType ?? ''),
          JSON.stringify(value),
          nowIso,
        ],
      };
    case STORES.PRACTICE_LOGS:
      return {
        statement:
          'INSERT OR REPLACE INTO practice_logs (id, card_id, created_at, payload, updated_at) VALUES (?, ?, ?, ?, ?);',
        values: [
          String(rec.id ?? ''),
          rec.cardId == null ? null : String(rec.cardId),
          String(rec.createdAt ?? ''),
          JSON.stringify(value),
          nowIso,
        ],
      };
  }
}

export function buildDeleteStatement(store: StoreName, key: string): SqlStatementWithValues {
  const pkCol = store === STORES.APP_SETTINGS ? 'key' : 'id';
  return {
    statement: `DELETE FROM ${store} WHERE ${pkCol} = ?;`,
    values: [key],
  };
}

export function buildClearStatement(store: StoreName): SqlStatementWithValues {
  return {
    statement: `DELETE FROM ${store};`,
    values: [],
  };
}

export function buildBatchStatements(ops: BatchOp[], nowIso = new Date().toISOString()): capSQLiteSet[] {
  return ops.map((op) => {
    if (op.type === 'clear') return buildClearStatement(op.store);
    if (op.type === 'delete') return buildDeleteStatement(op.store, op.key);
    return buildUpsertStatement(op.store, op.value, nowIso);
  });
}

export function parseSqliteRow<T>(store: StoreName, row: Record<string, unknown>): T | undefined {
  if (store === STORES.APP_SETTINGS) {
    if (typeof row.key !== 'string') return undefined;
    return { key: row.key, value: String(row.value ?? '') } as T;
  }
  if (typeof row.payload !== 'string') return undefined;
  try {
    return JSON.parse(row.payload) as T;
  } catch {
    return undefined;
  }
}

// =====================================================================
// WEB ENGINE: IndexedDB (used for Mac/Browser testing)
// =====================================================================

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

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt hoặc WebView không hỗ trợ IndexedDB.'));
      return;
    }

    const request = indexedDB.open(IDB_DB_NAME, IDB_DB_VERSION);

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
    request.onerror = () =>
      reject(request.error ?? new Error('Không thể mở cơ sở dữ liệu cục bộ IndexedDB.'));
  });
}

class IndexedDbStorageEngine implements StorageEngine {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = openIndexedDb().catch((err) => {
        this.dbPromise = null;
        throw err;
      });
    }
    return this.dbPromise;
  }

  async init(): Promise<void> {
    await this.getDb();
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        await navigator.storage.persist();
      }
    } catch {
      // Optional best-effort browser persistence request
    }
  }

  getInfo(): StorageEngineInfo {
    return {
      engine: 'web-indexeddb',
      label: 'Browser IndexedDB (Web Test)',
      dbName: IDB_DB_NAME,
      schemaVersion: IDB_DB_VERSION,
      location: 'Browser Site Storage',
      icloudBackupEligible: false,
      migratedFromIndexedDb: false,
    };
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    const db = await this.getDb();
    const tx = db.transaction(store, 'readonly');
    const res = await reqToPromise(tx.objectStore(store).getAll());
    return (res as T[]) ?? [];
  }

  async getByKey<T>(store: StoreName, key: string): Promise<T | undefined> {
    const db = await this.getDb();
    const tx = db.transaction(store, 'readonly');
    const res = await reqToPromise(tx.objectStore(store).get(key));
    return res as T | undefined;
  }

  async put<T>(store: StoreName, value: T): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value);
    await txDone(tx);
  }

  async delete(store: StoreName, key: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    await txDone(tx);
  }

  async runBatch(ops: BatchOp[]): Promise<void> {
    if (ops.length === 0) return;
    const db = await this.getDb();
    const storeNames = Array.from(new Set(ops.map((op) => op.store)));
    const tx = db.transaction(storeNames, 'readwrite');
    for (const op of ops) {
      const objectStore = tx.objectStore(op.store);
      if (op.type === 'clear') {
        objectStore.clear();
      } else if (op.type === 'delete') {
        objectStore.delete(op.key);
      } else {
        objectStore.put(op.value);
      }
    }
    await txDone(tx);
  }
}

// =====================================================================
// NATIVE ENGINE: Apple iOS / Android SQLite (@capacitor-community/sqlite)
// =====================================================================

/**
 * Reads all records from a legacy WKWebView IndexedDB database if present and initialized.
 * Used once on iPhone when upgrading from an older IndexedDB build to Native SQLite.
 */
async function readLegacyIndexedDbSnapshot(): Promise<BatchOp[] | null> {
  if (typeof indexedDB === 'undefined') return null;

  try {
    if (typeof indexedDB.databases === 'function') {
      const dbs = await indexedDB.databases();
      const exists = dbs.some((d) => d.name === IDB_DB_NAME);
      if (!exists) return null;
    }

    const db = await openIndexedDb();
    try {
      if (!db.objectStoreNames.contains(STORES.APP_SETTINGS)) return null;

      const checkTx = db.transaction(STORES.APP_SETTINGS, 'readonly');
      const initRec = (await reqToPromise(
        checkTx.objectStore(STORES.APP_SETTINGS).get('initialized')
      )) as { key: string; value: string } | undefined;

      if (initRec?.value !== '1') return null;

      const ops: BatchOp[] = [];
      for (const storeName of ALL_STORES) {
        if (!db.objectStoreNames.contains(storeName)) continue;
        const tx = db.transaction(storeName, 'readonly');
        const rows = (await reqToPromise(tx.objectStore(storeName).getAll())) as unknown[];
        for (const row of rows) {
          ops.push({ type: 'put', store: storeName, value: row });
        }
      }

      if (ops.length === 0) return null;
      ops.push({
        type: 'put',
        store: STORES.APP_SETTINGS,
        value: { key: 'migrated_from_indexeddb_at', value: new Date().toISOString() },
      });
      return ops;
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

class NativeSqliteStorageEngine implements StorageEngine {
  private sqlite = new SQLiteConnection(CapacitorSQLite);
  private db: SQLiteDBConnection | null = null;
  private initPromise: Promise<void> | null = null;
  private writeQueue: Promise<void> = Promise.resolve();
  private migratedFromIndexedDb = false;

  private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(task, task);
    this.writeQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  private async ensureOpen(): Promise<SQLiteDBConnection> {
    if (this.db) {
      const openState = await this.db.isDBOpen();
      if (openState.result) return this.db;
    }
    await this.init();
    if (!this.db) {
      throw new Error('Không thể khởi tạo kết nối SQLite trên thiết bị.');
    }
    return this.db;
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      // Register each version upgrade individually for iOS plugin compatibility
      for (const upgrade of SQLITE_UPGRADE_STATEMENTS) {
        await this.sqlite.addUpgradeStatement(SQLITE_DB_NAME, [upgrade]);
      }

      const consistency = await this.sqlite.checkConnectionsConsistency();
      const isConn = (await this.sqlite.isConnection(SQLITE_DB_NAME, false)).result;

      let conn: SQLiteDBConnection;
      if (consistency.result && isConn) {
        conn = await this.sqlite.retrieveConnection(SQLITE_DB_NAME, false);
      } else {
        conn = await this.sqlite.createConnection(
          SQLITE_DB_NAME,
          false,
          'no-encryption',
          SQLITE_SCHEMA_VERSION,
          false
        );
      }

      const alreadyOpen = (await conn.isDBOpen()).result;
      if (!alreadyOpen) {
        await conn.open();
      }

      // Belt-and-suspenders: guarantee v1 schema tables exist even if DB was pre-created
      await conn.execute(SQLITE_V1_TABLES.join('\n'), true);

      // Enable WAL journaling for crash resilience on iOS flash storage
      try {
        await conn.execute('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;', false);
      } catch {
        // Ignore if WAL PRAGMA is restricted
      }

      this.db = conn;

      // One-time rescue migration: if SQLite is brand-new but WKWebView IndexedDB has data, import it
      const initSetting = await this.getByKey<{ key: string; value: string }>(
        STORES.APP_SETTINGS,
        'initialized'
      );
      if (initSetting?.value !== '1') {
        const legacyOps = await readLegacyIndexedDbSnapshot();
        if (legacyOps && legacyOps.length > 0) {
          await this.runBatch(legacyOps);
          this.migratedFromIndexedDb = true;
        }
      }
    })().catch((err) => {
      this.initPromise = null;
      this.db = null;
      throw err;
    });

    return this.initPromise;
  }

  getInfo(): StorageEngineInfo {
    const platform = Capacitor.getPlatform();
    const isIos = platform === 'ios';
    return {
      engine: isIos ? 'ios-sqlite' : 'native-sqlite',
      label: isIos ? 'iOS Native SQLite' : 'Native SQLite',
      dbName: `${SQLITE_DB_NAME}SQLite.db`,
      schemaVersion: SQLITE_SCHEMA_VERSION,
      location: isIos ? 'Library/CapacitorDatabase' : 'App Databases',
      icloudBackupEligible: isIos,
      migratedFromIndexedDb: this.migratedFromIndexedDb,
    };
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    const db = await this.ensureOpen();
    const sql =
      store === STORES.APP_SETTINGS
        ? 'SELECT key, value FROM app_settings;'
        : `SELECT payload FROM ${store};`;
    const res = await db.query(sql, []);
    const rows = (res.values ?? []) as Record<string, unknown>[];
    const items: T[] = [];
    for (const row of rows) {
      const parsed = parseSqliteRow<T>(store, row);
      if (parsed !== undefined) items.push(parsed);
    }
    return items;
  }

  async getByKey<T>(store: StoreName, key: string): Promise<T | undefined> {
    const db = await this.ensureOpen();
    const sql =
      store === STORES.APP_SETTINGS
        ? 'SELECT key, value FROM app_settings WHERE key = ? LIMIT 1;'
        : `SELECT payload FROM ${store} WHERE id = ? LIMIT 1;`;
    const res = await db.query(sql, [key]);
    const row = (res.values?.[0] ?? null) as Record<string, unknown> | null;
    if (!row) return undefined;
    return parseSqliteRow<T>(store, row);
  }

  async put<T>(store: StoreName, value: T): Promise<void> {
    return this.enqueueWrite(async () => {
      const db = await this.ensureOpen();
      const { statement, values } = buildUpsertStatement(store, value);
      await db.run(statement, values, true);
    });
  }

  async delete(store: StoreName, key: string): Promise<void> {
    return this.enqueueWrite(async () => {
      const db = await this.ensureOpen();
      const { statement, values } = buildDeleteStatement(store, key);
      await db.run(statement, values, true);
    });
  }

  async runBatch(ops: BatchOp[]): Promise<void> {
    if (ops.length === 0) return;
    return this.enqueueWrite(async () => {
      const db = await this.ensureOpen();
      const set = buildBatchStatements(ops);
      await db.executeSet(set, true);
    });
  }
}

// =====================================================================
// ACTIVE ENGINE SINGLETON
// =====================================================================

let activeEngine: StorageEngine | null = null;

export function isNativeSqlitePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getStorageEngine(): StorageEngine {
  if (!activeEngine) {
    activeEngine = isNativeSqlitePlatform()
      ? new NativeSqliteStorageEngine()
      : new IndexedDbStorageEngine();
  }
  return activeEngine;
}

export function getStorageEngineInfo(): StorageEngineInfo {
  return getStorageEngine().getInfo();
}
