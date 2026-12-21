import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  ExternalLink,
  GripVertical,
  ImagePlus,
  Pencil,
  Plus,
  Share2,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { copyTextToClipboard, readTextFromClipboard } from '../services/fileTransfer';
import {
  BRANCH_PALETTES,
  BranchColor,
  FrameCategory,
  GlobalFrame,
  LeafItem,
  MindmapBranch,
  MindmapDeck,
} from '../types/kkkkk';
import {
  ACT_THEME_STYLES,
  ActColorTheme,
  ChunkBankItem,
  ChunkSlotType,
  FormulaCard,
  PresentationAct,
  PresentationTrack,
} from '../types/presentation';
import {
  downloadPresentationJsonExport,
  getPresentationJsonExportString,
  uploadCardImageToDb,
} from '../utils/presentationApi';
import { SAMPLE_TRACK_JSON_TEMPLATE, TRACK_GENERATOR_PROMPT } from '../utils/presentationParser';
import { isSpeechSupported, speakEnglish } from '../utils/speech';
import { MNEMONIC_PRESET_OPTIONS, MnemonicVisual } from './MnemonicVisual';
import { useIosSheetMotion } from '../hooks/useIosSheetMotion';

interface DataManagerViewProps {
  tracks: PresentationTrack[];
  chunkBank: ChunkBankItem[];
  decks: MindmapDeck[];
  globalFrames: GlobalFrame[];
  focusRequest?: {
    tab: 'presentation' | 'mindmaps';
    section?: string;
    seq: number;
  } | null;
  // Track / Act / Card callbacks
  onCreateTrack: (payload: { name: string; description: string }) => Promise<void>;
  onUpdateTrack: (trackId: string, payload: { name: string; description: string }) => Promise<void>;
  onDeleteTrack: (trackId: string) => Promise<void>;
  onCreateAct: (
    trackId: string,
    payload: { title: string; icon: string; colorTheme: ActColorTheme; illustrationSvg?: string }
  ) => Promise<void>;
  onUpdateAct: (
    actId: string,
    payload: { title: string; icon: string; colorTheme: ActColorTheme; illustrationSvg?: string }
  ) => Promise<void>;
  onDeleteAct: (actId: string) => Promise<void>;
  onReorderActs: (trackId: string, orderedActIds: string[]) => Promise<void>;
  onCreateFormulaCard: (
    actId: string,
    payload: Omit<FormulaCard, 'id' | 'actId' | 'masteryLevel' | 'reviewCount'>
  ) => Promise<void>;
  onUpdateFormulaCard: (
    cardId: string,
    payload: Omit<FormulaCard, 'id' | 'masteryLevel' | 'reviewCount'>
  ) => Promise<void>;
  onDeleteFormulaCard: (cardId: string) => Promise<void>;
  onSaveChunkBankItem: (
    payload: Partial<ChunkBankItem> & { slotType: ChunkSlotType; phrase: string }
  ) => Promise<void>;
  onDeleteChunkBankItem: (itemId: string) => Promise<void>;
  onImportPresentation: (content: string) => Promise<boolean>;
  // Mindmap Deck / Branch / Phrase / Frame callbacks
  onCreateDeck: (payload: { word: string; subtitle: string }) => Promise<void>;
  onUpdateDeck: (deckId: string, payload: { word: string; subtitle: string }) => Promise<void>;
  onDeleteDeck: (deckId: string) => void;
  onCreateBranch: (
    deckId: string,
    payload: { title: string; color: BranchColor }
  ) => Promise<void>;
  onUpdateBranch: (
    deckId: string,
    branchId: string,
    payload: { title: string; color: BranchColor }
  ) => Promise<void>;
  onDeleteBranch: (deckId: string, branchId: string) => Promise<void>;
  onReorderBranches: (deckId: string, orderedBranchIds: string[]) => Promise<void>;
  onSaveLeaf: (
    deckId: string,
    branchId: string,
    leaf: LeafItem,
    isEdit: boolean
  ) => Promise<void>;
  onDeleteLeaf: (deckId: string, leafId: string) => Promise<void>;
  onCreateFrame: (payload: {
    category: FrameCategory;
    text: string;
    meaning: string;
    contextTag: string;
  }) => Promise<void>;
  onUpdateFrame: (
    frameId: string,
    payload: {
      category: FrameCategory;
      text: string;
      meaning: string;
      contextTag: string;
    }
  ) => Promise<void>;
  onDeleteFrame: (frameId: string) => Promise<void>;
  onOpenMindmapImport: () => void;
  onExportMindmapJson: () => void;
  onCopyMindmapJson: () => Promise<void>;
  onOpenDeckInMindmap: (deckId: string) => void;
  onNotify?: (message: string, tone?: 'success' | 'error') => void;
}

const EMPTY_CARD_FORM = {
  intentTag: 'Highlight',
  icon: '💡',
  fullTemplate: '',
  rhythmBeat: '',
  openerText: '',
  coreText: '',
  closerText: '',
  exampleAcademic: '',
  imageUrl: 'preset:spotlight',
};

const EMPTY_ACT_FORM = {
  title: '',
  icon: '🎯',
  colorTheme: 'blue' as ActColorTheme,
  illustrationSvg: 'preset:spotlight',
};

const EMPTY_BRANCH_FORM = {
  title: '',
  color: 'blue' as BranchColor,
};

const EMPTY_LEAF_FORM = {
  icon: '💬',
  phrase: '',
  meaning: '',
  note: '',
  sampleSentence: '',
};

const EMPTY_FRAME_FORM = {
  category: 'fixed_opener' as FrameCategory,
  text: '',
  meaning: '',
  contextTag: '',
};

const ACT_COLOR_OPTIONS: { id: ActColorTheme; label: string; dot: string }[] = [
  { id: 'blue', label: 'Blue', dot: 'bg-blue-500' },
  { id: 'indigo', label: 'Indigo', dot: 'bg-indigo-500' },
  { id: 'amber', label: 'Amber', dot: 'bg-amber-500' },
  { id: 'emerald', label: 'Emerald', dot: 'bg-emerald-500' },
];

const BRANCH_COLOR_OPTIONS: { id: BranchColor; label: string; dot: string }[] = [
  { id: 'blue', label: 'Blue', dot: 'bg-blue-600' },
  { id: 'orange', label: 'Orange', dot: 'bg-orange-500' },
  { id: 'green', label: 'Green', dot: 'bg-emerald-600' },
  { id: 'purple', label: 'Purple', dot: 'bg-purple-600' },
];

const FRAME_CATEGORY_TABS: { id: FrameCategory; label: string }[] = [
  { id: 'fixed_opener', label: 'Fixed' },
  { id: 'semi_fixed_opener', label: 'Semi-fixed' },
  { id: 'closer', label: 'Closer' },
];

type ActiveModal =
  | { type: 'track-form'; track: PresentationTrack | null }
  | { type: 'track-delete'; track: PresentationTrack }
  | { type: 'act-form'; trackId: string; trackName: string; act: PresentationAct | null }
  | { type: 'act-delete'; act: PresentationAct }
  | { type: 'card-form'; trackName: string; act: PresentationAct; card: FormulaCard | null }
  | { type: 'card-delete'; card: FormulaCard }
  | { type: 'track-import' }
  | { type: 'deck-form'; deck: MindmapDeck | null }
  | { type: 'deck-delete'; deck: MindmapDeck }
  | { type: 'branch-form'; deckId: string; deckWord: string; branch: MindmapBranch | null }
  | { type: 'branch-delete'; deckId: string; branch: MindmapBranch }
  | { type: 'leaf-form'; deck: MindmapDeck; branch: MindmapBranch; leaf: LeafItem | null }
  | { type: 'leaf-delete'; deckId: string; leaf: LeafItem }
  | { type: 'frame-form'; frame: GlobalFrame | null }
  | { type: 'frame-delete'; frame: GlobalFrame }
  | null;

const SheetModal: React.FC<{
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  closeRef?: React.MutableRefObject<(() => void) | null>;
  children: React.ReactNode;
}> = ({ title, subtitle, maxWidthClass = 'md:max-w-md', onClose, closeRef, children }) => {
  const { sheetRef, backdropRef, requestClose, sheetClassName, backdropClassName } =
    useIosSheetMotion<HTMLDivElement, HTMLDivElement>({
      onClose,
      variant: 'modal',
    });

  useEffect(() => {
    if (!closeRef) return;
    closeRef.current = requestClose;
    return () => {
      if (closeRef.current === requestClose) {
        closeRef.current = null;
      }
    };
  }, [closeRef, requestClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4"
    >
      <div
        ref={backdropRef}
        aria-hidden="true"
        onClick={requestClose}
        className={`absolute inset-0 bg-slate-950/50 backdrop-blur-xs ${backdropClassName}`}
      />
      <div
        ref={sheetRef}
        className={`relative z-10 w-full ${maxWidthClass} max-h-[90dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 shadow-2xl pb-safe md:pb-0 overflow-hidden ${sheetClassName}`}
      >
        <div
          data-sheet-handle="true"
          onClick={requestClose}
          className="md:hidden pt-3 pb-1.5 flex justify-center shrink-0 cursor-pointer touch-none"
          aria-hidden="true"
        >
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div
          data-sheet-handle="true"
          className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 touch-none md:touch-auto"
        >
          <div className="min-w-0">
            <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-tight truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
};

const AccordionCard: React.FC<{
  title: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ title, meta, actions, isOpen, onToggle, children }) => (
  <section
    className={`rounded-2xl bg-white dark:bg-slate-900 border transition-[border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
      isOpen
        ? 'border-slate-300 dark:border-slate-700 shadow-sm'
        : 'border-slate-200 dark:border-slate-800 shadow-none'
    }`}
  >
    <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2.5">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">{title}</h2>
          {meta && (
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{meta}</div>
          )}
        </div>
      </button>

      <div className="flex items-center gap-1 shrink-0">
        {actions}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-label="Toggle section"
          className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors duration-200 cursor-pointer ${
            isOpen
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isOpen ? 'rotate-0' : '-rotate-90'
            }`}
          />
        </button>
      </div>
    </div>

    <div
      aria-hidden={!isOpen}
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
      }`}
    >
      <div className="overflow-hidden">
        <div
          className={`px-4 sm:px-5 pb-4 sm:pb-5 pt-3.5 border-t border-slate-100 dark:border-slate-800 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isOpen ? 'translate-y-0' : '-translate-y-1.5'
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  </section>
);

export const DataManagerView: React.FC<DataManagerViewProps> = ({
  tracks,
  chunkBank,
  decks,
  globalFrames,
  focusRequest,
  onCreateTrack,
  onUpdateTrack,
  onDeleteTrack,
  onCreateAct,
  onUpdateAct,
  onDeleteAct,
  onReorderActs,
  onCreateFormulaCard,
  onUpdateFormulaCard,
  onDeleteFormulaCard,
  onSaveChunkBankItem,
  onDeleteChunkBankItem,
  onImportPresentation,
  onCreateDeck,
  onUpdateDeck,
  onDeleteDeck,
  onCreateBranch,
  onUpdateBranch,
  onDeleteBranch,
  onReorderBranches,
  onSaveLeaf,
  onDeleteLeaf,
  onCreateFrame,
  onUpdateFrame,
  onDeleteFrame,
  onOpenMindmapImport,
  onExportMindmapJson,
  onCopyMindmapJson,
  onOpenDeckInMindmap,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'mindmaps' | 'presentation'>('mindmaps');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Unified single-focus accordion state (all collapsed by default)
  // Keys: `track:${trackId}` | 'chunkBank' | `deck:${deckId}` | 'frames'
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [openActId, setOpenActId] = useState<string | null>(null);
  const [openBranchId, setOpenBranchId] = useState<string | null>(null);

  // Modal state for all Create / Edit / Delete / Import flows
  const [modal, setModal] = useState<ActiveModal>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Track form state
  const [trackName, setTrackName] = useState('');
  const [trackDesc, setTrackDesc] = useState('');
  const expandNewestTrackRef = useRef(false);

  // Deck form state
  const [deckWord, setDeckWord] = useState('');
  const [deckSubtitle, setDeckSubtitle] = useState('');
  const expandNewestDeckRef = useRef(false);

  // Action (Act) form state
  const [actForm, setActForm] = useState(EMPTY_ACT_FORM);

  // Branch form state
  const [branchForm, setBranchForm] = useState(EMPTY_BRANCH_FORM);

  // Phrase (Leaf) form state
  const [leafForm, setLeafForm] = useState(EMPTY_LEAF_FORM);

  // Frame state
  const [frameCategoryFilter, setFrameCategoryFilter] = useState<FrameCategory>('fixed_opener');
  const [frameForm, setFrameForm] = useState(EMPTY_FRAME_FORM);

  // Card form state
  const [cardForm, setCardForm] = useState(EMPTY_CARD_FORM);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Import JSON state
  const [importText, setImportText] = useState('');

  // Chunk Bank Quick Add State
  const [chunkSlotFilter, setChunkSlotFilter] = useState<ChunkSlotType>('OPENER');
  const [newChunkPhrase, setNewChunkPhrase] = useState('');
  const [newChunkCategory, setNewChunkCategory] = useState('');
  const [newChunkHint, setNewChunkHint] = useState('');

  const speechAvailable = isSpeechSupported();

  // Shared pointer-events drag-and-drop engine for both Actions (Tracks) and Branches (Mindmaps)
  const [dragVisual, setDragVisual] = useState<{
    kind: 'act' | 'branch';
    parentId: string;
    itemId: string;
    order: string[];
    offsetY: number;
  } | null>(null);
  const dragRowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const dragSessionRef = useRef<{
    kind: 'act' | 'branch';
    parentId: string;
    itemId: string;
    pointerId: number;
    initialOrder: string[];
    currentOrder: string[];
    anchorY: number;
    offsetY: number;
  } | null>(null);

  const handleStartRowDrag = (
    e: React.PointerEvent<HTMLButtonElement>,
    kind: 'act' | 'branch',
    parentId: string,
    itemId: string,
    initialOrder: string[],
    onCommit: (orderedIds: string[]) => Promise<void>
  ) => {
    if (initialOrder.length <= 1) return;
    e.preventDefault();
    e.stopPropagation();

    if (kind === 'act' && openActId) setOpenActId(null);
    if (kind === 'branch' && openBranchId) setOpenBranchId(null);

    dragSessionRef.current = {
      kind,
      parentId,
      itemId,
      pointerId: e.pointerId,
      initialOrder,
      currentOrder: [...initialOrder],
      anchorY: e.clientY,
      offsetY: 0,
    };
    setDragVisual({
      kind,
      parentId,
      itemId,
      order: [...initialOrder],
      offsetY: 0,
    });
    document.body.style.userSelect = 'none';

    const rowKey = (id: string) => `${kind}:${id}`;

    const handlePointerMove = (ev: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || ev.pointerId !== session.pointerId) return;

      let dy = ev.clientY - session.anchorY;
      const curIdx = session.currentOrder.indexOf(session.itemId);
      const draggedEl = dragRowRefs.current.get(rowKey(session.itemId));

      if (curIdx >= 0 && draggedEl) {
        const draggedRect = draggedEl.getBoundingClientRect();
        const draggedNaturalTop = draggedRect.top - session.offsetY;

        if (dy > 0 && curIdx < session.currentOrder.length - 1) {
          const nextId = session.currentOrder[curIdx + 1];
          const nextEl = dragRowRefs.current.get(rowKey(nextId));
          if (nextEl) {
            const nextRect = nextEl.getBoundingClientRect();
            const nextMidY = nextRect.top + nextRect.height / 2;
            if (ev.clientY > nextMidY) {
              const shift = nextRect.bottom - (draggedNaturalTop + draggedRect.height);
              session.currentOrder.splice(curIdx, 1);
              session.currentOrder.splice(curIdx + 1, 0, session.itemId);
              session.anchorY += shift;
              dy = ev.clientY - session.anchorY;
            }
          }
        } else if (dy < 0 && curIdx > 0) {
          const prevId = session.currentOrder[curIdx - 1];
          const prevEl = dragRowRefs.current.get(rowKey(prevId));
          if (prevEl) {
            const prevRect = prevEl.getBoundingClientRect();
            const prevMidY = prevRect.top + prevRect.height / 2;
            if (ev.clientY < prevMidY) {
              const shift = -(draggedNaturalTop - prevRect.top);
              session.currentOrder.splice(curIdx, 1);
              session.currentOrder.splice(curIdx - 1, 0, session.itemId);
              session.anchorY += shift;
              dy = ev.clientY - session.anchorY;
            }
          }
        }
      }

      session.offsetY = dy;
      setDragVisual({
        kind: session.kind,
        parentId: session.parentId,
        itemId: session.itemId,
        order: [...session.currentOrder],
        offsetY: dy,
      });
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      document.body.style.userSelect = '';
    };

    const handlePointerEnd = (ev: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || ev.pointerId !== session.pointerId) return;
      cleanup();
      dragSessionRef.current = null;
      setDragVisual(null);

      const changed = session.currentOrder.some((id, idx) => id !== session.initialOrder[idx]);
      if (changed) {
        void onCommit(session.currentOrder);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
  };

  // Restore userSelect if unmounted mid-drag
  useEffect(() => {
    return () => {
      document.body.style.userSelect = '';
    };
  }, []);

  // Respond to external focus navigation (e.g., Builder -> Frames, Track -> Import)
  useEffect(() => {
    if (!focusRequest) return;
    setActiveTab(focusRequest.tab);
    if (focusRequest.section === 'track-import') {
      setImportText('');
      setModal({ type: 'track-import' });
      setOpenSection(null);
    } else {
      setOpenSection(focusRequest.section ?? null);
    }
    setOpenActId(null);
    setOpenBranchId(null);
  }, [focusRequest]);

  // Auto-expand newly created track
  useEffect(() => {
    if (!expandNewestTrackRef.current || tracks.length === 0) return;
    const newest = tracks.find((t) => t.isActive) ?? tracks[tracks.length - 1];
    if (newest) {
      setOpenSection(`track:${newest.id}`);
      setOpenActId(null);
    }
    expandNewestTrackRef.current = false;
  }, [tracks]);

  // Auto-expand newly created deck
  useEffect(() => {
    if (!expandNewestDeckRef.current || decks.length === 0) return;
    const newest = decks[decks.length - 1];
    if (newest) {
      setOpenSection(`deck:${newest.id}`);
      setOpenBranchId(null);
    }
    expandNewestDeckRef.current = false;
  }, [decks]);

  const toggleSection = (key: string) => {
    setOpenSection((prev) => {
      const next = prev === key ? null : key;
      if (next !== prev) {
        setOpenActId(null);
        setOpenBranchId(null);
      }
      return next;
    });
  };

  const toggleAct = (actId: string) => {
    setOpenActId((prev) => (prev === actId ? null : actId));
  };

  const toggleBranch = (branchId: string) => {
    setOpenBranchId((prev) => (prev === branchId ? null : branchId));
  };

  const filteredChunkBank = useMemo(
    () => chunkBank.filter((c) => c.slotType === chunkSlotFilter),
    [chunkBank, chunkSlotFilter]
  );

  const filteredFrames = useMemo(
    () => globalFrames.filter((f) => f.category === frameCategoryFilter),
    [globalFrames, frameCategoryFilter]
  );

  const sheetCloseRef = useRef<(() => void) | null>(null);

  const dismissModalImmediately = () => {
    if (isSubmitting) return;
    setModal(null);
    setUploadError(null);
  };

  const closeModal = () => {
    if (isSubmitting) return;
    if (sheetCloseRef.current) {
      sheetCloseRef.current();
    } else {
      dismissModalImmediately();
    }
  };

  // --- Track / Act / Card modal openers ---
  const openTrackFormModal = (track: PresentationTrack | null) => {
    setTrackName(track?.name ?? '');
    setTrackDesc(track?.description ?? '');
    setModal({ type: 'track-form', track });
  };

  const openActFormModal = (track: PresentationTrack, act: PresentationAct | null) => {
    if (act) {
      setActForm({
        title: act.title,
        icon: act.icon,
        colorTheme: act.colorTheme,
        illustrationSvg: act.illustrationSvg || 'preset:spotlight',
      });
    } else {
      const palette: ActColorTheme[] = ['blue', 'indigo', 'amber', 'emerald'];
      setActForm({
        ...EMPTY_ACT_FORM,
        colorTheme: palette[track.acts.length % palette.length],
      });
    }
    setModal({ type: 'act-form', trackId: track.id, trackName: track.name, act });
  };

  const openCardFormModal = (
    trackName: string,
    act: PresentationAct,
    card: FormulaCard | null
  ) => {
    setUploadError(null);
    if (card) {
      setCardForm({
        intentTag: card.intentTag,
        icon: card.icon,
        fullTemplate: card.fullTemplate,
        rhythmBeat: card.rhythmBeat,
        openerText: card.openerText,
        coreText: card.coreText,
        closerText: card.closerText,
        exampleAcademic: card.exampleAcademic,
        imageUrl: card.imageUrl || 'preset:spotlight',
      });
    } else {
      setCardForm({
        ...EMPTY_CARD_FORM,
        imageUrl: act.illustrationSvg || 'preset:spotlight',
      });
    }
    setModal({ type: 'card-form', trackName, act, card });
  };

  // --- Deck / Branch / Leaf / Frame modal openers ---
  const openDeckFormModal = (deck: MindmapDeck | null) => {
    setDeckWord(deck?.word ?? '');
    setDeckSubtitle(deck?.subtitle ?? '');
    setModal({ type: 'deck-form', deck });
  };

  const openBranchFormModal = (deck: MindmapDeck, branch: MindmapBranch | null) => {
    if (branch) {
      setBranchForm({ title: branch.title, color: branch.color });
    } else {
      const palette: BranchColor[] = ['blue', 'orange', 'green', 'purple'];
      setBranchForm({
        title: '',
        color: palette[deck.branches.length % palette.length],
      });
    }
    setModal({ type: 'branch-form', deckId: deck.id, deckWord: deck.word, branch });
  };

  const openLeafFormModal = (deck: MindmapDeck, branch: MindmapBranch, leaf: LeafItem | null) => {
    if (leaf) {
      setLeafForm({
        icon: leaf.icon || '💬',
        phrase: leaf.phrase,
        meaning: leaf.meaning,
        note: leaf.note || '',
        sampleSentence: leaf.sampleExamples[0]?.sentence || '',
      });
    } else {
      setLeafForm(EMPTY_LEAF_FORM);
    }
    setModal({ type: 'leaf-form', deck, branch, leaf });
  };

  const openFrameFormModal = (frame: GlobalFrame | null) => {
    if (frame) {
      setFrameForm({
        category: frame.category,
        text: frame.text,
        meaning: frame.meaning,
        contextTag: frame.contextTag,
      });
    } else {
      setFrameForm({
        ...EMPTY_FRAME_FORM,
        category: frameCategoryFilter,
      });
    }
    setModal({ type: 'frame-form', frame });
  };

  // --- Track / Act / Card submit handlers ---
  const handleTrackFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modal?.type !== 'track-form' || !trackName.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (modal.track) {
        await onUpdateTrack(modal.track.id, {
          name: trackName.trim(),
          description: trackDesc.trim(),
        });
      } else {
        expandNewestTrackRef.current = true;
        await onCreateTrack({
          name: trackName.trim(),
          description: trackDesc.trim(),
        });
      }
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTrackDeleteConfirm = async () => {
    if (modal?.type !== 'track-delete' || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const deletingId = modal.track.id;
      await onDeleteTrack(deletingId);
      if (openSection === `track:${deletingId}`) {
        setOpenSection(null);
        setOpenActId(null);
      }
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modal?.type !== 'act-form' || !actForm.title.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (modal.act) {
        await onUpdateAct(modal.act.id, actForm);
      } else {
        await onCreateAct(modal.trackId, actForm);
        setOpenSection(`track:${modal.trackId}`);
      }
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActDeleteConfirm = async () => {
    if (modal?.type !== 'act-delete' || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const deletingId = modal.act.id;
      await onDeleteAct(deletingId);
      if (openActId === deletingId) setOpenActId(null);
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCardFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modal?.type !== 'card-form' || !cardForm.fullTemplate.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (modal.card) {
        await onUpdateFormulaCard(modal.card.id, {
          actId: modal.act.id,
          ...cardForm,
        });
      } else {
        await onCreateFormulaCard(modal.act.id, cardForm);
        setOpenActId(modal.act.id);
      }
      setModal(null);
      setCardForm(EMPTY_CARD_FORM);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCardDeleteConfirm = async () => {
    if (modal?.type !== 'card-delete' || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onDeleteFormulaCard(modal.card.id);
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Deck / Branch / Leaf / Frame submit handlers ---
  const handleDeckFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modal?.type !== 'deck-form' || !deckWord.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (modal.deck) {
        await onUpdateDeck(modal.deck.id, {
          word: deckWord.trim(),
          subtitle: deckSubtitle.trim(),
        });
      } else {
        expandNewestDeckRef.current = true;
        await onCreateDeck({
          word: deckWord.trim(),
          subtitle: deckSubtitle.trim(),
        });
      }
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeckDeleteConfirm = () => {
    if (modal?.type !== 'deck-delete') return;
    const deletingId = modal.deck.id;
    onDeleteDeck(deletingId);
    if (openSection === `deck:${deletingId}`) {
      setOpenSection(null);
      setOpenBranchId(null);
    }
    setModal(null);
  };

  const handleBranchFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modal?.type !== 'branch-form' || !branchForm.title.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (modal.branch) {
        await onUpdateBranch(modal.deckId, modal.branch.id, branchForm);
      } else {
        await onCreateBranch(modal.deckId, branchForm);
        setOpenSection(`deck:${modal.deckId}`);
      }
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBranchDeleteConfirm = async () => {
    if (modal?.type !== 'branch-delete' || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const deletingId = modal.branch.id;
      await onDeleteBranch(modal.deckId, deletingId);
      if (openBranchId === deletingId) setOpenBranchId(null);
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLeafFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modal?.type !== 'leaf-form' || !leafForm.phrase.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const existing = modal.leaf;
      const cleanPhrase = leafForm.phrase.trim();
      const cleanSample = leafForm.sampleSentence.trim();
      const nextSamples = cleanSample
        ? [
            { sentence: cleanSample, blankTarget: cleanPhrase },
            ...(existing?.sampleExamples.slice(1) ?? []),
          ]
        : existing?.sampleExamples.slice(1) ?? [];

      const leafPayload: LeafItem = {
        id: existing?.id ?? '',
        phrase: cleanPhrase,
        meaning: leafForm.meaning.trim(),
        icon: leafForm.icon.trim() || '💬',
        axisId: existing?.axisId ?? modal.deck.coreAxes[0]?.id ?? 1,
        note: leafForm.note.trim(),
        sampleExamples: nextSamples,
        userExamples: existing?.userExamples ?? [],
        quizPassed: existing?.quizPassed ?? false,
      };
      await onSaveLeaf(modal.deck.id, modal.branch.id, leafPayload, Boolean(existing));
      setOpenBranchId(modal.branch.id);
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLeafDeleteConfirm = async () => {
    if (modal?.type !== 'leaf-delete' || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onDeleteLeaf(modal.deckId, modal.leaf.id);
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFrameFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (modal?.type !== 'frame-form' || !frameForm.text.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const payload = {
        category: frameForm.category,
        text: frameForm.text.trim(),
        meaning: frameForm.meaning.trim(),
        contextTag: frameForm.contextTag.trim(),
      };
      if (modal.frame) {
        await onUpdateFrame(modal.frame.id, payload);
      } else {
        await onCreateFrame(payload);
        setFrameCategoryFilter(frameForm.category);
      }
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFrameDeleteConfirm = async () => {
    if (modal?.type !== 'frame-delete' || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onDeleteFrame(modal.frame.id);
      setModal(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCardImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (file.size > 4 * 1024 * 1024) {
      setUploadError('Max 4MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setIsUploadingImage(true);
      try {
        const res = await uploadCardImageToDb(reader.result);
        setCardForm((prev) => ({ ...prev, imageUrl: res.imageUrl }));
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Upload failed.');
      } finally {
        setIsUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // --- Import / Export ---
  const handleImportFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImportText(reader.result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePastePresentation = async () => {
    try {
      const text = await readTextFromClipboard();
      if (!text.trim()) {
        onNotify?.('Clipboard empty.', 'error');
        return;
      }
      setImportText(text);
      onNotify?.('Pasted.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Long-press to paste.', 'error');
    }
  };

  const handleRunImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const ok = await onImportPresentation(importText);
      if (ok) {
        setImportText('');
        setModal(null);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const markCopied = (key: string, label: string) => {
    setCopiedKey(key);
    onNotify?.(`Copied ${label}.`);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleSharePresentationJson = async () => {
    try {
      const res = await downloadPresentationJsonExport();
      if (res === 'shared') onNotify?.('Shared Tracks JSON.');
      else if (res === 'downloaded') onNotify?.('Exported Tracks JSON.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Export failed.', 'error');
    }
  };

  const handleCopyPresentationJson = async () => {
    try {
      const json = await getPresentationJsonExportString();
      const ok = await copyTextToClipboard(json);
      if (ok) markCopied('pres-json', 'Tracks JSON');
    } catch {
      onNotify?.('Copy failed.', 'error');
    }
  };

  const handleCopyMindmap = async () => {
    await onCopyMindmapJson();
    setCopiedKey('mindmap-json');
    window.setTimeout(() => setCopiedKey((prev) => (prev === 'mindmap-json' ? null : prev)), 1800);
  };

  // --- Chunk Bank ---
  const handleAddChunkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChunkPhrase.trim()) return;
    await onSaveChunkBankItem({
      slotType: chunkSlotFilter,
      phrase: newChunkPhrase.trim(),
      categoryTag: newChunkCategory.trim(),
      domain: 'academic',
      icon: chunkSlotFilter === 'OPENER' ? '🟣' : chunkSlotFilter === 'CORE' ? '🟠' : '🟢',
      visualHint: newChunkHint.trim(),
    });
    setNewChunkPhrase('');
    setNewChunkCategory('');
    setNewChunkHint('');
  };

  return (
    <div className="flex-1 overflow-y-auto chunk-scroll bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:py-6 pb-safe-nav md:pb-8 space-y-4 sm:space-y-5">
        {/* Top Tab Header: Mindmaps / Tracks + Context Actions */}
        <section className="p-3 sm:p-3.5 rounded-2xl bg-white/82 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab('mindmaps');
                setOpenSection(null);
                setOpenActId(null);
                setOpenBranchId(null);
              }}
              className={`h-9 md:h-8 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'mindmaps'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Mindmaps
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('presentation');
                setOpenSection(null);
                setOpenActId(null);
                setOpenBranchId(null);
              }}
              className={`h-9 md:h-8 px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'presentation'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Tracks
            </button>
          </div>

          {activeTab === 'presentation' ? (
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => openTrackFormModal(null)}
                className="h-9 md:h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Track</span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setModal({ type: 'track-import' })}
                  className="h-9 md:h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSharePresentationJson()}
                  className="h-9 md:h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyPresentationJson()}
                  className="h-9 md:h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {copiedKey === 'pres-json' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'pres-json' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => openDeckFormModal(null)}
                className="h-9 md:h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Deck</span>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenMindmapImport}
                  className="h-9 md:h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import</span>
                </button>
                <button
                  type="button"
                  onClick={onExportMindmapJson}
                  className="h-9 md:h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyMindmap()}
                  className="h-9 md:h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {copiedKey === 'mindmap-json' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'mindmap-json' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* TAB 1: Tracks -> Actions -> Cards + Chunk Bank */}
        {activeTab === 'presentation' && (
          <div key="tab-presentation" className="space-y-3.5 app-view-enter">
            <div className="space-y-3">
              {tracks.length === 0 && (
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      No tracks yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Import a track JSON or create one manually.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setImportText('');
                        setModal({ type: 'track-import' });
                      }}
                      className="h-8 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openTrackFormModal(null)}
                      className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Track</span>
                    </button>
                  </div>
                </div>
              )}
              {tracks.map((track) => {
                const trackKey = `track:${track.id}`;
                const isTrackOpen = openSection === trackKey;
                const totalCards = track.acts.reduce((sum, a) => sum + a.cards.length, 0);

                return (
                  <AccordionCard
                    key={track.id}
                    title={track.name}
                    meta={
                      <span className="tabular-nums">
                        {track.acts.length} actions · {totalCards} cards
                      </span>
                    }
                    isOpen={isTrackOpen}
                    onToggle={() => toggleSection(trackKey)}
                    actions={
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTrackFormModal(track);
                          }}
                          title="Edit track"
                          aria-label={`Edit ${track.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModal({ type: 'track-delete', track });
                          }}
                          title="Delete track"
                          aria-label={`Delete ${track.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    }
                  >
                    <div className="space-y-3">
                      {track.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {track.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                          Actions ({track.acts.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => openActFormModal(track, null)}
                          className="h-7 inline-flex items-center gap-1 px-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Action</span>
                        </button>
                      </div>

                      {track.acts.length === 0 ? (
                        <div className="py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center">
                          <button
                            type="button"
                            onClick={() => openActFormModal(track, null)}
                            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Action</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {(dragVisual?.kind === 'act' && dragVisual.parentId === track.id
                            ? dragVisual.order
                                .map((id) => track.acts.find((a) => a.id === id))
                                .filter((a): a is PresentationAct => Boolean(a))
                            : track.acts
                          ).map((act) => {
                            const isDragging =
                              dragVisual?.kind === 'act' &&
                              dragVisual.parentId === track.id &&
                              dragVisual.itemId === act.id;
                            const isActOpen = !isDragging && openActId === act.id;
                            const themeStyle =
                              ACT_THEME_STYLES[act.colorTheme] ?? ACT_THEME_STYLES.blue;

                            return (
                              <div
                                key={act.id}
                                ref={(el) => {
                                  const key = `act:${act.id}`;
                                  if (el) dragRowRefs.current.set(key, el);
                                  else dragRowRefs.current.delete(key);
                                }}
                                style={
                                  isDragging
                                    ? {
                                        transform: `translate3d(0, ${dragVisual.offsetY}px, 0) scale(1.01)`,
                                      }
                                    : undefined
                                }
                                className={`rounded-xl border ${
                                  isDragging
                                    ? 'relative z-20 border-blue-400 dark:border-blue-500 bg-white dark:bg-slate-900 shadow-lg ring-2 ring-blue-500/25'
                                    : `transition-[border-color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                        isActOpen
                                          ? 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/35'
                                          : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40'
                                      }`
                                }`}
                              >
                                <div className="px-2.5 sm:px-3 py-2.5 flex items-center justify-between gap-2">
                                  {track.acts.length > 1 && (
                                    <button
                                      type="button"
                                      onPointerDown={(e) =>
                                        handleStartRowDrag(
                                          e,
                                          'act',
                                          track.id,
                                          act.id,
                                          track.acts.map((a) => a.id),
                                          (orderedIds) => onReorderActs(track.id, orderedIds)
                                        )
                                      }
                                      title="Drag to reorder"
                                      aria-label={`Reorder ${act.title}`}
                                      className="w-6 h-7 -ml-0.5 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/70 touch-none cursor-grab active:cursor-grabbing shrink-0"
                                    >
                                      <GripVertical className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => toggleAct(act.id)}
                                    aria-expanded={isActOpen}
                                    className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                                  >
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: themeStyle.accentHex }}
                                    />
                                    <span className="text-sm shrink-0">{act.icon}</span>
                                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                      {act.title}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                                      {act.cards.length}
                                    </span>
                                  </button>

                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openCardFormModal(track.name, act, null);
                                      }}
                                      title="Add card"
                                      aria-label={`Add card to ${act.title}`}
                                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openActFormModal(track, act);
                                      }}
                                      title="Edit action"
                                      aria-label={`Edit ${act.title}`}
                                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setModal({ type: 'act-delete', act });
                                      }}
                                      title="Delete action"
                                      aria-label={`Delete ${act.title}`}
                                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => toggleAct(act.id)}
                                      aria-expanded={isActOpen}
                                      aria-label="Toggle action"
                                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                                    >
                                      <ChevronDown
                                        className={`w-3.5 h-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                          isActOpen ? 'rotate-0' : '-rotate-90'
                                        }`}
                                      />
                                    </button>
                                  </div>
                                </div>

                                <div
                                  aria-hidden={!isActOpen}
                                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                    isActOpen
                                      ? 'grid-rows-[1fr] opacity-100'
                                      : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                                  }`}
                                >
                                  <div className="overflow-hidden">
                                    <div
                                      className={`px-3 pb-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                        isActOpen ? 'translate-y-0' : '-translate-y-1'
                                      }`}
                                    >
                                      {act.cards.length === 0 ? (
                                        <div className="py-3 text-center">
                                          <button
                                            type="button"
                                            onClick={() => openCardFormModal(track.name, act, null)}
                                            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                            <span>Add Card</span>
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                                          {act.cards.map((card) => (
                                            <div
                                              key={card.id}
                                              className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2.5"
                                            >
                                              <MnemonicVisual
                                                imageUrl={card.imageUrl || act.illustrationSvg}
                                                intentTag={card.intentTag}
                                                colorTheme={act.colorTheme as ActColorTheme}
                                                alt={card.intentTag}
                                                size="sm"
                                              />
                                              <div className="min-w-0 flex-1">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                  {card.icon} {card.intentTag}
                                                </p>
                                                <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 line-clamp-2">
                                                  {card.fullTemplate}
                                                </p>
                                                {card.exampleAcademic && (
                                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                                                    {card.exampleAcademic}
                                                  </p>
                                                )}
                                              </div>
                                              <div className="flex items-center gap-0.5 shrink-0">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    openCardFormModal(track.name, act, card)
                                                  }
                                                  title="Edit card"
                                                  aria-label={`Edit ${card.intentTag}`}
                                                  className="w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                                                >
                                                  <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setModal({ type: 'card-delete', card })
                                                  }
                                                  title="Delete card"
                                                  aria-label={`Delete ${card.intentTag}`}
                                                  className="w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </AccordionCard>
                );
              })}
            </div>

            {/* Chunk Bank */}
            <AccordionCard
              title="Chunk Bank"
              meta={<span className="tabular-nums">{chunkBank.length} items</span>}
              isOpen={openSection === 'chunkBank'}
              onToggle={() => toggleSection('chunkBank')}
            >
              <div className="space-y-4">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {(['OPENER', 'CORE', 'CLOSER'] as ChunkSlotType[]).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setChunkSlotFilter(slot)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        chunkSlotFilter === slot
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => void handleAddChunkSubmit(e)}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={newChunkPhrase}
                    onChange={(e) => setNewChunkPhrase(e.target.value)}
                    placeholder={`New ${chunkSlotFilter}...`}
                    className="sm:col-span-6 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={newChunkCategory}
                    onChange={(e) => setNewChunkCategory(e.target.value)}
                    placeholder="Intent"
                    className="sm:col-span-2 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={newChunkHint}
                    onChange={(e) => setNewChunkHint(e.target.value)}
                    placeholder="Hint..."
                    className="sm:col-span-3 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={!newChunkPhrase.trim()}
                    className="sm:col-span-1 h-10 inline-flex items-center justify-center px-3 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch">
                  {filteredChunkBank.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {item.icon} {item.phrase}
                        </p>
                        {(item.categoryTag || item.visualHint) && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {[item.categoryTag, item.visualHint].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteChunkBankItem(item.id)}
                        title="Delete"
                        className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </AccordionCard>
          </div>
        )}

        {/* TAB 2: Mindmaps (Deck -> Branch -> Phrase) + Frames */}
        {activeTab === 'mindmaps' && (
          <div key="tab-mindmaps" className="space-y-3.5 app-view-enter">
            <div className="space-y-3">
              {decks.length === 0 && (
                <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      No word decks yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Import a JSON deck or create one manually.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={onOpenMindmapImport}
                      className="h-8 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeckFormModal(null)}
                      className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Deck</span>
                    </button>
                  </div>
                </div>
              )}
              {decks.map((deck) => {
                const deckKey = `deck:${deck.id}`;
                const isDeckOpen = openSection === deckKey;
                const totalLeaves = deck.branches.reduce((sum, b) => sum + b.leaves.length, 0);

                return (
                  <AccordionCard
                    key={deck.id}
                    title={deck.word}
                    meta={
                      <span className="tabular-nums">
                        {deck.branches.length} branches · {totalLeaves} phrases
                      </span>
                    }
                    isOpen={isDeckOpen}
                    onToggle={() => toggleSection(deckKey)}
                    actions={
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDeckInMindmap(deck.id);
                          }}
                          title="Open in Mindmap"
                          aria-label={`Open ${deck.word}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDeckFormModal(deck);
                          }}
                          title="Edit deck"
                          aria-label={`Edit ${deck.word}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModal({ type: 'deck-delete', deck });
                          }}
                          title="Delete deck"
                          aria-label={`Delete ${deck.word}`}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    }
                  >
                    <div className="space-y-3">
                      {deck.subtitle && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {deck.subtitle}
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                          Branches ({deck.branches.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => openBranchFormModal(deck, null)}
                          className="h-7 inline-flex items-center gap-1 px-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Branch</span>
                        </button>
                      </div>

                      {deck.branches.length === 0 ? (
                        <div className="py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center">
                          <button
                            type="button"
                            onClick={() => openBranchFormModal(deck, null)}
                            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Branch</span>
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {(dragVisual?.kind === 'branch' && dragVisual.parentId === deck.id
                            ? dragVisual.order
                                .map((id) => deck.branches.find((b) => b.id === id))
                                .filter((b): b is MindmapBranch => Boolean(b))
                            : deck.branches
                          ).map((branch) => {
                            const isDragging =
                              dragVisual?.kind === 'branch' &&
                              dragVisual.parentId === deck.id &&
                              dragVisual.itemId === branch.id;
                            const isBranchOpen = !isDragging && openBranchId === branch.id;
                            const palette =
                              BRANCH_PALETTES[branch.color] ?? BRANCH_PALETTES.blue;

                            return (
                              <div
                                key={branch.id}
                                ref={(el) => {
                                  const key = `branch:${branch.id}`;
                                  if (el) dragRowRefs.current.set(key, el);
                                  else dragRowRefs.current.delete(key);
                                }}
                                style={
                                  isDragging
                                    ? {
                                        transform: `translate3d(0, ${dragVisual.offsetY}px, 0) scale(1.01)`,
                                      }
                                    : undefined
                                }
                                className={`rounded-xl border ${
                                  isDragging
                                    ? 'relative z-20 border-blue-400 dark:border-blue-500 bg-white dark:bg-slate-900 shadow-lg ring-2 ring-blue-500/25'
                                    : `transition-[border-color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                        isBranchOpen
                                          ? 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/35'
                                          : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40'
                                      }`
                                }`}
                              >
                                <div className="px-2.5 sm:px-3 py-2.5 flex items-center justify-between gap-2">
                                  {deck.branches.length > 1 && (
                                    <button
                                      type="button"
                                      onPointerDown={(e) =>
                                        handleStartRowDrag(
                                          e,
                                          'branch',
                                          deck.id,
                                          branch.id,
                                          deck.branches.map((b) => b.id),
                                          (orderedIds) => onReorderBranches(deck.id, orderedIds)
                                        )
                                      }
                                      title="Drag to reorder"
                                      aria-label={`Reorder ${branch.title}`}
                                      className="w-6 h-7 -ml-0.5 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/70 touch-none cursor-grab active:cursor-grabbing shrink-0"
                                    >
                                      <GripVertical className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => toggleBranch(branch.id)}
                                    aria-expanded={isBranchOpen}
                                    className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                                  >
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: palette.stroke }}
                                    />
                                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                      {branch.title}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                                      {branch.leaves.length}
                                    </span>
                                  </button>

                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openLeafFormModal(deck, branch, null);
                                      }}
                                      title="Add phrase"
                                      aria-label={`Add phrase to ${branch.title}`}
                                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openBranchFormModal(deck, branch);
                                      }}
                                      title="Edit branch"
                                      aria-label={`Edit ${branch.title}`}
                                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setModal({ type: 'branch-delete', deckId: deck.id, branch });
                                      }}
                                      title="Delete branch"
                                      aria-label={`Delete ${branch.title}`}
                                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => toggleBranch(branch.id)}
                                      aria-expanded={isBranchOpen}
                                      aria-label="Toggle branch"
                                      className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                                    >
                                      <ChevronDown
                                        className={`w-3.5 h-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                          isBranchOpen ? 'rotate-0' : '-rotate-90'
                                        }`}
                                      />
                                    </button>
                                  </div>
                                </div>

                                <div
                                  aria-hidden={!isBranchOpen}
                                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                    isBranchOpen
                                      ? 'grid-rows-[1fr] opacity-100'
                                      : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                                  }`}
                                >
                                  <div className="overflow-hidden">
                                    <div
                                      className={`px-3 pb-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                        isBranchOpen ? 'translate-y-0' : '-translate-y-1'
                                      }`}
                                    >
                                      {branch.leaves.length === 0 ? (
                                        <div className="py-3 text-center">
                                          <button
                                            type="button"
                                            onClick={() => openLeafFormModal(deck, branch, null)}
                                            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                            <span>Add Phrase</span>
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                                          {branch.leaves.map((leaf) => (
                                            <div
                                              key={leaf.id}
                                              className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2.5"
                                            >
                                              <span className="text-base leading-none mt-0.5 shrink-0">
                                                {leaf.icon || '💬'}
                                              </span>
                                              <div className="min-w-0 flex-1">
                                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                  {leaf.phrase}
                                                </p>
                                                {leaf.meaning && (
                                                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                                                    {leaf.meaning}
                                                  </p>
                                                )}
                                                {leaf.sampleExamples[0]?.sentence && (
                                                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                                                    {leaf.sampleExamples[0].sentence}
                                                  </p>
                                                )}
                                              </div>
                                              <div className="flex items-center gap-0.5 shrink-0">
                                                {speechAvailable && (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      speakEnglish(
                                                        leaf.sampleExamples[0]?.sentence ||
                                                          leaf.phrase
                                                      )
                                                    }
                                                    title="Listen"
                                                    className="w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                                                  >
                                                    <Volume2 className="w-3.5 h-3.5" />
                                                  </button>
                                                )}
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    openLeafFormModal(deck, branch, leaf)
                                                  }
                                                  title="Edit phrase"
                                                  aria-label={`Edit ${leaf.phrase}`}
                                                  className="w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                                                >
                                                  <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setModal({
                                                      type: 'leaf-delete',
                                                      deckId: deck.id,
                                                      leaf,
                                                    })
                                                  }
                                                  title="Delete phrase"
                                                  aria-label={`Delete ${leaf.phrase}`}
                                                  className="w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </AccordionCard>
                );
              })}
            </div>

            {/* Frames (moved into Mindmaps DB, mirrors Chunk Bank in Tracks DB) */}
            <AccordionCard
              title="Frames"
              meta={<span className="tabular-nums">{globalFrames.length} items</span>}
              isOpen={openSection === 'frames'}
              onToggle={() => toggleSection('frames')}
            >
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {FRAME_CATEGORY_TABS.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFrameCategoryFilter(tab.id)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          frameCategoryFilter === tab.id
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => openFrameFormModal(null)}
                    className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Frame</span>
                  </button>
                </div>

                {filteredFrames.length === 0 ? (
                  <div className="py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center">
                    <button
                      type="button"
                      onClick={() => openFrameFormModal(null)}
                      className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Frame</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {filteredFrames.map((frame) => (
                      <div
                        key={frame.id}
                        className="flex items-start justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {frame.text}
                          </p>
                          {(frame.meaning || frame.contextTag) && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {[frame.meaning, frame.contextTag].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {speechAvailable && (
                            <button
                              type="button"
                              onClick={() => speakEnglish(frame.text)}
                              title="Listen"
                              className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openFrameFormModal(frame)}
                            title="Edit frame"
                            className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'frame-delete', frame })}
                            title="Delete frame"
                            className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </AccordionCard>
          </div>
        )}
      </div>

      {/* ================= MODALS (Synced Settings-style Sheet) ================= */}

      {/* 1. Create / Edit Track */}
      {modal?.type === 'track-form' && (
        <SheetModal title={modal.track ? 'Edit Track' : 'New Track'} onClose={dismissModalImmediately} closeRef={sheetCloseRef}>
          <form onSubmit={(e) => void handleTrackFormSubmit(e)}>
            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={trackName}
                  onChange={(e) => setTrackName(e.target.value)}
                  placeholder="Track name..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <input
                  type="text"
                  value={trackDesc}
                  onChange={(e) => setTrackDesc(e.target.value)}
                  placeholder="Optional..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!trackName.trim() || isSubmitting}
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                {modal.track ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{modal.track ? 'Save' : 'Create'}</span>
              </button>
            </div>
          </form>
        </SheetModal>
      )}

      {/* 2. Delete Track */}
      {modal?.type === 'track-delete' && (
        <SheetModal title="Delete Track" subtitle={modal.track.name} onClose={dismissModalImmediately} closeRef={sheetCloseRef}>
          <div className="p-5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete <span className="font-bold text-slate-900 dark:text-white">{modal.track.name}</span> (
              {modal.track.acts.length} actions ·{' '}
              {modal.track.acts.reduce((s, a) => s + a.cards.length, 0)} cards)?
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeModal}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleTrackDeleteConfirm()}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </SheetModal>
      )}

      {/* 3. Create / Edit Action */}
      {modal?.type === 'act-form' && (
        <SheetModal
          title={modal.act ? 'Edit Action' : 'New Action'}
          subtitle={modal.trackName}
          onClose={dismissModalImmediately} closeRef={sheetCloseRef}
        >
          <form onSubmit={(e) => void handleActFormSubmit(e)}>
            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Icon &amp; Title
                </label>
                <div className="grid grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={actForm.icon}
                    onChange={(e) => setActForm((p) => ({ ...p, icon: e.target.value }))}
                    placeholder="🎯"
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <input
                    type="text"
                    required
                    autoFocus
                    value={actForm.title}
                    onChange={(e) => setActForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Action title..."
                    className="col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Color
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {ACT_COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setActForm((p) => ({ ...p, colorTheme: opt.id }))}
                      className={`h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        actForm.colorTheme === opt.id
                          ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Visual
                </label>
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <MnemonicVisual
                    imageUrl={actForm.illustrationSvg}
                    intentTag={actForm.title || 'Action'}
                    colorTheme={actForm.colorTheme}
                    alt="Preview"
                    size="sm"
                  />
                  <select
                    aria-label="Visual preset"
                    value={
                      actForm.illustrationSvg.startsWith('preset:')
                        ? actForm.illustrationSvg.slice('preset:'.length)
                        : ''
                    }
                    onChange={(e) => {
                      if (e.target.value) {
                        setActForm((p) => ({ ...p, illustrationSvg: `preset:${e.target.value}` }));
                      }
                    }}
                    className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
                  >
                    {MNEMONIC_PRESET_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!actForm.title.trim() || isSubmitting}
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                {modal.act ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{modal.act ? 'Save' : 'Add'}</span>
              </button>
            </div>
          </form>
        </SheetModal>
      )}

      {/* 4. Delete Action */}
      {modal?.type === 'act-delete' && (
        <SheetModal
          title="Delete Action"
          subtitle={`${modal.act.icon} ${modal.act.title}`}
          onClose={dismissModalImmediately} closeRef={sheetCloseRef}
        >
          <div className="p-5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete <span className="font-bold text-slate-900 dark:text-white">{modal.act.title}</span> (
              {modal.act.cards.length} cards)?
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeModal}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleActDeleteConfirm()}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </SheetModal>
      )}

      {/* 5. Create / Edit Card */}
      {modal?.type === 'card-form' && (
        <SheetModal
          title={modal.card ? 'Edit Card' : 'New Card'}
          subtitle={`${modal.trackName} · ${modal.act.icon} ${modal.act.title}`}
          maxWidthClass="md:max-w-lg"
          onClose={dismissModalImmediately} closeRef={sheetCloseRef}
        >
          <form onSubmit={(e) => void handleCardFormSubmit(e)}>
            <div className="p-5 space-y-4 max-h-[72dvh] overflow-y-auto chunk-scroll">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Icon &amp; Intent
                </label>
                <div className="grid grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={cardForm.icon}
                    onChange={(e) => setCardForm((p) => ({ ...p, icon: e.target.value }))}
                    placeholder="💡"
                    className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <input
                    type="text"
                    value={cardForm.intentTag}
                    onChange={(e) => setCardForm((p) => ({ ...p, intentTag: e.target.value }))}
                    placeholder="Intent..."
                    className="col-span-3 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Template
                </label>
                <textarea
                  rows={2}
                  required
                  value={cardForm.fullTemplate}
                  onChange={(e) => setCardForm((p) => ({ ...p, fullTemplate: e.target.value }))}
                  placeholder="[X], [Y], [Z]..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Chunks
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={cardForm.openerText}
                    onChange={(e) => setCardForm((p) => ({ ...p, openerText: e.target.value }))}
                    placeholder="Opener"
                    className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <input
                    type="text"
                    value={cardForm.coreText}
                    onChange={(e) => setCardForm((p) => ({ ...p, coreText: e.target.value }))}
                    placeholder="Core"
                    className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <input
                    type="text"
                    value={cardForm.closerText}
                    onChange={(e) => setCardForm((p) => ({ ...p, closerText: e.target.value }))}
                    placeholder="Closer"
                    className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Example
                </label>
                <textarea
                  rows={2}
                  value={cardForm.exampleAcademic}
                  onChange={(e) =>
                    setCardForm((p) => ({ ...p, exampleAcademic: e.target.value }))
                  }
                  placeholder="Example..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Visual
                </label>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-3">
                    <MnemonicVisual
                      imageUrl={cardForm.imageUrl}
                      intentTag={cardForm.intentTag}
                      colorTheme={modal.act.colorTheme as ActColorTheme}
                      alt="Preview"
                      size="sm"
                    />
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="SVG preset"
                          value={
                            cardForm.imageUrl.startsWith('preset:')
                              ? cardForm.imageUrl.slice('preset:'.length)
                              : ''
                          }
                          onChange={(e) => {
                            if (e.target.value) {
                              setCardForm((p) => ({ ...p, imageUrl: `preset:${e.target.value}` }));
                            }
                          }}
                          className="flex-1 min-w-[140px] h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
                        >
                          <option value="">-- Preset --</option>
                          {MNEMONIC_PRESET_OPTIONS.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <label className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer whitespace-nowrap">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>{isUploadingImage ? 'Uploading...' : 'Upload'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={handleCardImageUpload}
                            className="hidden"
                          />
                        </label>
                      </div>

                      <input
                        type="text"
                        value={cardForm.imageUrl}
                        onChange={(e) => setCardForm((p) => ({ ...p, imageUrl: e.target.value }))}
                        placeholder="Image URL..."
                        className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-300"
                      />
                      {uploadError && (
                        <p className="text-xs text-rose-600 dark:text-rose-400">{uploadError}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!cardForm.fullTemplate.trim() || isSubmitting}
                className="h-9 inline-flex items-center justify-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                {modal.card ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{modal.card ? 'Save' : 'Add'}</span>
              </button>
            </div>
          </form>
        </SheetModal>
      )}

      {/* 6. Delete Card */}
      {modal?.type === 'card-delete' && (
        <SheetModal
          title="Delete Card"
          subtitle={`${modal.card.icon} ${modal.card.intentTag}`}
          onClose={dismissModalImmediately} closeRef={sheetCloseRef}
        >
          <div className="p-5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
              {modal.card.fullTemplate}
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeModal}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleCardDeleteConfirm()}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </SheetModal>
      )}

      {/* 7. Import Tracks JSON */}
      {modal?.type === 'track-import' && (
        <SheetModal title="Import Tracks" maxWidthClass="md:max-w-lg" onClose={dismissModalImmediately} closeRef={sheetCloseRef}>
          <form onSubmit={(e) => void handleRunImport(e)}>
            <div className="p-5 space-y-3">
              <textarea
                rows={6}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Paste JSON..."
                className="w-full min-h-[140px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-y"
              />

              <div className="flex flex-wrap items-center gap-2">
                <label className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>File</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFileSelect}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void handlePastePresentation()}
                  className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Paste</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImportText(SAMPLE_TRACK_JSON_TEMPLATE)}
                  className="h-8 px-2.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                >
                  Sample
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void copyTextToClipboard(TRACK_GENERATOR_PROMPT).then((ok) => {
                      if (ok) markCopied('track-prompt', 'Track Prompt');
                      else onNotify?.('Copy failed on this device.', 'error');
                    });
                  }}
                  className="h-8 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {copiedKey === 'track-prompt' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === 'track-prompt' ? 'Copied' : 'Prompt'}</span>
                </button>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!importText.trim() || isSubmitting}
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Importing...' : 'Import'}</span>
              </button>
            </div>
          </form>
        </SheetModal>
      )}

      {/* 8. Create / Edit Deck */}
      {modal?.type === 'deck-form' && (
        <SheetModal title={modal.deck ? 'Edit Deck' : 'New Deck'} onClose={dismissModalImmediately} closeRef={sheetCloseRef}>
          <form onSubmit={(e) => void handleDeckFormSubmit(e)}>
            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Word
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={deckWord}
                  onChange={(e) => setDeckWord(e.target.value)}
                  placeholder="e.g., TAKE"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={deckSubtitle}
                  onChange={(e) => setDeckSubtitle(e.target.value)}
                  placeholder="Optional..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!deckWord.trim() || isSubmitting}
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                {modal.deck ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{modal.deck ? 'Save' : 'Create'}</span>
              </button>
            </div>
          </form>
        </SheetModal>
      )}

      {/* 9. Delete Deck */}
      {modal?.type === 'deck-delete' && (
        <SheetModal title="Delete Deck" subtitle={modal.deck.word} onClose={dismissModalImmediately} closeRef={sheetCloseRef}>
          <div className="p-5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete <span className="font-bold text-slate-900 dark:text-white">{modal.deck.word}</span> (
              {modal.deck.branches.length} branches ·{' '}
              {modal.deck.branches.reduce((s, b) => s + b.leaves.length, 0)} phrases)?
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeModal}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDeckDeleteConfirm}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </SheetModal>
      )}

      {/* 10. Create / Edit Branch */}
      {modal?.type === 'branch-form' && (
        <SheetModal
          title={modal.branch ? 'Edit Branch' : 'New Branch'}
          subtitle={modal.deckWord}
          onClose={dismissModalImmediately} closeRef={sheetCloseRef}
        >
          <form onSubmit={(e) => void handleBranchFormSubmit(e)}>
            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Title
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={branchForm.title}
                  onChange={(e) => setBranchForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Branch title..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Color
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {BRANCH_COLOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBranchForm((p) => ({ ...p, color: opt.id }))}
                      className={`h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        branchForm.color === opt.id
                          ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!branchForm.title.trim() || isSubmitting}
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                {modal.branch ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{modal.branch ? 'Save' : 'Add'}</span>
              </button>
            </div>
          </form>
        </SheetModal>
      )}

      {/* 11. Delete Branch */}
      {modal?.type === 'branch-delete' && (
        <SheetModal title="Delete Branch" subtitle={modal.branch.title} onClose={dismissModalImmediately} closeRef={sheetCloseRef}>
          <div className="p-5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete <span className="font-bold text-slate-900 dark:text-white">{modal.branch.title}</span> (
              {modal.branch.leaves.length} phrases)?
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeModal}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleBranchDeleteConfirm()}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </SheetModal>
      )}

      {/* 12. Create / Edit Phrase (Leaf) */}
      {modal?.type === 'leaf-form' && (
        <SheetModal
          title={modal.leaf ? 'Edit Phrase' : 'New Phrase'}
          subtitle={`${modal.deck.word} · ${modal.branch.title}`}
          maxWidthClass="md:max-w-lg"
          onClose={dismissModalImmediately} closeRef={sheetCloseRef}
        >
          <form onSubmit={(e) => void handleLeafFormSubmit(e)}>
            <div className="p-5 space-y-4 max-h-[72dvh] overflow-y-auto chunk-scroll">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Icon &amp; Phrase
                </label>
                <div className="grid grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={leafForm.icon}
                    onChange={(e) => setLeafForm((p) => ({ ...p, icon: e.target.value }))}
                    placeholder="💬"
                    className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <input
                    type="text"
                    required
                    autoFocus
                    value={leafForm.phrase}
                    onChange={(e) => setLeafForm((p) => ({ ...p, phrase: e.target.value }))}
                    placeholder="Phrase..."
                    className="col-span-3 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Meaning
                </label>
                <input
                  type="text"
                  value={leafForm.meaning}
                  onChange={(e) => setLeafForm((p) => ({ ...p, meaning: e.target.value }))}
                  placeholder="Meaning..."
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Example
                </label>
                <textarea
                  rows={2}
                  value={leafForm.sampleSentence}
                  onChange={(e) => setLeafForm((p) => ({ ...p, sampleSentence: e.target.value }))}
                  placeholder="Example sentence..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Note
                </label>
                <input
                  type="text"
                  value={leafForm.note}
                  onChange={(e) => setLeafForm((p) => ({ ...p, note: e.target.value }))}
                  placeholder="Optional..."
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!leafForm.phrase.trim() || isSubmitting}
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                {modal.leaf ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{modal.leaf ? 'Save' : 'Add'}</span>
              </button>
            </div>
          </form>
        </SheetModal>
      )}

      {/* 13. Delete Phrase */}
      {modal?.type === 'leaf-delete' && (
        <SheetModal
          title="Delete Phrase"
          subtitle={`${modal.leaf.icon || '💬'} ${modal.leaf.phrase}`}
          onClose={dismissModalImmediately} closeRef={sheetCloseRef}
        >
          <div className="p-5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete <span className="font-bold text-slate-900 dark:text-white">{modal.leaf.phrase}</span>?
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeModal}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleLeafDeleteConfirm()}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </SheetModal>
      )}

      {/* 14. Create / Edit Frame */}
      {modal?.type === 'frame-form' && (
        <SheetModal title={modal.frame ? 'Edit Frame' : 'New Frame'} onClose={dismissModalImmediately} closeRef={sheetCloseRef}>
          <form onSubmit={(e) => void handleFrameFormSubmit(e)}>
            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {FRAME_CATEGORY_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFrameForm((p) => ({ ...p, category: tab.id }))}
                      className={`h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        frameForm.category === tab.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Text
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={frameForm.text}
                  onChange={(e) => setFrameForm((p) => ({ ...p, text: e.target.value }))}
                  placeholder="Frame text..."
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Meaning
                  </label>
                  <input
                    type="text"
                    value={frameForm.meaning}
                    onChange={(e) => setFrameForm((p) => ({ ...p, meaning: e.target.value }))}
                    placeholder="Optional..."
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tag
                  </label>
                  <input
                    type="text"
                    value={frameForm.contextTag}
                    onChange={(e) => setFrameForm((p) => ({ ...p, contextTag: e.target.value }))}
                    placeholder="Optional..."
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!frameForm.text.trim() || isSubmitting}
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                {modal.frame ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{modal.frame ? 'Save' : 'Add'}</span>
              </button>
            </div>
          </form>
        </SheetModal>
      )}

      {/* 15. Delete Frame */}
      {modal?.type === 'frame-delete' && (
        <SheetModal title="Delete Frame" onClose={dismissModalImmediately} closeRef={sheetCloseRef}>
          <div className="p-5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete <span className="font-bold text-slate-900 dark:text-white">{modal.frame.text}</span>?
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeModal}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void handleFrameDeleteConfirm()}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </SheetModal>
      )}
    </div>
  );
};
