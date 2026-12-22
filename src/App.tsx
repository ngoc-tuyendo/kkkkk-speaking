import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Blocks,
  BookOpenText,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Footprints,
  Home,
  LayoutGrid,
  ListOrdered,
  Loader2,
  Map as MapIcon,
  Network,
  RefreshCw,
  Settings,
  Sparkles,
  Upload,
} from 'lucide-react';
import { MindmapCanvas } from './components/MindmapCanvas';
import { MobileMindmapView } from './components/MobileMindmapView';
import { SplashScreen } from './components/SplashScreen';
import { WelcomeDashboardView } from './components/WelcomeDashboardView';
import { copyTextToClipboard } from './services/fileTransfer';
import { BRAND_NAME } from './utils/brandAssets';

const ChunkBuilderView = lazy(() =>
  import('./components/ChunkBuilderView').then((m) => ({ default: m.ChunkBuilderView }))
);
const ComboDrawer = lazy(() =>
  import('./components/ComboDrawer').then((m) => ({ default: m.ComboDrawer }))
);
const DataManagerView = lazy(() =>
  import('./components/DataManagerView').then((m) => ({ default: m.DataManagerView }))
);
const FourActFlowView = lazy(() =>
  import('./components/FourActFlowView').then((m) => ({ default: m.FourActFlowView }))
);
const ImportModal = lazy(() =>
  import('./components/ImportModal').then((m) => ({ default: m.ImportModal }))
);
const LeafFormModal = lazy(() =>
  import('./components/LeafFormModal').then((m) => ({ default: m.LeafFormModal }))
);
const PracticeDrawer = lazy(() =>
  import('./components/PracticeDrawer').then((m) => ({ default: m.PracticeDrawer }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const SplashOverviewView = lazy(() =>
  import('./components/SplashOverviewView').then((m) => ({ default: m.SplashOverviewView }))
);
const WalkingModeView = lazy(() =>
  import('./components/WalkingModeView').then((m) => ({ default: m.WalkingModeView }))
);

const APP_BACKGROUND_URL = `${import.meta.env.BASE_URL}background.jpg`;

const ViewLoadingFallback: React.FC = () => (
  <div className="flex-1 flex items-center justify-center bg-transparent">
    <Loader2 className="w-5 h-5 animate-spin text-slate-500 dark:text-slate-400" />
  </div>
);
import {
  BranchColor,
  ChunkSegment,
  ComboStory,
  FrameCategory,
  GlobalFrame,
  isLeafPracticed,
  LeafItem,
  MindmapDeck,
} from './types/kkkkk';
import type {
  ActColorTheme,
  AppModule,
  AppTheme,
  ChunkBankItem,
  ChunkSlotType,
  FormulaCard,
  MasteryLevel,
  PracticeLog,
  PracticeLogSource,
  PresentationTrack,
  PresentationWorkspaceData,
  TtsRate,
} from './types/presentation';
import {
  addUserExampleToDb,
  bootstrapOfflineStorage,
  createBranchInDb,
  createComboStoryInDb,
  createDeckInDb,
  createFrameInDb,
  deleteBranchFromDb,
  deleteComboStoryFromDb,
  deleteDeckFromDb,
  deleteFrameFromDb,
  deleteLeafFromDb,
  deleteUserExampleFromDb,
  ExampleInputPayload,
  exportFullBackupFile,
  fetchLibrary,
  importDecksToDb,
  importFullBackupJsonToDb,
  markQuizPassedInDb,
  migrateLocalToDb,
  moveLeafInDb,
  reorderBranchesInDb,
  saveActiveDeckId,
  saveLeafToDb,
  updateBranchInDb,
  updateDeckInDb,
  updateFrameInDb,
  updateUserExampleInDb,
} from './utils/api';
import {
  activateTrackInDb,
  addPracticeLogInDb,
  createActInDb,
  createFormulaCardInDb,
  createTrackInDb,
  deleteActFromDb,
  deleteChunkBankItemFromDb,
  deleteFormulaCardFromDb,
  deletePracticeLogFromDb,
  deleteTrackFromDb,
  fetchPresentationWorkspace,
  importPresentationToDb,
  rateCardMasteryInDb,
  reorderActsInDb,
  saveChunkBankItemInDb,
  saveUiPreferencesToDb,
  updateActInDb,
  updateFormulaCardInDb,
  updateTrackInDb,
} from './utils/presentationApi';
import { setGlobalSpeechRate, setGlobalVoiceUri, stopSpeaking } from './utils/speech';
import {
  buildMindmapBackupJson,
  exportLibraryBackup,
  markLegacyLocalStorageMigrated,
  readPendingLegacyLocalStorage,
} from './utils/storage';

interface SelectedLeafRef {
  branchId: string;
  leafId: string;
}

interface LeafModalState {
  branchId: string;
  editingLeaf: LeafItem | null;
}

interface ToastState {
  message: string;
  tone?: 'success' | 'error';
  undoDeck?: MindmapDeck;
}

const THEME_STORAGE_KEY = 'kkkkk_ui_theme';
const TTS_RATE_STORAGE_KEY = 'kkkkk_tts_rate';
const TTS_VOICE_STORAGE_KEY = 'kkkkk_tts_voice_v1';
const PROFILE_NAME_STORAGE_KEY = 'kkkkk_profile_name_v1';
const PROFILE_AVATAR_STORAGE_KEY = 'kkkkk_profile_avatar_v1';
const SPLASH_SESSION_KEY = 'kkkkk_splash_seen_v1';

function readShouldShowSplash(): boolean {
  try {
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
  } catch {
    return true;
  }
}

function readInitialTheme(): AppTheme {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readInitialTtsRate(): TtsRate {
  try {
    const raw = Number(window.localStorage.getItem(TTS_RATE_STORAGE_KEY));
    if (raw === 0.75 || raw === 1 || raw === 1.2) return raw;
  } catch {
    // ignore storage failures
  }
  return 1;
}

function readInitialTtsVoiceUri(): string {
  try {
    return window.localStorage.getItem(TTS_VOICE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function readInitialProfileName(): string {
  try {
    return window.localStorage.getItem(PROFILE_NAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function readInitialProfileAvatar(): string {
  try {
    return window.localStorage.getItem(PROFILE_AVATAR_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

const NAV_ITEMS: {
  id: AppModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'mindmap', label: 'Mindmap', icon: Network },
  { id: 'flow', label: 'Track', icon: ListOrdered },
  { id: 'builder', label: 'Builder', icon: Blocks },
  { id: 'walking', label: 'Walk', icon: Footprints },
  { id: 'data', label: 'Data', icon: Database },
];

export default function App() {
  // Verb Mindmap state (IndexedDB)
  const [decks, setDecks] = useState<MindmapDeck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string>('');
  const [globalFrames, setGlobalFrames] = useState<GlobalFrame[]>([]);
  const [comboStories, setComboStories] = useState<ComboStory[]>([]);

  // Track Presentation Studio state (IndexedDB)
  const [tracks, setTracks] = useState<PresentationTrack[]>([]);
  const [activeTrackId, setActiveTrackId] = useState<string>('');
  const [chunkBank, setChunkBank] = useState<ChunkBankItem[]>([]);
  const [practiceLogs, setPracticeLogs] = useState<PracticeLog[]>([]);

  // Global Theme, Shared TTS Speed & Voice, User Profile, Settings Modal & Launch Splash Screen
  const [theme, setTheme] = useState<AppTheme>(() => readInitialTheme());
  const [ttsRate, setTtsRate] = useState<TtsRate>(() => readInitialTtsRate());
  const [ttsVoiceUri, setTtsVoiceUri] = useState<string>(() => readInitialTtsVoiceUri());
  const [profileName, setProfileName] = useState<string>(() => readInitialProfileName());
  const [profileAvatar, setProfileAvatar] = useState<string>(() => readInitialProfileAvatar());
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showSplash, setShowSplash] = useState<boolean>(() => readShouldShowSplash());
  const [splashKey, setSplashKey] = useState(0);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // ignore storage failures
    }
  }, []);

  const handleReplaySplash = useCallback(() => {
    setSplashKey((prev) => prev + 1);
    setShowSplash(true);
  }, []);

  // App Loading & Error state
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isExportingBackup, setIsExportingBackup] = useState(false);

  // Unified Navigation & Mobile View Modes
  const [activeModule, setActiveModule] = useState<AppModule>('home');
  const [dataFocusRequest, setDataFocusRequest] = useState<{
    tab: 'presentation' | 'mindmaps';
    section?: string;
    seq: number;
  } | null>(null);
  const [showSplashOverview, setShowSplashOverview] = useState(false);
  const [mobileMindmapView, setMobileMindmapView] = useState<'canvas' | 'cards'>('canvas');

  // Mindmap Interaction state
  const [selectedLeafRef, setSelectedLeafRef] = useState<SelectedLeafRef | null>(null);
  const [comboDrawerTab, setComboDrawerTab] = useState<'compose' | 'browse' | null>(null);
  const [comboPickMode, setComboPickMode] = useState(false);
  const [pickedLeafIds, setPickedLeafIds] = useState<string[]>([]);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);

  const [isVisualRecall, setIsVisualRecall] = useState(false);
  const [activeAxisId, setActiveAxisId] = useState<number | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [leafModalState, setLeafModalState] = useState<LeafModalState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Apply Dark/Light class to <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage error
    }
  }, [theme]);

  // Apply global TTS speed
  useEffect(() => {
    setGlobalSpeechRate(ttsRate);
    try {
      window.localStorage.setItem(TTS_RATE_STORAGE_KEY, String(ttsRate));
    } catch {
      // ignore storage error
    }
  }, [ttsRate]);

  // Apply global TTS voice
  useEffect(() => {
    setGlobalVoiceUri(ttsVoiceUri);
    try {
      if (ttsVoiceUri) {
        window.localStorage.setItem(TTS_VOICE_STORAGE_KEY, ttsVoiceUri);
      } else {
        window.localStorage.removeItem(TTS_VOICE_STORAGE_KEY);
      }
    } catch {
      // ignore storage error
    }
  }, [ttsVoiceUri]);

  // Mirror user profile to localStorage for instant first-paint on Home
  useEffect(() => {
    try {
      if (profileName) {
        window.localStorage.setItem(PROFILE_NAME_STORAGE_KEY, profileName);
      } else {
        window.localStorage.removeItem(PROFILE_NAME_STORAGE_KEY);
      }
    } catch {
      // ignore storage error
    }
  }, [profileName]);

  useEffect(() => {
    try {
      if (profileAvatar) {
        window.localStorage.setItem(PROFILE_AVATAR_STORAGE_KEY, profileAvatar);
      } else {
        window.localStorage.removeItem(PROFILE_AVATAR_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors; IndexedDB holds the source of truth
    }
  }, [profileAvatar]);

  const applyPresentationWorkspace = useCallback((workspace: PresentationWorkspaceData) => {
    setTracks(workspace.tracks);
    const active = workspace.tracks.find((t) => t.isActive) ?? workspace.tracks[0];
    setActiveTrackId(active?.id ?? '');
    setChunkBank(workspace.chunkBank);
    setPracticeLogs(workspace.practiceLogs);
  }, []);

  const loadFromOfflineDb = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const boot = await bootstrapOfflineStorage();
      const [initialLib, workspace] = await Promise.all([
        fetchLibrary(),
        fetchPresentationWorkspace(),
      ]);

      let lib = initialLib;

      const legacy = readPendingLegacyLocalStorage();
      if (legacy) {
        try {
          const migrated = await migrateLocalToDb(legacy.decks, legacy.activeDeckId);
          lib = migrated.library;
          markLegacyLocalStorageMigrated();
        } catch {
          // Keep app usable even if legacy localStorage migration fails
        }
      }

      setDecks(lib.decks);
      setActiveDeckId(lib.activeDeckId);
      setGlobalFrames(lib.globalFrames ?? []);
      setComboStories(lib.comboStories ?? []);

      applyPresentationWorkspace(workspace);
      if (workspace.settings) {
        setTheme(workspace.settings.theme);
        setTtsRate(workspace.settings.ttsRate);
        setTtsVoiceUri(workspace.settings.ttsVoiceUri ?? '');
        setProfileName(workspace.settings.profileName ?? '');
        setProfileAvatar(workspace.settings.profileAvatar ?? '');
      }

      if (boot.migratedFromSqlite) {
        setToast({
          message: `Synced Offline DB (${lib.decks.length} decks, ${workspace.tracks.length} tracks).`,
        });
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to initialize offline DB.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [applyPresentationWorkspace]);

  useEffect(() => {
    void loadFromOfflineDb();
  }, [loadFromOfflineDb]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0] ?? null,
    [decks, activeDeckId]
  );

  const deckTabListRef = useRef<HTMLDivElement>(null);
  const deckTabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (activeModule !== 'mindmap' || !activeDeck) return;
    const container = deckTabListRef.current;
    const activeBtn = deckTabButtonRefs.current[activeDeck.id];
    if (container && activeBtn) {
      const targetLeft =
        activeBtn.offsetWidth >= container.clientWidth
          ? activeBtn.offsetLeft - 4
          : activeBtn.offsetLeft - (container.clientWidth - activeBtn.offsetWidth) / 2;
      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      container.scrollTo({
        left: Math.max(0, Math.min(targetLeft, maxScroll)),
        behavior: 'smooth',
      });
    }
  }, [activeDeck?.id, activeModule, decks.length]);

  const flatLeaves = useMemo(() => {
    if (!activeDeck) return [];
    const list: { branchId: string; leafId: string }[] = [];
    activeDeck.branches.forEach((br) => {
      br.leaves.forEach((leaf) => {
        list.push({ branchId: br.id, leafId: leaf.id });
      });
    });
    return list;
  }, [activeDeck]);

  const progress = useMemo(() => {
    if (!activeDeck) return { total: 0, practiced: 0, percent: 0 };
    let total = 0;
    let practiced = 0;
    activeDeck.branches.forEach((br) => {
      br.leaves.forEach((leaf) => {
        total += 1;
        if (isLeafPracticed(leaf)) practiced += 1;
      });
    });
    const percent = total > 0 ? Math.round((practiced / total) * 100) : 0;
    return { total, practiced, percent };
  }, [activeDeck]);

  const deckComboCount = useMemo(() => {
    if (!activeDeck) return 0;
    return comboStories.filter((s) => s.wordId === null || s.wordId === activeDeck.id).length;
  }, [comboStories, activeDeck]);

  const highlightedLeafIds = useMemo(() => {
    if (!activeStoryId) return [];
    const found = comboStories.find((s) => s.id === activeStoryId);
    return found ? found.leafIds : [];
  }, [comboStories, activeStoryId]);

  const selectedLeafContext = useMemo(() => {
    if (!activeDeck || !selectedLeafRef) return null;
    const branch = activeDeck.branches.find((b) => b.id === selectedLeafRef.branchId);
    if (!branch) return null;
    const leaf = branch.leaves.find((l) => l.id === selectedLeafRef.leafId);
    if (!leaf) return null;
    return { branch, leaf };
  }, [activeDeck, selectedLeafRef]);

  const updateDeckLocal = useCallback(
    (targetDeckId: string, updater: (deck: MindmapDeck) => MindmapDeck) => {
      setDecks((prev) => prev.map((d) => (d.id === targetDeckId ? updater(d) : d)));
    },
    []
  );

  const showError = useCallback((err: unknown, fallback: string) => {
    setToast({
      message: err instanceof Error ? err.message : fallback,
      tone: 'error',
    });
  }, []);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
  }, []);

  // Global Theme & TTS Rate toggles
  const handleToggleTheme = () => {
    const next: AppTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    void saveUiPreferencesToDb({ theme: next }).catch(() => {});
  };

  const handleChangeTtsRate = (nextRate: TtsRate) => {
    setTtsRate(nextRate);
    void saveUiPreferencesToDb({ ttsRate: nextRate }).catch(() => {});
  };

  const handleChangeTtsVoiceUri = (nextVoiceUri: string) => {
    setTtsVoiceUri(nextVoiceUri);
    void saveUiPreferencesToDb({ ttsVoiceUri: nextVoiceUri }).catch(() => {});
  };

  const handleChangeProfileName = (nextName: string) => {
    const clean = nextName.trim().slice(0, 60);
    setProfileName(clean);
    void saveUiPreferencesToDb({ profileName: clean }).catch(() => {});
  };

  const handleChangeProfileAvatar = (nextAvatar: string) => {
    setProfileAvatar(nextAvatar);
    void saveUiPreferencesToDb({ profileAvatar: nextAvatar }).catch(() => {});
  };

  const handleSwitchModule = (mod: AppModule) => {
    stopSpeaking();
    setShowSplashOverview(false);
    setComboPickMode(false);
    setDataFocusRequest(null);
    setActiveModule(mod);
  };

  // ================= Verb Mindmap Handlers =================

  const handleSelectDeck = async (deckId: string) => {
    setShowSplashOverview(false);
    setActiveModule('mindmap');
    setActiveDeckId(deckId);
    setSelectedLeafRef(null);
    setActiveAxisId(null);
    setActiveStoryId(null);
    try {
      await saveActiveDeckId(deckId);
    } catch (err) {
      showError(err, 'Failed to save active deck.');
    }
  };

  const handleDeleteDeck = async (deckId: string) => {
    const removed = decks.find((d) => d.id === deckId);
    try {
      const res = await deleteDeckFromDb(deckId);
      setDecks(res.library.decks);
      setActiveDeckId(res.library.activeDeckId);
      setGlobalFrames(res.library.globalFrames);
      setComboStories(res.library.comboStories);
      if (activeDeckId === deckId) {
        setSelectedLeafRef(null);
        setActiveAxisId(null);
        setActiveStoryId(null);
      }
      if (removed) {
        setToast({ message: `Deleted "${removed.word}".`, undoDeck: removed });
      }
    } catch (err) {
      showError(err, 'Failed to delete deck.');
    }
  };

  const handleUndoDeleteDeck = async (deck: MindmapDeck) => {
    try {
      const res = await importDecksToDb({ decks: [deck] });
      setDecks(res.library.decks);
      setActiveDeckId(res.library.activeDeckId);
      setGlobalFrames(res.library.globalFrames);
      setComboStories(res.library.comboStories);
      setToast({ message: `Restored "${deck.word}".` });
    } catch (err) {
      showError(err, 'Failed to restore deck.');
    }
  };

  const handleImportDecks = async (payload: {
    decks: MindmapDeck[];
    globalFrames?: GlobalFrame[];
    comboStories?: ComboStory[];
  }) => {
    try {
      const res = await importDecksToDb(payload);
      setDecks(res.library.decks);
      setActiveDeckId(res.library.activeDeckId);
      setGlobalFrames(res.library.globalFrames);
      setComboStories(res.library.comboStories);
      setShowSplashOverview(false);
      if (payload.decks.length > 0) {
        setActiveModule('mindmap');
        setSelectedLeafRef(null);
        setActiveAxisId(null);
        setActiveStoryId(null);
      }
      const frameCount = payload.globalFrames?.length ?? 0;
      const firstImported = payload.decks[0];
      let label: string;
      if (payload.decks.length === 0 && frameCount > 0) {
        label = `Imported ${frameCount} frame${frameCount === 1 ? '' : 's'}.`;
      } else if (payload.decks.length === 1) {
        label =
          frameCount > 0
            ? `Imported "${firstImported.word}" + ${frameCount} frames.`
            : `Imported "${firstImported.word}".`;
      } else {
        label =
          frameCount > 0
            ? `Imported ${payload.decks.length} decks + ${frameCount} frames.`
            : `Imported ${payload.decks.length} decks.`;
      }
      setToast({ message: label });
    } catch (err) {
      showError(err, 'Import failed.');
    }
  };

  const handleExportMindmapJson = async () => {
    try {
      const res = await exportLibraryBackup(decks, activeDeck?.id ?? '', globalFrames, comboStories);
      if (res === 'shared') {
        setToast({ message: 'Shared Mindmaps JSON.' });
      } else if (res === 'downloaded') {
        setToast({
          message: `Exported JSON (${decks.length} decks, ${globalFrames.length} frames).`,
        });
      }
    } catch (err) {
      showError(err, 'Export failed.');
    }
  };

  const handleCopyMindmapJson = async () => {
    const json = buildMindmapBackupJson(decks, activeDeck?.id ?? '', globalFrames, comboStories);
    const ok = await copyTextToClipboard(json);
    if (ok) {
      setToast({ message: 'Copied Mindmaps JSON.' });
    } else {
      setToast({ message: 'Copy failed on this device.', tone: 'error' });
    }
  };

  const handleExportFullBackup = async () => {
    if (isExportingBackup) return;
    setIsExportingBackup(true);
    try {
      const { result } = await exportFullBackupFile();
      if (result === 'shared') {
        setToast({ message: 'Shared Full Backup JSON.' });
      } else if (result === 'downloaded') {
        setToast({ message: 'Exported Full Backup JSON.' });
      }
    } catch (err) {
      showError(err, 'Backup export failed.');
    } finally {
      setIsExportingBackup(false);
    }
  };

  const handleImportFullBackup = async (rawJson: string): Promise<boolean> => {
    try {
      const res = await importFullBackupJsonToDb(rawJson);
      setDecks(res.library.decks);
      setActiveDeckId(res.library.activeDeckId);
      setGlobalFrames(res.library.globalFrames);
      setComboStories(res.library.comboStories);
      applyPresentationWorkspace(res.workspace);
      if (res.workspace.settings) {
        setTheme(res.workspace.settings.theme);
        setTtsRate(res.workspace.settings.ttsRate);
        setTtsVoiceUri(res.workspace.settings.ttsVoiceUri ?? '');
        setProfileName(res.workspace.settings.profileName ?? '');
        setProfileAvatar(res.workspace.settings.profileAvatar ?? '');
      }
      setToast({
        message: `Restored (${res.decksCount} decks, ${res.tracksCount} tracks, ${res.logsCount} logs).`,
      });
      return true;
    } catch (err) {
      showError(err, 'Restore failed.');
      return false;
    }
  };

  const handleNavigateLeaf = (direction: 'prev' | 'next') => {
    if (!selectedLeafRef || flatLeaves.length === 0) return;
    const idx = flatLeaves.findIndex(
      (item) =>
        item.branchId === selectedLeafRef.branchId && item.leafId === selectedLeafRef.leafId
    );
    if (idx < 0) return;
    const nextIdx =
      direction === 'next'
        ? (idx + 1) % flatLeaves.length
        : (idx - 1 + flatLeaves.length) % flatLeaves.length;
    setSelectedLeafRef(flatLeaves[nextIdx]);
  };

  const handleAddUserExample = async (
    branchId: string,
    leafId: string,
    payload: ExampleInputPayload
  ) => {
    if (!activeDeck) return;
    try {
      const { example } = await addUserExampleToDb(activeDeck.id, leafId, payload);
      updateDeckLocal(activeDeck.id, (deck) => ({
        ...deck,
        branches: deck.branches.map((br) =>
          br.id !== branchId
            ? br
            : {
                ...br,
                leaves: br.leaves.map((l) =>
                  l.id !== leafId
                    ? l
                    : { ...l, userExamples: [example, ...l.userExamples] }
                ),
              }
        ),
      }));
    } catch (err) {
      showError(err, 'Failed to save note.');
    }
  };

  const handleUpdateUserExample = async (
    branchId: string,
    leafId: string,
    exampleId: string,
    payload: ExampleInputPayload
  ) => {
    if (!activeDeck) return;
    try {
      await updateUserExampleInDb(activeDeck.id, leafId, exampleId, payload);
      updateDeckLocal(activeDeck.id, (deck) => ({
        ...deck,
        branches: deck.branches.map((br) =>
          br.id !== branchId
            ? br
            : {
                ...br,
                leaves: br.leaves.map((l) =>
                  l.id !== leafId
                    ? l
                    : {
                        ...l,
                        userExamples: l.userExamples.map((ue) =>
                          ue.id === exampleId
                            ? {
                                ...ue,
                                text: payload.text,
                                formulaType: payload.formulaType ?? ue.formulaType,
                                segments: payload.segments ?? null,
                              }
                            : ue
                        ),
                      }
                ),
              }
        ),
      }));
    } catch (err) {
      showError(err, 'Failed to update note.');
    }
  };

  const handleDeleteUserExample = async (
    branchId: string,
    leafId: string,
    exampleId: string
  ) => {
    if (!activeDeck) return;
    try {
      await deleteUserExampleFromDb(activeDeck.id, leafId, exampleId);
      updateDeckLocal(activeDeck.id, (deck) => ({
        ...deck,
        branches: deck.branches.map((br) =>
          br.id !== branchId
            ? br
            : {
                ...br,
                leaves: br.leaves.map((l) =>
                  l.id !== leafId
                    ? l
                    : {
                        ...l,
                        userExamples: l.userExamples.filter((ue) => ue.id !== exampleId),
                      }
                ),
              }
        ),
      }));
    } catch (err) {
      showError(err, 'Failed to delete note.');
    }
  };

  const handleMarkQuizPassedByDeck = async (deckId: string, leafId: string) => {
    updateDeckLocal(deckId, (deck) => ({
      ...deck,
      branches: deck.branches.map((br) => ({
        ...br,
        leaves: br.leaves.map((l) => (l.id !== leafId ? l : { ...l, quizPassed: true })),
      })),
    }));
    try {
      await markQuizPassedInDb(deckId, leafId);
    } catch (err) {
      showError(err, 'Failed to save progress.');
    }
  };

  const handleSaveLeaf = async (
    targetBranchId: string,
    leafPayload: LeafItem,
    originalBranchId?: string
  ) => {
    if (!activeDeck) return;
    try {
      const res = await saveLeafToDb(activeDeck.id, targetBranchId, leafPayload);
      setDecks(res.library.decks);
      setSelectedLeafRef({ branchId: targetBranchId, leafId: res.leaf.id });
      setComboDrawerTab(null);
      setToast({
        message: originalBranchId
          ? `Updated "${res.leaf.phrase}".`
          : `Added "${res.leaf.phrase}".`,
      });
    } catch (err) {
      showError(err, 'Failed to save phrase.');
    }
  };

  const handleDeleteLeaf = async (_branchId: string, leafId: string) => {
    if (!activeDeck) return;
    try {
      const res = await deleteLeafFromDb(activeDeck.id, leafId);
      setDecks(res.library.decks);
      if (selectedLeafRef?.leafId === leafId) {
        setSelectedLeafRef(null);
      }
      setToast({ message: 'Deleted phrase.' });
    } catch (err) {
      showError(err, 'Failed to delete phrase.');
    }
  };

  const handleMoveLeaf = async (
    leafId: string,
    targetBranchId: string,
    targetIndex?: number
  ) => {
    if (!activeDeck) return;
    const deckId = activeDeck.id;
    const sourceBranch = activeDeck.branches.find((b) => b.leaves.some((l) => l.id === leafId));
    const targetBranch = activeDeck.branches.find((b) => b.id === targetBranchId);
    const movingLeaf = sourceBranch?.leaves.find((l) => l.id === leafId);
    if (!sourceBranch || !targetBranch || !movingLeaf) return;

    // Optimistic local update for zero-flicker drag drop
    updateDeckLocal(deckId, (deck) => {
      const withoutLeaf = deck.branches.map((br) => ({
        ...br,
        leaves: br.leaves.filter((l) => l.id !== leafId),
      }));
      return {
        ...deck,
        branches: withoutLeaf.map((br) => {
          if (br.id !== targetBranchId) return br;
          const nextLeaves = [...br.leaves];
          const insertAt =
            typeof targetIndex === 'number' && Number.isFinite(targetIndex)
              ? Math.max(0, Math.min(nextLeaves.length, Math.floor(targetIndex)))
              : nextLeaves.length;
          nextLeaves.splice(insertAt, 0, movingLeaf);
          return { ...br, leaves: nextLeaves };
        }),
      };
    });

    if (selectedLeafRef?.leafId === leafId && selectedLeafRef.branchId !== targetBranchId) {
      setSelectedLeafRef({ branchId: targetBranchId, leafId });
    }

    try {
      const res = await moveLeafInDb(deckId, leafId, targetBranchId, targetIndex);
      setDecks(res.library.decks);
      if (sourceBranch.id !== targetBranchId) {
        setToast({ message: `Moved "${movingLeaf.phrase}" to ${targetBranch.title}.` });
      }
    } catch (err) {
      showError(err, 'Failed to move phrase.');
    }
  };

  const handleCreateDeck = async (payload: { word: string; subtitle: string }) => {
    try {
      const res = await createDeckInDb(payload);
      setDecks(res.library.decks);
      setActiveDeckId(res.library.activeDeckId);
      setToast({ message: `Created "${res.deck.word}".` });
    } catch (err) {
      showError(err, 'Failed to create deck.');
    }
  };

  const handleUpdateDeck = async (deckId: string, payload: { word: string; subtitle: string }) => {
    try {
      const res = await updateDeckInDb(deckId, payload);
      setDecks(res.library.decks);
      setToast({ message: `Updated "${payload.word}".` });
    } catch (err) {
      showError(err, 'Failed to update deck.');
    }
  };

  const handleCreateBranch = async (
    deckId: string,
    payload: { title: string; color: BranchColor }
  ) => {
    try {
      const res = await createBranchInDb(deckId, payload);
      setDecks(res.library.decks);
      setToast({ message: `Added "${payload.title}".` });
    } catch (err) {
      showError(err, 'Failed to add branch.');
    }
  };

  const handleUpdateBranch = async (
    deckId: string,
    branchId: string,
    payload: { title: string; color: BranchColor }
  ) => {
    try {
      const res = await updateBranchInDb(deckId, branchId, payload);
      setDecks(res.library.decks);
      setToast({ message: `Updated "${payload.title}".` });
    } catch (err) {
      showError(err, 'Failed to update branch.');
    }
  };

  const handleDeleteBranch = async (deckId: string, branchId: string) => {
    try {
      const res = await deleteBranchFromDb(deckId, branchId);
      setDecks(res.library.decks);
      if (selectedLeafRef?.branchId === branchId) setSelectedLeafRef(null);
      setToast({ message: 'Deleted branch.' });
    } catch (err) {
      showError(err, 'Failed to delete branch.');
    }
  };

  const handleReorderBranches = async (deckId: string, orderedBranchIds: string[]) => {
    setDecks((prev) =>
      prev.map((deck) => {
        if (deck.id !== deckId) return deck;
        const byId = new Map(deck.branches.map((b) => [b.id, b]));
        const reordered = orderedBranchIds
          .map((id) => byId.get(id))
          .filter((b): b is NonNullable<typeof b> => Boolean(b));
        return { ...deck, branches: reordered };
      })
    );
    try {
      const res = await reorderBranchesInDb(deckId, orderedBranchIds);
      setDecks(res.library.decks);
    } catch (err) {
      showError(err, 'Failed to reorder branches.');
    }
  };

  const handleSaveLeafByDeck = async (
    deckId: string,
    branchId: string,
    leafPayload: LeafItem,
    isEdit: boolean
  ) => {
    try {
      const res = await saveLeafToDb(deckId, branchId, leafPayload);
      setDecks(res.library.decks);
      setToast({
        message: isEdit ? `Updated "${res.leaf.phrase}".` : `Added "${res.leaf.phrase}".`,
      });
    } catch (err) {
      showError(err, 'Failed to save phrase.');
    }
  };

  const handleDeleteLeafByDeck = async (deckId: string, leafId: string) => {
    try {
      const res = await deleteLeafFromDb(deckId, leafId);
      setDecks(res.library.decks);
      if (selectedLeafRef?.leafId === leafId) setSelectedLeafRef(null);
      setToast({ message: 'Deleted phrase.' });
    } catch (err) {
      showError(err, 'Failed to delete phrase.');
    }
  };

  // Global Frames CRUD handlers
  const handleCreateFrame = async (payload: {
    category: FrameCategory;
    text: string;
    meaning: string;
    contextTag: string;
  }) => {
    try {
      const { frame } = await createFrameInDb(payload);
      setGlobalFrames((prev) => [...prev, frame]);
      setToast({ message: `Added frame "${frame.text}".` });
    } catch (err) {
      showError(err, 'Failed to add frame.');
    }
  };

  const handleUpdateFrame = async (
    frameId: string,
    payload: {
      category: FrameCategory;
      text: string;
      meaning: string;
      contextTag: string;
    }
  ) => {
    try {
      const { frames } = await updateFrameInDb(frameId, payload);
      setGlobalFrames(frames);
      setToast({ message: 'Updated frame.' });
    } catch (err) {
      showError(err, 'Failed to update frame.');
    }
  };

  const handleDeleteFrame = async (frameId: string) => {
    try {
      await deleteFrameFromDb(frameId);
      setGlobalFrames((prev) => prev.filter((f) => f.id !== frameId));
      setToast({ message: 'Deleted frame.' });
    } catch (err) {
      showError(err, 'Failed to delete frame.');
    }
  };

  // Combo Story handlers
  const handleTogglePickLeaf = (leafId: string) => {
    setPickedLeafIds((prev) => {
      if (prev.includes(leafId)) {
        return prev.filter((id) => id !== leafId);
      }
      if (prev.length >= 4) {
        setToast({ message: 'Max 4 phrases per combo.' });
        return prev;
      }
      return [...prev, leafId];
    });
  };

  const handleSaveComboStory = async (payload: {
    wordId: string | null;
    title: string;
    source: 'template' | 'user';
    leafIds: string[];
    content: string;
    segments: ChunkSegment[] | null;
  }): Promise<ComboStory | null> => {
    try {
      const { story } = await createComboStoryInDb(payload);
      setComboStories((prev) => [story, ...prev]);
      setToast({ message: `Saved "${story.title}".` });
      return story;
    } catch (err) {
      showError(err, 'Failed to save combo.');
      return null;
    }
  };

  const handleDeleteComboStory = async (storyId: string) => {
    try {
      await deleteComboStoryFromDb(storyId);
      setComboStories((prev) => prev.filter((s) => s.id !== storyId));
      if (activeStoryId === storyId) {
        setActiveStoryId(null);
      }
      setToast({ message: 'Deleted combo.' });
    } catch (err) {
      showError(err, 'Failed to delete combo.');
    }
  };

  const openComboDrawer = (tab: 'compose' | 'browse') => {
    setShowSplashOverview(false);
    setActiveModule('mindmap');
    setSelectedLeafRef(null);
    setComboDrawerTab(tab);
    setComboPickMode(false);
    if (tab === 'compose') {
      setActiveStoryId(null);
    }
  };

  // ================= ChunkFlow Presentation Studio Handlers =================

  const handleSelectTrack = async (trackId: string) => {
    setActiveTrackId(trackId);
    try {
      const res = await activateTrackInDb(trackId);
      applyPresentationWorkspace(res.workspace);
    } catch (err) {
      showError(err, 'Failed to switch track.');
    }
  };

  const handleRateMastery = async (cardId: string, level: MasteryLevel) => {
    setTracks((prev) =>
      prev.map((track) => ({
        ...track,
        acts: track.acts.map((act) => ({
          ...act,
          cards: act.cards.map((card) =>
            card.id === cardId
              ? { ...card, masteryLevel: level, reviewCount: card.reviewCount + 1 }
              : card
          ),
        })),
      }))
    );
    try {
      const res = await rateCardMasteryInDb(cardId, level);
      applyPresentationWorkspace(res.workspace);
    } catch (err) {
      showError(err, 'Failed to save mastery.');
    }
  };

  const handleAddPracticeLog = async (payload: {
    cardId: string | null;
    sourceType: PracticeLogSource;
    customSentence: string;
    contextNote: string;
  }): Promise<boolean> => {
    try {
      const { log } = await addPracticeLogInDb(payload);
      setPracticeLogs((prev) => [log, ...prev]);
      setToast({ message: 'Saved log.' });
      return true;
    } catch (err) {
      showError(err, 'Failed to save log.');
      return false;
    }
  };

  const handleDeletePracticeLog = async (logId: string) => {
    try {
      await deletePracticeLogFromDb(logId);
      setPracticeLogs((prev) => prev.filter((l) => l.id !== logId));
      setToast({ message: 'Deleted log.' });
    } catch (err) {
      showError(err, 'Failed to delete log.');
    }
  };

  const handleCreateTrack = async (payload: { name: string; description: string }) => {
    try {
      const res = await createTrackInDb(payload);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: `Created "${payload.name}".` });
    } catch (err) {
      showError(err, 'Failed to create track.');
    }
  };

  const handleUpdateTrack = async (
    trackId: string,
    payload: { name: string; description: string }
  ) => {
    try {
      const res = await updateTrackInDb(trackId, payload);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: `Updated "${payload.name}".` });
    } catch (err) {
      showError(err, 'Failed to update track.');
    }
  };

  const handleDeleteTrack = async (trackId: string) => {
    try {
      const res = await deleteTrackFromDb(trackId);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: 'Deleted track.' });
    } catch (err) {
      showError(err, 'Failed to delete track.');
    }
  };

  const handleCreateAct = async (
    trackId: string,
    payload: { title: string; icon: string; colorTheme: ActColorTheme; illustrationSvg?: string }
  ) => {
    try {
      const res = await createActInDb(trackId, payload);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: `Added "${payload.title}".` });
    } catch (err) {
      showError(err, 'Failed to add action.');
    }
  };

  const handleUpdateAct = async (
    actId: string,
    payload: { title: string; icon: string; colorTheme: ActColorTheme; illustrationSvg?: string }
  ) => {
    try {
      const res = await updateActInDb(actId, payload);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: `Updated "${payload.title}".` });
    } catch (err) {
      showError(err, 'Failed to update action.');
    }
  };

  const handleDeleteAct = async (actId: string) => {
    try {
      const res = await deleteActFromDb(actId);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: 'Deleted action.' });
    } catch (err) {
      showError(err, 'Failed to delete action.');
    }
  };

  const handleReorderActs = async (trackId: string, orderedActIds: string[]) => {
    setTracks((prev) =>
      prev.map((track) => {
        if (track.id !== trackId) return track;
        const byId = new Map(track.acts.map((a) => [a.id, a]));
        const reordered = orderedActIds
          .map((id) => byId.get(id))
          .filter((a): a is NonNullable<typeof a> => Boolean(a))
          .map((a, idx) => ({ ...a, actNumber: idx + 1 }));
        return { ...track, acts: reordered };
      })
    );
    try {
      const res = await reorderActsInDb(trackId, orderedActIds);
      applyPresentationWorkspace(res.workspace);
    } catch (err) {
      showError(err, 'Failed to reorder actions.');
    }
  };

  const handleCreateFormulaCard = async (
    actId: string,
    payload: Omit<FormulaCard, 'id' | 'actId' | 'masteryLevel' | 'reviewCount'>
  ) => {
    try {
      const res = await createFormulaCardInDb(actId, payload);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: 'Added card.' });
    } catch (err) {
      showError(err, 'Failed to add card.');
    }
  };

  const handleUpdateFormulaCard = async (
    cardId: string,
    payload: Omit<FormulaCard, 'id' | 'masteryLevel' | 'reviewCount'>
  ) => {
    try {
      const res = await updateFormulaCardInDb(cardId, payload);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: 'Updated card.' });
    } catch (err) {
      showError(err, 'Failed to update card.');
    }
  };

  const handleDeleteFormulaCard = async (cardId: string) => {
    try {
      const res = await deleteFormulaCardFromDb(cardId);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: 'Deleted card.' });
    } catch (err) {
      showError(err, 'Failed to delete card.');
    }
  };

  const handleSaveChunkBankItem = async (
    payload: Partial<ChunkBankItem> & { slotType: ChunkSlotType; phrase: string }
  ) => {
    try {
      const res = await saveChunkBankItemInDb(payload);
      applyPresentationWorkspace(res.workspace);
      setToast({
        message: payload.id ? 'Updated chunk.' : 'Added chunk.',
      });
    } catch (err) {
      showError(err, 'Failed to save chunk.');
    }
  };

  const handleDeleteChunkBankItem = async (itemId: string) => {
    try {
      const res = await deleteChunkBankItemFromDb(itemId);
      applyPresentationWorkspace(res.workspace);
      setToast({ message: 'Deleted chunk.' });
    } catch (err) {
      showError(err, 'Failed to delete chunk.');
    }
  };

  const handleImportPresentation = async (content: string): Promise<boolean> => {
    try {
      const res = await importPresentationToDb(content);
      applyPresentationWorkspace(res.workspace);
      setToast({
        message: `Imported ${res.importedTracks} track(s)${
          res.importedChunks > 0 ? ` · ${res.importedChunks} chunks` : ''
        }.`,
      });
      return true;
    } catch (err) {
      showError(err, 'Import failed.');
      return false;
    }
  };

  const handleLaunchWalkingMode = (trackId: string) => {
    setActiveTrackId(trackId);
    setShowSplashOverview(false);
    setActiveModule('walking');
  };

  return (
    <>
      {/* Fixed Full-Viewport App Background Wallpaper */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
      >
        <img
          src={APP_BACKGROUND_URL}
          alt=""
          className="w-full h-full object-cover object-[center_58%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-slate-50/35 to-slate-100/45 dark:from-slate-950/65 dark:via-slate-950/55 dark:to-slate-950/70 transition-colors" />
      </div>

      {showSplash && (
        <SplashScreen
          key={splashKey}
          theme={theme}
          durationMs={900}
          fadeOutMs={300}
          onComplete={handleSplashComplete}
        />
      )}

      {isLoading ? (
        <div className="relative z-10 h-[100dvh] w-screen flex flex-col items-center justify-center gap-3 bg-transparent text-slate-800 dark:text-slate-100 pt-safe pb-safe">
          <Loader2 className="w-6 h-6 animate-spin text-slate-900 dark:text-slate-100" />
          <p className="text-sm font-medium">Loading {BRAND_NAME}...</p>
        </div>
      ) : loadError ? (
        <div className="relative z-10 h-[100dvh] w-screen flex items-center justify-center p-6 bg-transparent pt-safe pb-safe">
          <div className="max-w-md w-full p-6 rounded-2xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4 text-center">
            <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Offline DB Error
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {loadError}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadFromOfflineDb()}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 h-[100dvh] w-screen flex flex-col overflow-hidden bg-transparent text-slate-900 dark:text-slate-100 pt-safe transition-colors">
          {/* Active Workspace Content */}
          <div
            key={showSplashOverview ? 'splash-overview' : activeModule}
            className="flex-1 flex flex-col min-h-0 overflow-hidden app-view-enter"
          >
      {showSplashOverview ? (
        <Suspense fallback={<ViewLoadingFallback />}>
          <SplashOverviewView
            onBack={() => setShowSplashOverview(false)}
            onReplaySplash={handleReplaySplash}
            onNotify={notify}
          />
        </Suspense>
      ) : activeModule === 'home' ? (
        <WelcomeDashboardView
          decks={decks}
          tracks={tracks}
          practiceLogs={practiceLogs}
          comboStories={comboStories}
          profileName={profileName}
          profileAvatar={profileAvatar}
          onNavigateModule={handleSwitchModule}
          onOpenDeck={(deckId) => void handleSelectDeck(deckId)}
          onOpenTrack={(trackId) => {
            void handleSelectTrack(trackId);
            handleSwitchModule('flow');
          }}
          onOpenImport={() => setShowImportModal(true)}
          onOpenSettings={() => setShowSettingsModal(true)}
        />
      ) : activeModule === 'flow' ? (
        <Suspense fallback={<ViewLoadingFallback />}>
          <FourActFlowView
            tracks={tracks}
            activeTrackId={activeTrackId}
            practiceLogs={practiceLogs}
            onSelectTrack={(trackId) => void handleSelectTrack(trackId)}
            onRateMastery={(cardId, level) => void handleRateMastery(cardId, level)}
            onAddPracticeLog={(payload) => handleAddPracticeLog(payload)}
            onDeletePracticeLog={(logId) => void handleDeletePracticeLog(logId)}
            onLaunchWalkingMode={handleLaunchWalkingMode}
            onOpenSettings={() => setShowSettingsModal(true)}
            onOpenTrackImport={() => {
              setShowSplashOverview(false);
              setActiveModule('data');
              setDataFocusRequest({ tab: 'presentation', section: 'track-import', seq: Date.now() });
            }}
            onOpenData={() => {
              setShowSplashOverview(false);
              setActiveModule('data');
              setDataFocusRequest({ tab: 'presentation', seq: Date.now() });
            }}
          />
        </Suspense>
      ) : activeModule === 'builder' ? (
        <Suspense fallback={<ViewLoadingFallback />}>
          <ChunkBuilderView
            chunkBank={chunkBank}
            globalFrames={globalFrames}
            decks={decks}
            practiceLogs={practiceLogs}
            onAddPracticeLog={(payload) => handleAddPracticeLog(payload)}
            onDeletePracticeLog={(logId) => void handleDeletePracticeLog(logId)}
            onOpenFramesManager={() => {
              setShowSplashOverview(false);
              setActiveModule('data');
              setDataFocusRequest({ tab: 'mindmaps', section: 'frames', seq: Date.now() });
            }}
            onOpenSettings={() => setShowSettingsModal(true)}
          />
        </Suspense>
      ) : activeModule === 'walking' ? (
        <Suspense fallback={<ViewLoadingFallback />}>
          <WalkingModeView
            tracks={tracks}
            initialTrackId={activeTrackId}
            decks={decks}
            activeDeckId={activeDeck?.id ?? ''}
            ttsRate={ttsRate}
            onRateMastery={(cardId, level) => void handleRateMastery(cardId, level)}
          />
        </Suspense>
      ) : activeModule === 'data' ? (
        <Suspense fallback={<ViewLoadingFallback />}>
          <DataManagerView
            tracks={tracks}
            chunkBank={chunkBank}
            decks={decks}
            globalFrames={globalFrames}
            focusRequest={dataFocusRequest}
            onCreateTrack={handleCreateTrack}
            onUpdateTrack={handleUpdateTrack}
            onDeleteTrack={handleDeleteTrack}
            onCreateAct={handleCreateAct}
            onUpdateAct={handleUpdateAct}
            onDeleteAct={handleDeleteAct}
            onReorderActs={handleReorderActs}
            onCreateFormulaCard={handleCreateFormulaCard}
            onUpdateFormulaCard={handleUpdateFormulaCard}
            onDeleteFormulaCard={handleDeleteFormulaCard}
            onSaveChunkBankItem={handleSaveChunkBankItem}
            onDeleteChunkBankItem={handleDeleteChunkBankItem}
            onImportPresentation={handleImportPresentation}
            onCreateDeck={handleCreateDeck}
            onUpdateDeck={handleUpdateDeck}
            onDeleteDeck={(deckId) => void handleDeleteDeck(deckId)}
            onCreateBranch={handleCreateBranch}
            onUpdateBranch={handleUpdateBranch}
            onDeleteBranch={handleDeleteBranch}
            onReorderBranches={handleReorderBranches}
            onSaveLeaf={handleSaveLeafByDeck}
            onDeleteLeaf={handleDeleteLeafByDeck}
            onCreateFrame={handleCreateFrame}
            onUpdateFrame={handleUpdateFrame}
            onDeleteFrame={handleDeleteFrame}
            onOpenMindmapImport={() => setShowImportModal(true)}
            onExportMindmapJson={() => void handleExportMindmapJson()}
            onCopyMindmapJson={handleCopyMindmapJson}
            onOpenDeckInMindmap={(deckId) => void handleSelectDeck(deckId)}
            onNotify={notify}
          />
        </Suspense>
      ) : !activeDeck ? (
        <main className="flex-1 flex items-center justify-center p-6 bg-transparent">
          <div className="max-w-sm w-full p-6 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-4 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto">
              <Network className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                No mindmaps yet
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Import a word JSON from your AI chat to start practicing.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="h-10 md:h-9 inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchModule('data')}
                className="h-10 md:h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Data</span>
              </button>
            </div>
          </div>
        </main>
      ) : (
        <>
          {/* Mindmap Header: Row 1 (Verb Decks + View Mode) & Row 2 (Learning Controls) */}
          <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/80 shrink-0 z-10">
            <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2.5">
              <div
                ref={deckTabListRef}
                role="tablist"
                aria-label="Verb decks"
                className="relative flex items-center gap-1 overflow-x-auto chunk-scroll min-w-0 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
              >
                {decks.map((deck) => {
                  const isActive = deck.id === activeDeck.id;
                  return (
                    <button
                      key={deck.id}
                      ref={(el) => {
                        deckTabButtonRefs.current[deck.id] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => void handleSelectDeck(deck.id)}
                      className={`h-9 md:h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {deck.word}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {/* Desktop Compact Progress */}
                <div className="hidden md:flex items-center gap-2 min-w-[140px]">
                  <div
                    role="progressbar"
                    aria-valuenow={progress.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Practice progress"
                    className="w-24 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
                  >
                    <div
                      style={{ width: `${progress.percent}%` }}
                      className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-300"
                    />
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {progress.practiced}/{progress.total} · {progress.percent}%
                  </span>
                </div>

                {/* Mobile View Mode Toggle: 2D Map vs Cards */}
                <div className="md:hidden inline-flex items-center gap-0.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setMobileMindmapView('canvas')}
                    title="2D map"
                    aria-label="2D map view"
                    className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                      mobileMindmapView === 'canvas'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <MapIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileMindmapView('cards')}
                    title="Cards"
                    aria-label="Cards view"
                    className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                      mobileMindmapView === 'cards'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Row 2: Learning Tools (Recall, Combo, Stories, + Phrase) */}
            <div className="border-t border-slate-100 dark:border-slate-800/80">
              <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2 overflow-x-auto chunk-scroll">
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isVisualRecall}
                    onClick={() => setIsVisualRecall((prev) => !prev)}
                    className={`h-9 md:h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isVisualRecall
                        ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isVisualRecall ? (
                      <EyeOff className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
                    ) : (
                      <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    )}
                    <span>Recall</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      comboDrawerTab === 'compose'
                        ? (setComboDrawerTab(null), setComboPickMode(false))
                        : openComboDrawer('compose')
                    }
                    className={`h-9 md:h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      comboDrawerTab === 'compose'
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-orange-950/40 hover:text-orange-700 dark:hover:text-orange-300'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Combo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      comboDrawerTab === 'browse'
                        ? (setComboDrawerTab(null), setActiveStoryId(null))
                        : openComboDrawer('browse')
                    }
                    className={`h-9 md:h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      comboDrawerTab === 'browse'
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-700 dark:hover:text-blue-300'
                    }`}
                  >
                    <BookOpenText className="w-3.5 h-3.5" />
                    <span>Stories</span>
                    {deckComboCount > 0 && (
                      <span
                        className={`text-[11px] tabular-nums ${
                          comboDrawerTab === 'browse' ? 'text-white/80' : 'text-slate-400'
                        }`}
                      >
                        {deckComboCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </header>

          {/* Main Split Workspace: Mobile 4-Branch Cards or 2D Mindmap Canvas + Practice/Combo Bottom Sheet / Side Drawer */}
          <main className="flex-1 flex min-h-0 overflow-hidden relative">
            {/* Mobile-only 4-Branch Accordion/Card View */}
            {mobileMindmapView === 'cards' && (
              <div className="flex md:hidden flex-1 min-h-0 min-w-0 w-full overflow-hidden">
                <MobileMindmapView
                  deck={activeDeck}
                  selectedLeafId={selectedLeafRef?.leafId ?? null}
                  highlightedLeafIds={highlightedLeafIds}
                  comboPickMode={comboPickMode}
                  pickedLeafIds={pickedLeafIds}
                  isVisualRecall={isVisualRecall}
                  activeAxisId={activeAxisId}
                  onSelectAxis={setActiveAxisId}
                  onSelectLeaf={(branchId, leafId) => {
                    setComboDrawerTab(null);
                    setComboPickMode(false);
                    setActiveStoryId(null);
                    setSelectedLeafRef({ branchId, leafId });
                  }}
                  onTogglePickLeaf={handleTogglePickLeaf}
                  onAddLeafToBranch={(branchId) =>
                    setLeafModalState({ branchId, editingLeaf: null })
                  }
                  onClearHighlight={() => setActiveStoryId(null)}
                />
              </div>
            )}

            {/* Desktop always 2D Canvas; Mobile renders 2D Canvas when toggled to 'canvas' */}
            <div
              className={`${
                mobileMindmapView === 'canvas' ? 'flex' : 'hidden md:flex'
              } flex-1 min-h-0 min-w-0 w-full overflow-hidden relative`}
            >
              <MindmapCanvas
                deck={activeDeck}
                selectedLeafId={selectedLeafRef?.leafId ?? null}
                highlightedLeafIds={highlightedLeafIds}
                comboPickMode={comboPickMode}
                pickedLeafIds={pickedLeafIds}
                isVisualRecall={isVisualRecall}
                activeAxisId={activeAxisId}
                onSelectAxis={setActiveAxisId}
                onSelectLeaf={(branchId, leafId) => {
                  setComboDrawerTab(null);
                  setComboPickMode(false);
                  setActiveStoryId(null);
                  setSelectedLeafRef({ branchId, leafId });
                }}
                onTogglePickLeaf={handleTogglePickLeaf}
                onAddLeafToBranch={(branchId) =>
                  setLeafModalState({ branchId, editingLeaf: null })
                }
                onMoveLeaf={(leafId, targetBranchId, targetIndex) =>
                  void handleMoveLeaf(leafId, targetBranchId, targetIndex)
                }
                onClearHighlight={() => setActiveStoryId(null)}
              />
            </div>

            <Suspense fallback={null}>
              {selectedLeafContext && (
                <PracticeDrawer
                  branch={selectedLeafContext.branch}
                  leaf={selectedLeafContext.leaf}
                  coreAxes={activeDeck.coreAxes}
                  globalFrames={globalFrames}
                  onClose={() => setSelectedLeafRef(null)}
                  onNavigateLeaf={handleNavigateLeaf}
                  onEditLeaf={() =>
                    setLeafModalState({
                      branchId: selectedLeafContext.branch.id,
                      editingLeaf: selectedLeafContext.leaf,
                    })
                  }
                  onAddUserExample={(bId, lId, payload) =>
                    void handleAddUserExample(bId, lId, payload)
                  }
                  onUpdateUserExample={(bId, lId, exId, payload) =>
                    void handleUpdateUserExample(bId, lId, exId, payload)
                  }
                  onDeleteUserExample={(bId, lId, exId) =>
                    void handleDeleteUserExample(bId, lId, exId)
                  }
                  onMarkQuizPassed={(_bId, lId) =>
                    void handleMarkQuizPassedByDeck(activeDeck.id, lId)
                  }
                  onOpenSettings={() => setShowSettingsModal(true)}
                />
              )}

              {comboDrawerTab && (
                <ComboDrawer
                  initialTab={comboDrawerTab}
                  onChangeTab={(nextTab) => {
                    setComboDrawerTab(nextTab);
                    setComboPickMode(false);
                    if (nextTab === 'compose') setActiveStoryId(null);
                  }}
                  decks={decks}
                  activeDeck={activeDeck}
                  globalFrames={globalFrames}
                  comboStories={comboStories}
                  comboPickMode={comboPickMode}
                  pickedLeafIds={pickedLeafIds}
                  activeStoryId={activeStoryId}
                  onSetComboPickMode={setComboPickMode}
                  onSetPickedLeafIds={setPickedLeafIds}
                  onSelectStory={(story) => setActiveStoryId(story ? story.id : null)}
                  onSaveComboStory={handleSaveComboStory}
                  onDeleteComboStory={handleDeleteComboStory}
                  onMarkLeafQuizPassed={(deckId, leafId) =>
                    void handleMarkQuizPassedByDeck(deckId, leafId)
                  }
                  onClose={() => {
                    setComboDrawerTab(null);
                    setComboPickMode(false);
                    setActiveStoryId(null);
                  }}
                />
              )}
            </Suspense>
          </main>
        </>
      )}
          </div>

      {/* Unified Bottom Navigation Bar (6 Modules + Settings Gear) */}
      <nav
        aria-label="Primary navigation"
        className="shrink-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-t border-slate-200/70 dark:border-slate-800/80 pb-safe"
      >
        {/* Mobile 7-Slot Icon-Only Tab Bar */}
        <div className="md:hidden grid grid-cols-7 items-center h-[58px] px-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = !showSplashOverview && activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchModule(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] h-full flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer ${
                  isActive
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className={`w-[22px] h-[22px] transition-transform duration-200 ${isActive ? 'stroke-[2.4] scale-105' : 'stroke-[1.9]'}`} />
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            title="Settings"
            aria-label="Settings"
            className={`min-h-[44px] h-full flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer ${
              showSettingsModal
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Settings className={`w-[22px] h-[22px] transition-transform duration-200 ${showSettingsModal ? 'stroke-[2.4] rotate-45' : 'stroke-[1.9]'}`} />
          </button>
        </div>

        {/* Desktop Bottom Dock */}
        <div className="hidden md:flex items-center justify-between max-w-7xl w-full mx-auto px-4 sm:px-6 h-[62px] gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto chunk-scroll min-w-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = !showSplashOverview && activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSwitchModule(item.id)}
                  className={`h-10 inline-flex items-center gap-2 px-3.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            title="Settings"
            aria-label="Settings"
            className={`h-10 inline-flex items-center gap-2 px-3.5 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showSettingsModal
                ? 'border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <Settings className="w-[18px] h-[18px] shrink-0" />
            <span>Settings</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <Suspense fallback={null}>
        {showSettingsModal && (
          <SettingsModal
            theme={theme}
            ttsRate={ttsRate}
            ttsVoiceUri={ttsVoiceUri}
            profileName={profileName}
            profileAvatar={profileAvatar}
            isExportingBackup={isExportingBackup}
            practiceLogs={practiceLogs}
            onChangeTheme={(nextTheme) => {
              if (nextTheme !== theme) handleToggleTheme();
            }}
            onChangeTtsRate={handleChangeTtsRate}
            onChangeTtsVoiceUri={handleChangeTtsVoiceUri}
            onChangeProfileName={handleChangeProfileName}
            onChangeProfileAvatar={handleChangeProfileAvatar}
            onExportFullBackup={handleExportFullBackup}
            onImportFullBackup={handleImportFullBackup}
            onDeletePracticeLog={(logId) => void handleDeletePracticeLog(logId)}
            onNotify={notify}
            onOpenSplashOverview={() => {
              setShowSplashOverview(true);
            }}
            onClose={() => setShowSettingsModal(false)}
          />
        )}

        {showImportModal && (
          <ImportModal
            existingDeckIds={decks.map((d) => d.id)}
            onClose={() => setShowImportModal(false)}
            onImportDecks={(payload) => void handleImportDecks(payload)}
          />
        )}

        {leafModalState && activeDeck && (
          <LeafFormModal
            branches={activeDeck.branches}
            coreAxes={activeDeck.coreAxes}
            initialBranchId={leafModalState.branchId}
            editingLeaf={leafModalState.editingLeaf}
            onClose={() => setLeafModalState(null)}
            onSave={(bId, leaf, origBId) => void handleSaveLeaf(bId, leaf, origBId)}
            onDelete={(bId, lId) => void handleDeleteLeaf(bId, lId)}
          />
        )}
      </Suspense>

      {/* Subtle Bottom-Center Toast Notification (Clears iPhone Bottom Tab Bar) */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] left-1/2 -translate-x-1/2 z-50 max-w-[92vw] flex items-center gap-3 px-4 py-2.5 rounded-xl text-white text-xs font-medium shadow-lg app-toast-enter ${
            toast.tone === 'error'
              ? 'bg-rose-700'
              : 'bg-slate-900 dark:bg-slate-800 border border-slate-700/60'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-200 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="line-clamp-2">{toast.message}</span>
          {toast.undoDeck && (
            <button
              type="button"
              onClick={() => void handleUndoDeleteDeck(toast.undoDeck!)}
              className="text-amber-300 hover:text-amber-200 font-bold underline shrink-0 cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}
        </div>
      )}
    </>
  );
}
