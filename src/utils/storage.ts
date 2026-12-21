import type {
  KkkkkBackup,
  ComboStory,
  GlobalFrame,
  MindmapDeck,
} from '../types/kkkkk';
import { exportFileOrShare, type ExportTransferResult } from '../services/fileTransfer';
import {
  DeckValidationResult,
  normalizeImportPayload,
} from './deckValidation';

const LEGACY_STORAGE_KEY = 'kkkkk_library_v1';
const MIGRATED_FLAG_KEY = 'kkkkk_sqlite_migrated_v1';

export type ImportValidationResult = DeckValidationResult;

export interface LegacyLocalLibrary {
  decks: MindmapDeck[];
  activeDeckId?: string;
}

export function readPendingLegacyLocalStorage(): LegacyLocalLibrary | null {
  try {
    if (window.localStorage.getItem(MIGRATED_FLAG_KEY) === '1') {
      return null;
    }
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as { decks?: unknown; activeDeckId?: unknown };
    const validated = normalizeImportPayload({ decks: parsed?.decks });
    if (!validated.ok || !validated.decks || validated.decks.length === 0) {
      return null;
    }

    const hasCustomData = validated.decks.some((deck) => {
      if (deck.id !== 'make') return true;
      return deck.branches.some((br) =>
        br.leaves.some((l) => l.userExamples.length > 0 || Boolean(l.quizPassed))
      );
    });

    if (!hasCustomData) {
      window.localStorage.setItem(MIGRATED_FLAG_KEY, '1');
      return null;
    }

    return {
      decks: validated.decks,
      activeDeckId:
        typeof parsed?.activeDeckId === 'string' ? parsed.activeDeckId : undefined,
    };
  } catch {
    return null;
  }
}

export function markLegacyLocalStorageMigrated(): void {
  try {
    window.localStorage.setItem(MIGRATED_FLAG_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function parseAndValidateImportJson(rawText: string): ImportValidationResult {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    return { ok: false, error: 'Paste JSON or pick a .json file.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid syntax';
    return { ok: false, error: `JSON error: ${message}` };
  }

  return normalizeImportPayload(parsed);
}

export function buildMindmapBackupJson(
  decks: MindmapDeck[],
  activeDeckId: string,
  globalFrames?: GlobalFrame[],
  comboStories?: ComboStory[]
): string {
  const payload: KkkkkBackup = {
    version: 2,
    exportedAt: new Date().toISOString(),
    activeDeckId,
    decks,
    ...(globalFrames ? { globalFrames } : {}),
    ...(comboStories ? { comboStories } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export async function exportLibraryBackup(
  decks: MindmapDeck[],
  activeDeckId: string,
  globalFrames?: GlobalFrame[],
  comboStories?: ComboStory[]
): Promise<ExportTransferResult> {
  const content = buildMindmapBackupJson(decks, activeDeckId, globalFrames, comboStories);
  const dateTag = new Date().toISOString().slice(0, 10);
  return exportFileOrShare({
    filename: `speaking-mindmaps-${dateTag}.json`,
    mimeType: 'application/json',
    title: 'Speaking Mindmaps Backup',
    content,
  });
}
