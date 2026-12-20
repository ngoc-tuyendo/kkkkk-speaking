import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dices,
  HelpCircle,
  Layers,
  Mic,
  Pencil,
  PenLine,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  BRANCH_PALETTES,
  ChunkSegment,
  CoreAxis,
  FormulaType,
  GlobalFrame,
  LeafItem,
  MindmapBranch,
} from '../types/kkkkk';
import type { ExampleInputPayload } from '../utils/api';
import {
  buildProgressiveHint,
  buildQuizQuestionsForLeaf,
  checkFillBlankAnswer,
  getPhraseConjugationOptions,
  QuizCheckResult,
  splitSentenceWithTarget,
} from '../utils/quiz';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';
import { useIosSheetMotion } from '../hooks/useIosSheetMotion';
import { ChunkColorLegend, ChunkSegmentView } from './ChunkSegmentView';
import { FrameQuickPicker } from './FrameQuickPicker';
import { VoiceCoachWidget } from './VoiceCoachWidget';

interface PracticeDrawerProps {
  branch: MindmapBranch;
  leaf: LeafItem;
  coreAxes: CoreAxis[];
  globalFrames: GlobalFrame[];
  onClose: () => void;
  onNavigateLeaf: (direction: 'prev' | 'next') => void;
  onEditLeaf: () => void;
  onAddUserExample: (branchId: string, leafId: string, payload: ExampleInputPayload) => void;
  onUpdateUserExample: (
    branchId: string,
    leafId: string,
    exampleId: string,
    payload: ExampleInputPayload
  ) => void;
  onDeleteUserExample: (branchId: string, leafId: string, exampleId: string) => void;
  onMarkQuizPassed: (branchId: string, leafId: string) => void;
  onOpenSettings?: () => void;
}

function joinSentenceFromSegments(segments: ChunkSegment[]): string {
  let result = '';
  for (const seg of segments) {
    const trimmed = seg.text.trim();
    if (!trimmed) continue;
    if (!result) {
      result = trimmed;
    } else if (/^[,.;!?]/.test(trimmed)) {
      result += trimmed;
    } else {
      result += ` ${trimmed}`;
    }
  }
  return result.replace(/\s+([,.;!?])/g, '$1').trim();
}

export const PracticeDrawer: React.FC<PracticeDrawerProps> = ({
  branch,
  leaf,
  coreAxes,
  globalFrames,
  onClose,
  onNavigateLeaf,
  onEditLeaf,
  onAddUserExample,
  onUpdateUserExample,
  onDeleteUserExample,
  onMarkQuizPassed,
  onOpenSettings,
}) => {
  const palette = BRANCH_PALETTES[branch.color];
  const axis = coreAxes.find((a) => a.id === leaf.axisId);

  const [activeTab, setActiveTab] = useState<'examples' | 'speak' | 'quiz'>('examples');
  const [speakTargetIdx, setSpeakTargetIdx] = useState<number>(0);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const speechAvailable = isSpeechSupported();

  // Frame buckets from SQLite global_frames
  const fixedFrames = useMemo(
    () => globalFrames.filter((f) => f.category === 'fixed_opener'),
    [globalFrames]
  );
  const semiFixedFrames = useMemo(
    () => globalFrames.filter((f) => f.category === 'semi_fixed_opener'),
    [globalFrames]
  );
  const closerFrames = useMemo(
    () => globalFrames.filter((f) => f.category === 'closer'),
    [globalFrames]
  );
  const allOpenerFrames = useMemo(
    () => [...fixedFrames, ...semiFixedFrames],
    [fixedFrames, semiFixedFrames]
  );

  // Core conjugation options
  const conjugation = useMemo(() => getPhraseConjugationOptions(leaf.phrase), [leaf.phrase]);

  // Tab 1: 3-Mode Composer state
  const [composeMode, setComposeMode] = useState<FormulaType>('free');
  const [selectedFixedId, setSelectedFixedId] = useState<string>('');
  const [selectedSemiId, setSelectedSemiId] = useState<string>('');
  const [selectedSandwichOpenerId, setSelectedSandwichOpenerId] = useState<string>('');
  const [selectedCloserId, setSelectedCloserId] = useState<string>('');
  const [coreForm, setCoreForm] = useState<string>(conjugation.options[0] ?? leaf.phrase);
  const [beforeCoreText, setBeforeCoreText] = useState<string>('');
  const [afterCoreText, setAfterCoreText] = useState<string>('');

  // Freeform & inline edit states
  const [draftText, setDraftText] = useState('');
  const [editingExampleId, setEditingExampleId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Tab 2: Fill-in-the-blank state
  const quizQuestions = useMemo(() => buildQuizQuestionsForLeaf(leaf), [leaf]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answerInput, setAnswerInput] = useState('');
  const [quizResult, setQuizResult] = useState<QuizCheckResult | null>(null);
  const [hintLevel, setHintLevel] = useState(0);
  const quizInputRef = useRef<HTMLInputElement>(null);

  // Initialize default frame selections when frames arrive
  useEffect(() => {
    if (!selectedFixedId && fixedFrames[0]) setSelectedFixedId(fixedFrames[0].id);
    if (!selectedSemiId && semiFixedFrames[0]) setSelectedSemiId(semiFixedFrames[0].id);
    if (!selectedSandwichOpenerId && allOpenerFrames[0]) {
      setSelectedSandwichOpenerId(allOpenerFrames[0].id);
    }
    if (!selectedCloserId && closerFrames[0]) setSelectedCloserId(closerFrames[0].id);
  }, [
    fixedFrames,
    semiFixedFrames,
    allOpenerFrames,
    closerFrames,
    selectedFixedId,
    selectedSemiId,
    selectedSandwichOpenerId,
    selectedCloserId,
  ]);

  // Reset per-leaf transient state when switching leaf
  useEffect(() => {
    stopSpeaking();
    setSpeakingKey(null);
    setDraftText('');
    setEditingExampleId(null);
    setEditingText('');
    setCoreForm(conjugation.options[0] ?? leaf.phrase);
    setBeforeCoreText('');
    setAfterCoreText('');
    setQuestionIndex(0);
    setAnswerInput('');
    setQuizResult(null);
    setHintLevel(0);
    setSpeakTargetIdx(0);
  }, [leaf.id, leaf.phrase, conjugation.options]);

  const speakTargets = useMemo(() => {
    const items: { id: string; label: string; text: string }[] = [];
    leaf.sampleExamples.forEach((s, idx) => {
      if (s.sentence.trim()) {
        items.push({
          id: `sample-${idx}`,
          label: leaf.sampleExamples.length > 1 ? `Sample ${idx + 1}` : 'Sample',
          text: s.sentence.trim(),
        });
      }
    });
    leaf.userExamples.forEach((u, idx) => {
      if (u.text.trim()) {
        items.push({
          id: `user-${u.id}`,
          label: leaf.userExamples.length > 1 ? `Note ${idx + 1}` : 'My Note',
          text: u.text.trim(),
        });
      }
    });
    items.push({
      id: 'free-phrase',
      label: 'Free',
      text: '',
    });
    return items;
  }, [leaf.sampleExamples, leaf.userExamples]);

  const activeSpeakTarget =
    speakTargets[Math.min(speakTargetIdx, Math.max(0, speakTargets.length - 1))] ??
    speakTargets[0];

  useEffect(() => {
    if (questionIndex >= quizQuestions.length && quizQuestions.length > 0) {
      setQuestionIndex(0);
      setAnswerInput('');
      setQuizResult(null);
      setHintLevel(0);
    }
  }, [quizQuestions.length, questionIndex]);

  const { sheetRef, backdropRef, requestClose, sheetClassName, backdropClassName } =
    useIosSheetMotion<HTMLElement, HTMLDivElement>({
      onClose,
      variant: 'drawer',
    });

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const handleSpeak = (key: string, text: string) => {
    if (speakingKey === key) {
      stopSpeaking();
      setSpeakingKey(null);
      return;
    }
    speakEnglish(text, {
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey((prev) => (prev === key ? null : prev)),
      onError: () => setSpeakingKey(null),
    });
  };

  // Roll random frames with Dice button
  const handleRollDice = () => {
    if (composeMode === 'opener_core') {
      if (fixedFrames.length > 0) {
        const nextFixed = fixedFrames[Math.floor(Math.random() * fixedFrames.length)];
        setSelectedFixedId(nextFixed.id);
      }
      if (semiFixedFrames.length > 0) {
        const nextSemi = semiFixedFrames[Math.floor(Math.random() * semiFixedFrames.length)];
        setSelectedSemiId(nextSemi.id);
      }
    } else if (composeMode === 'sandwich') {
      if (allOpenerFrames.length > 0) {
        const nextOpener = allOpenerFrames[Math.floor(Math.random() * allOpenerFrames.length)];
        setSelectedSandwichOpenerId(nextOpener.id);
      }
      if (closerFrames.length > 0) {
        const nextCloser = closerFrames[Math.floor(Math.random() * closerFrames.length)];
        setSelectedCloserId(nextCloser.id);
      }
    }
  };

  // Build live 3-layer segments for Mở đà / Kẹp lõi preview and saving
  const assembledLego = useMemo(() => {
    const segs: ChunkSegment[] = [];
    const cleanBefore = beforeCoreText.trim();
    const cleanCore = coreForm.trim() || leaf.phrase;
    const cleanAfter = afterCoreText.trim();

    if (composeMode === 'opener_core') {
      const fixed = fixedFrames.find((f) => f.id === selectedFixedId);
      const semi = semiFixedFrames.find((f) => f.id === selectedSemiId);
      if (fixed) segs.push({ type: 'fixed', text: fixed.text });
      if (semi) segs.push({ type: 'semi-fixed', text: semi.text });
      if (cleanBefore) segs.push({ type: 'text', text: cleanBefore });
      segs.push({ type: 'core', text: cleanCore });
      if (cleanAfter) {
        const punctuated = /[.!?]$/.test(cleanAfter) ? cleanAfter : `${cleanAfter}.`;
        segs.push({ type: 'text', text: punctuated });
      }
      return {
        segments: segs,
        sentence: joinSentenceFromSegments(segs),
        openerFrameId: fixed?.id ?? null,
        middleFrameId: semi?.id ?? null,
        closerFrameId: null,
      };
    }

    if (composeMode === 'sandwich') {
      const opener = allOpenerFrames.find((f) => f.id === selectedSandwichOpenerId);
      const closer = closerFrames.find((f) => f.id === selectedCloserId);
      if (opener) {
        segs.push({
          type: opener.category === 'fixed_opener' ? 'fixed' : 'semi-fixed',
          text: opener.text,
        });
      }
      if (cleanBefore) segs.push({ type: 'text', text: cleanBefore });
      segs.push({ type: 'core', text: cleanCore });
      if (cleanAfter) segs.push({ type: 'text', text: cleanAfter });
      if (closer) segs.push({ type: 'closer', text: closer.text });
      return {
        segments: segs,
        sentence: joinSentenceFromSegments(segs),
        openerFrameId: opener?.id ?? null,
        middleFrameId: null,
        closerFrameId: closer?.id ?? null,
      };
    }

    return null;
  }, [
    composeMode,
    fixedFrames,
    semiFixedFrames,
    allOpenerFrames,
    closerFrames,
    selectedFixedId,
    selectedSemiId,
    selectedSandwichOpenerId,
    selectedCloserId,
    beforeCoreText,
    coreForm,
    afterCoreText,
    leaf.phrase,
  ]);

  const handleSaveLegoExample = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assembledLego || !assembledLego.sentence.trim()) return;
    onAddUserExample(branch.id, leaf.id, {
      text: assembledLego.sentence,
      formulaType: composeMode,
      openerFrameId: assembledLego.openerFrameId,
      middleFrameId: assembledLego.middleFrameId,
      closerFrameId: assembledLego.closerFrameId,
      segments: assembledLego.segments,
    });
    setAfterCoreText('');
  };

  const insertSnippetAtCursor = (snippet: string, position: 'start' | 'mid' | 'end' = 'mid') => {
    const el = textareaRef.current;
    if (!el) {
      setDraftText((prev) => (position === 'start' ? `${snippet}${prev}` : `${prev}${snippet}`));
      return;
    }

    const start = el.selectionStart ?? draftText.length;
    const end = el.selectionEnd ?? draftText.length;

    let nextValue: string;
    let nextCursor: number;

    if (position === 'start' && start === 0 && end === 0) {
      nextValue = `${snippet}${draftText}`;
      nextCursor = snippet.length;
    } else if (position === 'end' && start === draftText.length) {
      const trimmedEnd = draftText.replace(/[.?!\s]+$/, '');
      const prefix = trimmedEnd.length > 0 ? trimmedEnd : '';
      nextValue = `${prefix}${snippet}`;
      nextCursor = nextValue.length;
    } else {
      const before = draftText.slice(0, start);
      const after = draftText.slice(end);
      const needsLeadingSpace =
        before.length > 0 && !before.endsWith(' ') && !snippet.startsWith(' ');
      const inserted = `${needsLeadingSpace ? ' ' : ''}${snippet}`;
      nextValue = `${before}${inserted}${after}`;
      nextCursor = start + inserted.length;
    }

    setDraftText(nextValue);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleInsertFrameInFree = (frame: GlobalFrame) => {
    const raw = frame.text.trim();
    if (!raw) return;

    if (frame.category !== 'closer') {
      insertSnippetAtCursor(`${raw} `, 'start');
      return;
    }

    const el = textareaRef.current;
    const start = el?.selectionStart ?? draftText.length;
    const end = el?.selectionEnd ?? draftText.length;
    const isAtEnd = start === draftText.length && end === draftText.length;

    if (!isAtEnd) {
      const startsWithPunct = /^[,.;!?]/.test(raw);
      insertSnippetAtCursor(startsWithPunct ? raw : ` ${raw}`, 'mid');
      return;
    }

    const trimmed = draftText.trimEnd();
    let nextValue: string;

    if (!trimmed) {
      nextValue = raw.replace(/^,\s*/, '');
    } else if (/^[,.;!?]/.test(raw)) {
      const base = trimmed.replace(/[.?!\s]+$/, '');
      nextValue = `${base}${raw}`;
    } else if (/^[A-Z]/.test(raw)) {
      const sep = /[.!?]$/.test(trimmed) ? ' ' : '. ';
      nextValue = `${trimmed}${sep}${raw}`;
    } else {
      const base = trimmed.replace(/[.?!\s]+$/, '');
      nextValue = `${base} ${raw}`;
    }

    setDraftText(nextValue);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(nextValue.length, nextValue.length);
    });
  };

  const handleSaveFreeExample = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = draftText.trim();
    if (!cleaned) return;
    onAddUserExample(branch.id, leaf.id, {
      text: cleaned,
      formulaType: 'free',
      segments: null,
    });
    setDraftText('');
  };

  const handleSaveEditedExample = (exampleId: string) => {
    const cleaned = editingText.trim();
    if (!cleaned) return;
    onUpdateUserExample(branch.id, leaf.id, exampleId, {
      text: cleaned,
      formulaType: 'free',
      segments: null,
    });
    setEditingExampleId(null);
    setEditingText('');
  };

  const currentQuestion = quizQuestions[questionIndex] ?? null;

  const handleCheckQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQuestion) return;
    const result = checkFillBlankAnswer(answerInput, currentQuestion.target, leaf.phrase);
    setQuizResult(result);
    if (result.isCorrect) {
      onMarkQuizPassed(branch.id, leaf.id);
    }
  };

  const handleSwitchQuestion = (nextIdx: number) => {
    setQuestionIndex(nextIdx);
    setAnswerInput('');
    setQuizResult(null);
    setHintLevel(0);
    requestAnimationFrame(() => quizInputRef.current?.focus());
  };

  const handleResetQuiz = () => {
    setAnswerInput('');
    setQuizResult(null);
    setHintLevel(0);
    requestAnimationFrame(() => quizInputRef.current?.focus());
  };

  return (
    <>
      <div
        ref={backdropRef}
        onClick={requestClose}
        className={`fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-40 lg:hidden ${backdropClassName}`}
        aria-hidden="true"
      />

      <aside
        ref={sheetRef}
        aria-label={`Practice ${leaf.phrase}`}
        className={`fixed inset-x-0 bottom-0 max-h-[88dvh] rounded-t-3xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:rounded-none lg:static w-full md:max-w-[480px] lg:w-[456px] xl:w-[480px] shrink-0 bg-white dark:bg-slate-900 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 shadow-2xl lg:shadow-none flex flex-col md:h-full z-50 pb-safe overflow-hidden ${sheetClassName}`}
      >
        {/* Mobile iOS Drag Handle Affordance */}
        <div
          data-sheet-handle="true"
          onClick={requestClose}
          className="md:hidden pt-3 pb-1.5 flex justify-center shrink-0 cursor-pointer touch-none"
          aria-hidden="true"
        >
          <span className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* Top Drawer Bar */}
        <div
          data-sheet-handle="true"
          className="flex items-center justify-between gap-3 px-5 py-2.5 md:py-3 border-b border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50/70 dark:bg-slate-900/90 touch-none md:touch-auto"
        >
          <div className="flex items-center gap-1.5 min-w-0 text-xs text-slate-600 dark:text-slate-400">
            <span className={`font-semibold truncate ${palette.accentText}`}>{branch.title}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateLeaf('prev')}
              title="Prev"
              className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateLeaf('next')}
              title="Next"
              className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onEditLeaf}
              title="Edit"
              className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Close"
              className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden chunk-scroll px-5 py-5 space-y-5">
          {/* SECTION 1: Core Info & Pronunciation */}
          <section className="space-y-3 min-w-0">
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shrink-0 ${palette.accentBg}`}
                aria-hidden="true"
              >
                {leaf.icon}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight min-w-0 break-words">
                    {leaf.phrase}
                  </h2>

                  <button
                    type="button"
                    disabled={!speechAvailable}
                    onClick={() => handleSpeak('phrase', leaf.phrase)}
                    title={speechAvailable ? 'Listen' : 'TTS unavailable'}
                    aria-label="Listen"
                    className={`w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg transition-all shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      speakingKey === 'phrase'
                        ? `${palette.badgeBg} ${palette.badgeText}`
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-[15px] font-semibold text-slate-700 dark:text-slate-200 mt-1">{leaf.meaning}</p>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {axis && (
                    <>
                      <span className={`font-medium ${BRANCH_PALETTES[axis.color].accentText}`}>
                        Axis {axis.label}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="tabular-nums">{leaf.userExamples.length} notes</span>
                  {leaf.quizPassed && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <Check className="w-3 h-3 stroke-[2.5]" />
                        Quiz passed
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {leaf.note && (
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 break-words overflow-hidden">
                <span className="font-semibold text-slate-800 dark:text-slate-100">Note: </span>
                {leaf.note}
              </div>
            )}
          </section>

          {/* SECTION 2: Native Sample Examples */}
          <section className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 min-w-0">
            <h3 className="text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Samples</span>
            </h3>

            {leaf.sampleExamples.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                No samples yet. Tap Edit to add.
              </p>
            ) : (
              <div className="space-y-2 min-w-0">
                {leaf.sampleExamples.map((sample, idx) => {
                  const split = splitSentenceWithTarget(sample.sentence, sample.blankTarget);
                  const audioId = `sample-${idx}`;
                  return (
                    <div
                      key={audioId}
                      className="flex items-start justify-between gap-2.5 p-3 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/75 dark:border-slate-700/80 overflow-hidden min-w-0"
                    >
                      <p className="min-w-0 flex-1 break-words text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200">
                        {split ? (
                          <>
                            {split.before}
                            <strong
                              className={`font-bold px-1 py-0.5 rounded ${palette.accentBg} ${palette.accentText}`}
                            >
                              {split.matched}
                            </strong>
                            {split.after}
                          </>
                        ) : (
                          sample.sentence
                        )}
                      </p>

                      {speechAvailable && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(audioId, sample.sentence)}
                          title="Listen"
                          className={`w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg shrink-0 transition-colors cursor-pointer ${
                            speakingKey === audioId
                              ? `${palette.badgeBg} ${palette.badgeText}`
                              : 'text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white'
                          }`}
                        >
                          <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* SECTION 3 & 4: Interactive Practice Tabs */}
          <section className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4 min-w-0">
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl min-w-0">
              <button
                type="button"
                onClick={() => setActiveTab('examples')}
                className={`h-9 md:h-8 min-w-0 flex items-center justify-center gap-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'examples'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <PenLine className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Practice</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('speak')}
                className={`h-9 md:h-8 min-w-0 flex items-center justify-center gap-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'speak'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Speak</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className={`h-9 md:h-8 min-w-0 flex items-center justify-center gap-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'quiz'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Quiz</span>
              </button>
            </div>

            {/* TAB 1: Lego 3-Block Composer + Freeform Personal Examples */}
            {activeTab === 'examples' && (
              <div key="drawer-examples" className="space-y-4 app-view-enter">
                {/* 3-Mode Formula Switcher */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                      <span>LEGO</span>
                    </span>
                    {composeMode !== 'free' && (
                      <button
                        type="button"
                        onClick={handleRollDice}
                        title="Random frames"
                        aria-label="Random frames"
                        className="w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-violet-600 dark:text-violet-400 transition-colors cursor-pointer"
                      >
                        <Dices className="w-4 h-4 md:w-3.5 md:h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 min-w-0">
                    <button
                      type="button"
                      onClick={() => setComposeMode('free')}
                      className={`h-8 md:h-7 min-w-0 px-1.5 rounded-lg text-xs md:text-[11.5px] font-semibold transition-all truncate cursor-pointer ${
                        composeMode === 'free'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Free
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposeMode('opener_core')}
                      className={`h-8 md:h-7 min-w-0 px-1.5 rounded-lg text-xs md:text-[11.5px] font-semibold transition-all truncate cursor-pointer ${
                        composeMode === 'opener_core'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Opener
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposeMode('sandwich')}
                      className={`h-8 md:h-7 min-w-0 px-1.5 rounded-lg text-xs md:text-[11.5px] font-semibold transition-all truncate cursor-pointer ${
                        composeMode === 'sandwich'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Sandwich
                    </button>
                  </div>
                </div>

                {/* LEGO MODES: Mở đà (Fixed + Semi-fixed + Core) & Kẹp lõi (Opener + Core + Closer) */}
                {composeMode !== 'free' && assembledLego && (
                  <form
                    key={composeMode}
                    onSubmit={handleSaveLegoExample}
                    className="space-y-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 overflow-hidden min-w-0 app-flip-reveal"
                  >
                    {composeMode === 'opener_core' ? (
                      <div className="grid grid-cols-1 gap-2.5 min-w-0">
                        <div className="min-w-0 w-full">
                          <label className="block text-[11px] font-semibold text-violet-700 dark:text-violet-300 mb-1">
                            1. Fixed
                          </label>
                          <select
                            value={selectedFixedId}
                            onChange={(e) => setSelectedFixedId(e.target.value)}
                            className="w-full max-w-full min-w-0 truncate px-3 py-2 rounded-lg border border-violet-200 dark:border-violet-800/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
                          >
                            {fixedFrames.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.text} — {f.meaning}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="min-w-0 w-full">
                          <label className="block text-[11px] font-semibold text-blue-700 dark:text-blue-300 mb-1">
                            2. Semi-fixed
                          </label>
                          <select
                            value={selectedSemiId}
                            onChange={(e) => setSelectedSemiId(e.target.value)}
                            className="w-full max-w-full min-w-0 truncate px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-800/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
                          >
                            {semiFixedFrames.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.text} — {f.meaning}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="min-w-0 w-full">
                        <label className="block text-[11px] font-semibold text-violet-700 dark:text-violet-300 mb-1">
                          1. Opener
                        </label>
                        <select
                          value={selectedSandwichOpenerId}
                          onChange={(e) => setSelectedSandwichOpenerId(e.target.value)}
                          className="w-full max-w-full min-w-0 truncate px-3 py-2 rounded-lg border border-violet-200 dark:border-violet-800/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
                        >
                          <optgroup label="Fixed Opener">
                            {fixedFrames.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.text} — {f.meaning}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Semi-fixed Opener">
                            {semiFixedFrames.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.text} — {f.meaning}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                    )}

                    {/* Before -> Core -> After (exact spoken sentence order) */}
                    <div className="space-y-2.5 min-w-0">
                      <div className="min-w-0 w-full">
                        <label
                          htmlFor="lego-before-core"
                          className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                        >
                          Before
                        </label>
                        <input
                          id="lego-before-core"
                          type="text"
                          value={beforeCoreText}
                          onChange={(e) => setBeforeCoreText(e.target.value)}
                          placeholder="e.g., I still haven't / we should"
                          className="w-full max-w-full min-w-0 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
                        />
                      </div>

                      {/* Locked Core Slot with Conjugation Helper (sandwiched between Before & After) */}
                      <div className="p-2.5 rounded-lg bg-orange-50/90 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800/80 space-y-2 overflow-hidden min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                          <span className="text-[11px] font-bold text-orange-900 dark:text-orange-200">
                            Core
                          </span>
                          <span className="text-xs font-medium text-orange-700 dark:text-orange-300 truncate max-w-full">
                            Tense: {conjugation.verbHint}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1 min-w-0">
                          {conjugation.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setCoreForm(opt)}
                              className={`max-w-full truncate px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                coreForm === opt
                                  ? 'bg-orange-600 text-white'
                                  : 'bg-white dark:bg-slate-900 text-orange-900 dark:text-orange-200 border border-orange-200 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-950/70'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>

                        <input
                          type="text"
                          value={coreForm}
                          onChange={(e) => setCoreForm(e.target.value)}
                          aria-label="Core form"
                          className="w-full max-w-full min-w-0 px-2.5 py-1.5 rounded-md border border-orange-300 dark:border-orange-800 bg-white dark:bg-slate-900 text-xs font-bold text-orange-950 dark:text-orange-100 focus:outline-none focus:ring-2 focus:ring-orange-400/30"
                        />
                      </div>

                      <div className="min-w-0 w-full">
                        <label
                          htmlFor="lego-after-core"
                          className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                        >
                          After
                        </label>
                        <input
                          id="lego-after-core"
                          type="text"
                          value={afterCoreText}
                          onChange={(e) => setAfterCoreText(e.target.value)}
                          placeholder="e.g., about my career this year"
                          className="w-full max-w-full min-w-0 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
                        />
                      </div>
                    </div>

                    {composeMode === 'sandwich' && (
                      <div className="min-w-0 w-full">
                        <label className="block text-[11px] font-semibold text-teal-700 dark:text-teal-300 mb-1">
                          Closer
                        </label>
                        <select
                          value={selectedCloserId}
                          onChange={(e) => setSelectedCloserId(e.target.value)}
                          className="w-full max-w-full min-w-0 truncate px-3 py-2 rounded-lg border border-teal-200 dark:border-teal-800/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/25"
                        >
                          {closerFrames.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.text} — {f.meaning}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Live 3-Layer Colored Preview */}
                    <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2 overflow-hidden min-w-0">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400 truncate">
                          Preview (/)
                        </span>
                        {speechAvailable && assembledLego.sentence && (
                          <button
                            type="button"
                            onClick={() => handleSpeak('lego-preview', assembledLego.sentence)}
                            title="Listen"
                            aria-label="Listen"
                            className={`w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                              speakingKey === 'lego-preview'
                                ? `${palette.badgeBg} ${palette.badgeText}`
                                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                          </button>
                        )}
                      </div>
                      <ChunkSegmentView segments={assembledLego.segments} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 min-w-0">
                      <ChunkColorLegend />
                      <button
                        type="submit"
                        disabled={!assembledLego.sentence.trim()}
                        className="ml-auto h-10 md:h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* FREEFORM MODE (Original Experience Preserved) */}
                {composeMode === 'free' && (
                  <form key="free" onSubmit={handleSaveFreeExample} className="space-y-2.5 min-w-0 app-flip-reveal">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 min-w-0">
                        <label
                          htmlFor="personal-example-input"
                          className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Free write
                        </label>
                        <button
                          type="button"
                          onClick={() => insertSnippetAtCursor(`${leaf.phrase} `, 'mid')}
                          className={`max-w-full truncate text-[11px] font-semibold hover:underline cursor-pointer ${palette.accentText}`}
                        >
                          + &quot;{leaf.phrase}&quot;
                        </button>
                      </div>

                      <textarea
                        id="personal-example-input"
                        ref={textareaRef}
                        rows={3}
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                            handleSaveFreeExample();
                          }
                        }}
                        placeholder={`e.g., To be honest, I need to ${leaf.phrase}...`}
                        className="w-full max-w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 resize-none leading-relaxed"
                      />
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                        Frames ({globalFrames.length})
                      </span>
                      <FrameQuickPicker
                        frames={globalFrames}
                        onSelectFrame={handleInsertFrameInFree}
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={!draftText.trim()}
                        className="h-10 md:h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Unified Saved Personal Examples List (both legacy free & 3-layer Lego examples) */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Saved ({leaf.userExamples.length})
                    </h4>
                  </div>

                  {leaf.userExamples.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      No notes yet. Build a LEGO sentence or write freeform above.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {leaf.userExamples.map((ex) => {
                        const isEditing = editingExampleId === ex.id;
                        const audioId = `user-${ex.id}`;
                        const formulaLabel =
                          ex.formulaType === 'opener_core'
                            ? 'Opener'
                            : ex.formulaType === 'sandwich'
                              ? 'Sandwich'
                              : null;

                        return (
                          <div
                            key={ex.id}
                            className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 overflow-hidden min-w-0"
                          >
                            {isEditing ? (
                              <div className="space-y-2 min-w-0">
                                <textarea
                                  rows={2}
                                  value={editingText}
                                  onChange={(e) => setEditingText(e.target.value)}
                                  className="w-full max-w-full min-w-0 px-2.5 py-2 rounded-lg border border-blue-400 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none"
                                />
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingExampleId(null)}
                                    className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEditedExample(ex.id)}
                                    className="px-3 py-1 rounded-md text-xs font-semibold bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer"
                                  >
                                    Update
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-2 min-w-0">
                                <div className="min-w-0 flex-1 space-y-1">
                                  {ex.segments && ex.segments.length > 0 ? (
                                    <ChunkSegmentView segments={ex.segments} />
                                  ) : (
                                    <p className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 break-words">
                                      {ex.text}
                                    </p>
                                  )}
                                  {formulaLabel && (
                                    <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                                      {formulaLabel}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1 md:gap-0.5 shrink-0">
                                  {speechAvailable && (
                                    <button
                                      type="button"
                                      onClick={() => handleSpeak(audioId, ex.text)}
                                      title="Listen"
                                      aria-label="Listen"
                                      className={`w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg md:rounded-md transition-colors cursor-pointer ${
                                        speakingKey === audioId
                                          ? `${palette.badgeBg} ${palette.badgeText}`
                                          : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'
                                      }`}
                                    >
                                      <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingExampleId(ex.id);
                                      setEditingText(ex.text);
                                    }}
                                    title="Edit"
                                    aria-label="Edit"
                                    className="w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteUserExample(branch.id, leaf.id, ex.id)}
                                    title="Delete"
                                    aria-label="Delete"
                                    className="w-9 h-9 md:w-7 md:h-7 flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: AI Voice Coach (Speak & Score) */}
            {activeTab === 'speak' && (
              <div key="drawer-speak" className="space-y-3 min-w-0 app-view-enter">
                {speakTargets.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto chunk-scroll pb-0.5">
                    {speakTargets.map((item, idx) => {
                      const active = idx === Math.min(speakTargetIdx, speakTargets.length - 1);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSpeakTargetIdx(idx)}
                          className={`h-8 md:h-7 px-3 md:px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-start justify-between gap-2.5 p-3 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 min-w-0">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      {activeSpeakTarget?.text ? 'Read aloud' : 'Speak freely with chunk'}
                    </span>
                    <p className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 leading-relaxed mt-0.5 break-words">
                      {activeSpeakTarget?.text || `Make your own sentence using "${leaf.phrase}".`}
                    </p>
                  </div>
                  {speechAvailable && activeSpeakTarget?.text && (
                    <button
                      type="button"
                      onClick={() => handleSpeak('speak-ref', activeSpeakTarget.text)}
                      title="Listen reference"
                      className={`w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg shrink-0 transition-colors cursor-pointer ${
                        speakingKey === 'speak-ref'
                          ? `${palette.badgeBg} ${palette.badgeText}`
                          : 'text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                    </button>
                  )}
                </div>

                <VoiceCoachWidget
                  referenceText={activeSpeakTarget?.text ?? ''}
                  targetPhrase={leaf.phrase}
                  contextLabel={`Mindmap · ${branch.title}`}
                  onOpenSettings={onOpenSettings}
                />
              </div>
            )}

            {/* TAB 3: Fill-in-the-blank Quiz */}
            {activeTab === 'quiz' && (
              <div key="drawer-quiz" className="space-y-4 min-w-0 app-view-enter">
                {!currentQuestion ? (
                  <div className="py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                    No quiz items yet. Add a note containing &quot;{leaf.phrase}&quot;.
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-500 dark:text-slate-400">
                        <strong className="text-slate-800 dark:text-slate-100">
                          {currentQuestion.source === 'user' ? 'My Note' : 'Sample'}
                        </strong>
                        {quizQuestions.length > 1 && (
                          <span className="tabular-nums text-slate-400 ml-1.5">
                            {questionIndex + 1}/{quizQuestions.length}
                          </span>
                        )}
                      </span>

                      {quizQuestions.length > 1 && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleSwitchQuestion(
                                (questionIndex - 1 + quizQuestions.length) % quizQuestions.length
                              )
                            }
                            title="Prev"
                            aria-label="Previous question"
                            className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSwitchQuestion((questionIndex + 1) % quizQuestions.length)
                            }
                            title="Next"
                            aria-label="Next question"
                            className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-700 space-y-2 overflow-hidden min-w-0">
                      <p className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-100 font-medium break-words">
                        {currentQuestion.before}
                        <span
                          className={`inline-block max-w-full break-all align-baseline mx-1 px-2.5 py-0.5 rounded-md text-sm font-semibold border-b-2 transition-colors ${
                            quizResult?.isCorrect
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                              : quizResult && !quizResult.isCorrect
                                ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-400 text-rose-800 dark:text-rose-200'
                                : 'bg-white dark:bg-slate-900 border-slate-400 dark:border-slate-500 text-slate-500 dark:text-slate-300'
                          }`}
                        >
                          {quizResult?.isCorrect
                            ? currentQuestion.target
                            : answerInput.trim() || '___________'}
                        </span>
                        {currentQuestion.after}
                      </p>

                      {hintLevel > 0 && !quizResult?.isCorrect && (
                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 min-w-0">
                          <HelpCircle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span className="min-w-0 break-words">
                            Hint {hintLevel}/3:{' '}
                            <code className="font-semibold bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded break-all">
                              {buildProgressiveHint(currentQuestion.target, hintLevel)}
                            </code>
                          </span>
                        </div>
                      )}
                    </div>

                    <form onSubmit={handleCheckQuiz} className="space-y-3 min-w-0">
                      <div className="min-w-0">
                        <label htmlFor="quiz-blank-input" className="sr-only">
                          Fill in the blank
                        </label>
                        <input
                          id="quiz-blank-input"
                          ref={quizInputRef}
                          type="text"
                          value={answerInput}
                          onChange={(e) => {
                            setAnswerInput(e.target.value);
                            if (quizResult) setQuizResult(null);
                          }}
                          placeholder="Type phrase (any tense)..."
                          autoComplete="off"
                          spellCheck={false}
                          className="w-full max-w-full min-w-0 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setHintLevel((prev) => Math.min(prev + 1, 3))}
                            disabled={hintLevel >= 3 || Boolean(quizResult?.isCorrect)}
                            className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span className="tabular-nums">
                              {hintLevel === 0
                                ? 'Hint'
                                : hintLevel < 3
                                  ? `Hint (${hintLevel}/3)`
                                  : 'Shown'}
                            </span>
                          </button>

                          {(quizResult || answerInput) && (
                            <button
                              type="button"
                              onClick={handleResetQuiz}
                              className="h-9 inline-flex items-center gap-1 px-2.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Reset</span>
                            </button>
                          )}
                        </div>

                        <button
                          type="submit"
                          className="ml-auto h-9 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Check
                        </button>
                      </div>
                    </form>

                    {quizResult && (
                      <div
                        role="status"
                        className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs leading-relaxed overflow-hidden min-w-0 ${
                          quizResult.isCorrect
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                            : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                        }`}
                      >
                        {quizResult.isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        )}
                        <div className="space-y-1 flex-1 min-w-0 break-words">
                          <p className="font-semibold">
                            {quizResult.isCorrect ? 'Correct!' : 'Mismatch'}
                          </p>
                          <p>{quizResult.feedback}</p>
                          {quizResult.isCorrect && speechAvailable && (
                            <button
                              type="button"
                              onClick={() => handleSpeak('quiz-full', currentQuestion.fullSentence)}
                              title="Listen"
                              aria-label="Listen"
                              className={`w-7 h-7 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                                speakingKey === 'quiz-full'
                                  ? 'bg-emerald-600 text-white'
                                  : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                              }`}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      </aside>
    </>
  );
};
