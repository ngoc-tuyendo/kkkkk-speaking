import {
  addOfflineUserExample,
  createOfflineBranch,
  createOfflineComboStory,
  createOfflineDeck,
  createOfflineFrame,
  deleteOfflineBranch,
  deleteOfflineComboStory,
  deleteOfflineDeck,
  deleteOfflineFrame,
  deleteOfflineLeaf,
  deleteOfflineUserExample,
  ensureLocalDbReady,
  exportFullOfflineBackup,
  getOfflineLibrary,
  importFullOfflineBackup,
  markOfflineQuizPassed,
  moveOfflineLeaf,
  reorderOfflineBranches,
  saveOfflineLeaf,
  setOfflineActiveDeckId,
  updateOfflineBranch,
  updateOfflineDeck,
  updateOfflineFrame,
  updateOfflineUserExample,
  upsertOfflineMindmapImport,
} from '../services/localDb';
import { exportFileOrShare, type ExportTransferResult } from '../services/fileTransfer';
import type {
  BranchColor,
  ChunkSegment,
  ComboStory,
  FormulaType,
  FrameCategory,
  GlobalFrame,
  LeafItem,
  MindmapDeck,
  UserExample,
} from '../types/kkkkk';
import type { PresentationWorkspaceData } from '../types/presentation';

export interface LibraryData {
  decks: MindmapDeck[];
  activeDeckId: string;
  globalFrames: GlobalFrame[];
  comboStories: ComboStory[];
  dbFileName: string;
}

export interface MigrateResponse {
  ok: boolean;
  migratedDecks: number;
  migratedExamples: number;
  migratedQuizzes: number;
  library: LibraryData;
}

export interface ExampleInputPayload {
  text: string;
  formulaType?: FormulaType;
  openerFrameId?: string | null;
  middleFrameId?: string | null;
  closerFrameId?: string | null;
  segments?: ChunkSegment[] | null;
}

export async function bootstrapOfflineStorage(): Promise<{ migratedFromSqlite: boolean }> {
  return ensureLocalDbReady();
}

export function fetchLibrary(): Promise<LibraryData> {
  return getOfflineLibrary();
}

export async function saveActiveDeckId(deckId: string): Promise<{ ok: boolean }> {
  await setOfflineActiveDeckId(deckId);
  return { ok: true };
}

export async function importDecksToDb(payload: {
  decks: MindmapDeck[];
  globalFrames?: GlobalFrame[];
  comboStories?: ComboStory[];
}): Promise<{ ok: boolean; importedCount: number; library: LibraryData }> {
  const res = await upsertOfflineMindmapImport(payload);
  return { ok: true, ...res };
}

export async function deleteDeckFromDb(
  deckId: string
): Promise<{ ok: boolean; library: LibraryData }> {
  const library = await deleteOfflineDeck(deckId);
  return { ok: true, library };
}

export async function createDeckInDb(payload: {
  word: string;
  subtitle: string;
}): Promise<{ ok: boolean; deck: MindmapDeck; library: LibraryData }> {
  const res = await createOfflineDeck(payload);
  return { ok: true, ...res };
}

export async function updateDeckInDb(
  deckId: string,
  payload: { word: string; subtitle: string }
): Promise<{ ok: boolean; library: LibraryData }> {
  const library = await updateOfflineDeck(deckId, payload);
  return { ok: true, library };
}

export async function createBranchInDb(
  deckId: string,
  payload: { title: string; color: BranchColor }
): Promise<{ ok: boolean; library: LibraryData }> {
  const library = await createOfflineBranch(deckId, payload);
  return { ok: true, library };
}

export async function updateBranchInDb(
  deckId: string,
  branchId: string,
  payload: { title: string; color: BranchColor }
): Promise<{ ok: boolean; library: LibraryData }> {
  const library = await updateOfflineBranch(deckId, branchId, payload);
  return { ok: true, library };
}

export async function deleteBranchFromDb(
  deckId: string,
  branchId: string
): Promise<{ ok: boolean; library: LibraryData }> {
  const library = await deleteOfflineBranch(deckId, branchId);
  return { ok: true, library };
}

export async function reorderBranchesInDb(
  deckId: string,
  orderedBranchIds: string[]
): Promise<{ ok: boolean; library: LibraryData }> {
  const library = await reorderOfflineBranches(deckId, orderedBranchIds);
  return { ok: true, library };
}

export async function saveLeafToDb(
  deckId: string,
  branchId: string,
  leaf: LeafItem
): Promise<{ ok: boolean; leaf: LeafItem; library: LibraryData }> {
  const res = await saveOfflineLeaf(deckId, branchId, leaf);
  return { ok: true, ...res };
}

export async function deleteLeafFromDb(
  deckId: string,
  leafId: string
): Promise<{ ok: boolean; library: LibraryData }> {
  const library = await deleteOfflineLeaf(deckId, leafId);
  return { ok: true, library };
}

export async function moveLeafInDb(
  deckId: string,
  leafId: string,
  targetBranchId: string,
  targetIndex?: number
): Promise<{ ok: boolean; library: LibraryData }> {
  const library = await moveOfflineLeaf(deckId, leafId, targetBranchId, targetIndex);
  return { ok: true, library };
}

export async function addUserExampleToDb(
  deckId: string,
  leafId: string,
  payload: ExampleInputPayload
): Promise<{ ok: boolean; example: UserExample }> {
  const example = await addOfflineUserExample(deckId, leafId, payload);
  return { ok: true, example };
}

export async function updateUserExampleInDb(
  deckId: string,
  leafId: string,
  exampleId: string,
  payload: ExampleInputPayload
): Promise<{ ok: boolean }> {
  await updateOfflineUserExample(deckId, leafId, exampleId, payload);
  return { ok: true };
}

export async function deleteUserExampleFromDb(
  deckId: string,
  leafId: string,
  exampleId: string
): Promise<{ ok: boolean }> {
  await deleteOfflineUserExample(deckId, leafId, exampleId);
  return { ok: true };
}

export async function markQuizPassedInDb(
  deckId: string,
  leafId: string
): Promise<{ ok: boolean }> {
  await markOfflineQuizPassed(deckId, leafId);
  return { ok: true };
}

// Global Frames API (IndexedDB)
export async function createFrameInDb(payload: {
  category: FrameCategory;
  text: string;
  meaning: string;
  contextTag: string;
}): Promise<{ ok: boolean; frame: GlobalFrame }> {
  const frame = await createOfflineFrame(payload);
  return { ok: true, frame };
}

export async function updateFrameInDb(
  frameId: string,
  payload: {
    category: FrameCategory;
    text: string;
    meaning: string;
    contextTag: string;
  }
): Promise<{ ok: boolean; frames: GlobalFrame[] }> {
  const frames = await updateOfflineFrame(frameId, payload);
  return { ok: true, frames };
}

export async function deleteFrameFromDb(frameId: string): Promise<{ ok: boolean }> {
  await deleteOfflineFrame(frameId);
  return { ok: true };
}

// Combo Stories API (IndexedDB)
export async function createComboStoryInDb(payload: {
  wordId: string | null;
  title: string;
  source: 'template' | 'user';
  leafIds: string[];
  content: string;
  segments: ChunkSegment[] | null;
}): Promise<{ ok: boolean; story: ComboStory }> {
  const story = await createOfflineComboStory(payload);
  return { ok: true, story };
}

export async function deleteComboStoryFromDb(storyId: string): Promise<{ ok: boolean }> {
  await deleteOfflineComboStory(storyId);
  return { ok: true };
}

export async function migrateLocalToDb(
  decks: MindmapDeck[],
  activeDeckId?: string
): Promise<MigrateResponse> {
  const res = await upsertOfflineMindmapImport({ decks });
  if (activeDeckId) {
    await setOfflineActiveDeckId(activeDeckId);
  }
  const library = await getOfflineLibrary();
  return {
    ok: true,
    migratedDecks: res.importedCount,
    migratedExamples: 0,
    migratedQuizzes: 0,
    library,
  };
}

/**
 * Exports a single unified Full Offline Backup JSON covering ALL 9 IndexedDB stores
 * via iOS Share Sheet (when supported) or Desktop file download.
 */
export async function exportFullBackupFile(): Promise<{
  result: ExportTransferResult;
  json: string;
}> {
  const snapshot = await exportFullOfflineBackup();
  const json = JSON.stringify(snapshot, null, 2);
  const dateTag = new Date().toISOString().slice(0, 10);
  const result = await exportFileOrShare({
    filename: `speaking-full-backup-${dateTag}.json`,
    mimeType: 'application/json',
    title: 'Speaking Full Offline Backup',
    content: json,
  });
  return { result, json };
}

export async function getFullBackupJsonString(): Promise<string> {
  const snapshot = await exportFullOfflineBackup();
  return JSON.stringify(snapshot, null, 2);
}

export async function importFullBackupJsonToDb(rawJson: string): Promise<{
  decksCount: number;
  tracksCount: number;
  chunksCount: number;
  logsCount: number;
  library: LibraryData;
  workspace: PresentationWorkspaceData;
}> {
  return importFullOfflineBackup(rawJson);
}
