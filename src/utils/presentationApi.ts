import {
  activateOfflineTrack,
  addOfflinePracticeLog,
  compressImageToOfflineDataUrl,
  createOfflineAct,
  createOfflineFormulaCard,
  createOfflineTrack,
  deleteOfflineAct,
  deleteOfflineChunkBankItem,
  deleteOfflineFormulaCard,
  deleteOfflinePracticeLog,
  deleteOfflineTrack,
  getOfflinePresentationWorkspace,
  importOfflinePresentation,
  rateOfflineCardMastery,
  reorderOfflineActs,
  saveOfflineChunkBankItem,
  saveOfflineUiPreferences,
  updateOfflineAct,
  updateOfflineFormulaCard,
  updateOfflineTrack,
} from '../services/localDb';
import { exportFileOrShare, type ExportTransferResult } from '../services/fileTransfer';
import type {
  ActColorTheme,
  AppTheme,
  ChunkBankItem,
  FormulaCard,
  MasteryLevel,
  PracticeLog,
  PracticeLogSource,
  PresentationWorkspaceData,
  TtsRate,
} from '../types/presentation';

export function fetchPresentationWorkspace(): Promise<PresentationWorkspaceData> {
  return getOfflinePresentationWorkspace();
}

export async function saveUiPreferencesToDb(payload: {
  theme?: AppTheme;
  ttsRate?: TtsRate;
  ttsVoiceUri?: string;
  profileName?: string;
  profileAvatar?: string;
}): Promise<{
  ok: boolean;
  settings: {
    theme: AppTheme;
    ttsRate: TtsRate;
    ttsVoiceUri: string;
    profileName: string;
    profileAvatar: string;
  };
}> {
  const settings = await saveOfflineUiPreferences(payload);
  return { ok: true, settings };
}

export async function createTrackInDb(payload: {
  name: string;
  description: string;
}): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await createOfflineTrack(payload);
  return { ok: true, workspace };
}

export async function updateTrackInDb(
  trackId: string,
  payload: { name: string; description: string }
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await updateOfflineTrack(trackId, payload);
  return { ok: true, workspace };
}

export async function activateTrackInDb(
  trackId: string
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await activateOfflineTrack(trackId);
  return { ok: true, workspace };
}

export async function deleteTrackFromDb(
  trackId: string
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await deleteOfflineTrack(trackId);
  return { ok: true, workspace };
}

export async function createActInDb(
  trackId: string,
  payload: {
    title: string;
    icon: string;
    colorTheme: ActColorTheme;
    illustrationSvg?: string;
  }
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await createOfflineAct(trackId, payload);
  return { ok: true, workspace };
}

export async function updateActInDb(
  actId: string,
  payload: {
    title: string;
    icon: string;
    colorTheme: ActColorTheme;
    illustrationSvg?: string;
  }
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await updateOfflineAct(actId, payload);
  return { ok: true, workspace };
}

export async function deleteActFromDb(
  actId: string
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await deleteOfflineAct(actId);
  return { ok: true, workspace };
}

export async function reorderActsInDb(
  trackId: string,
  orderedActIds: string[]
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await reorderOfflineActs(trackId, orderedActIds);
  return { ok: true, workspace };
}

export async function createFormulaCardInDb(
  actId: string,
  payload: Omit<FormulaCard, 'id' | 'actId' | 'masteryLevel' | 'reviewCount'>
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await createOfflineFormulaCard(actId, payload);
  return { ok: true, workspace };
}

export async function updateFormulaCardInDb(
  cardId: string,
  payload: Omit<FormulaCard, 'id' | 'masteryLevel' | 'reviewCount'>
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await updateOfflineFormulaCard(cardId, payload);
  return { ok: true, workspace };
}

export async function rateCardMasteryInDb(
  cardId: string,
  masteryLevel: MasteryLevel
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await rateOfflineCardMastery(cardId, masteryLevel);
  return { ok: true, workspace };
}

export async function deleteFormulaCardFromDb(
  cardId: string
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await deleteOfflineFormulaCard(cardId);
  return { ok: true, workspace };
}

export async function saveChunkBankItemInDb(
  payload: Partial<ChunkBankItem> & { slotType: ChunkBankItem['slotType']; phrase: string }
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await saveOfflineChunkBankItem(payload);
  return { ok: true, workspace };
}

export async function deleteChunkBankItemFromDb(
  itemId: string
): Promise<{ ok: boolean; workspace: PresentationWorkspaceData }> {
  const workspace = await deleteOfflineChunkBankItem(itemId);
  return { ok: true, workspace };
}

export async function addPracticeLogInDb(payload: {
  cardId: string | null;
  sourceType: PracticeLogSource;
  customSentence: string;
  contextNote: string;
}): Promise<{ ok: boolean; log: PracticeLog }> {
  const log = await addOfflinePracticeLog(payload);
  return { ok: true, log };
}

export async function deletePracticeLogFromDb(logId: string): Promise<{ ok: boolean }> {
  await deleteOfflinePracticeLog(logId);
  return { ok: true };
}

export async function importPresentationToDb(content: string): Promise<{
  ok: boolean;
  importedTracks: number;
  importedChunks: number;
  workspace: PresentationWorkspaceData;
}> {
  const res = await importOfflinePresentation(content);
  return { ok: true, ...res };
}

/**
 * Compresses card image on-device into a compact Data URL for 100% offline IndexedDB storage.
 */
export async function uploadCardImageToDb(
  dataUrlOrFile: string | File
): Promise<{ ok: boolean; imageUrl: string }> {
  const imageUrl = await compressImageToOfflineDataUrl(dataUrlOrFile);
  return { ok: true, imageUrl };
}

export async function getPresentationJsonExportString(): Promise<string> {
  const ws = await getOfflinePresentationWorkspace();
  return JSON.stringify(
    {
      schema: 'chunkflow-presentation-v1',
      exportedAt: new Date().toISOString(),
      tracks: ws.tracks,
      chunkBank: ws.chunkBank,
    },
    null,
    2
  );
}

export async function downloadPresentationJsonExport(): Promise<ExportTransferResult> {
  const content = await getPresentationJsonExportString();
  const dateTag = new Date().toISOString().slice(0, 10);
  return exportFileOrShare({
    filename: `speaking-tracks-${dateTag}.json`,
    mimeType: 'application/json',
    title: 'Speaking Tracks & Chunk Bank JSON',
    content,
  });
}
