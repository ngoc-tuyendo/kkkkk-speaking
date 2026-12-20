import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  PenLine,
  Plus,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  ACT_THEME_STYLES,
  FormulaCard,
  MASTERY_META,
  MasteryLevel,
  PracticeLog,
  PresentationAct,
} from '../types/presentation';
import { isSpeechSupported, speakEnglish, stopSpeaking } from '../utils/speech';
import { useIosSheetMotion } from '../hooks/useIosSheetMotion';
import { MnemonicVisual } from './MnemonicVisual';
import { VoiceCoachWidget } from './VoiceCoachWidget';

export function renderHighlightedTemplate(template: string) {
  const parts = template.split(/(\[[A-Za-z0-9_ ]+\])/g);
  return parts.map((part, idx) => {
    if (/^\[[A-Za-z0-9_ ]+\]$/.test(part)) {
      return (
        <span
          key={`${part}-${idx}`}
          className="inline-block text-[0.9em] font-bold px-1.5 py-0.5 mx-0.5 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/80"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function parseThreeBeats(card: FormulaCard): [string, string, string] {
  if (card.openerText || card.coreText || card.closerText) {
    return [card.openerText || '—', card.coreText || '—', card.closerText || '—'];
  }
  const split = card.rhythmBeat.split('|').map((s) => s.trim());
  return [split[0] || card.fullTemplate, split[1] || '—', split[2] || '—'];
}

interface TrackCardDrawerProps {
  act: PresentationAct;
  card: FormulaCard;
  cardLogs: PracticeLog[];
  canNavigate: boolean;
  onClose: () => void;
  onNavigateCard: (direction: 'prev' | 'next') => void;
  onRateMastery: (cardId: string, level: MasteryLevel) => void;
  onAddPracticeLog: (payload: {
    cardId: string;
    sourceType: 'formula_card';
    customSentence: string;
    contextNote: string;
  }) => Promise<boolean>;
  onDeletePracticeLog: (logId: string) => void;
  onOpenSettings?: () => void;
}

export const TrackCardDrawer: React.FC<TrackCardDrawerProps> = ({
  act,
  card,
  cardLogs,
  canNavigate,
  onClose,
  onNavigateCard,
  onRateMastery,
  onAddPracticeLog,
  onDeletePracticeLog,
  onOpenSettings,
}) => {
  const style = ACT_THEME_STYLES[act.colorTheme] ?? ACT_THEME_STYLES.blue;
  const beats = parseThreeBeats(card);
  const speechAvailable = isSpeechSupported();

  const [draftSentence, setDraftSentence] = useState('');
  const [contextNote, setContextNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    stopSpeaking();
    setSpeakingKey(null);
    setDraftSentence('');
    setContextNote('');
  }, [card.id]);

  const { sheetRef, backdropRef, requestClose, sheetClassName, backdropClassName } =
    useIosSheetMotion<HTMLElement, HTMLDivElement>({
      onClose,
      variant: 'drawer',
    });

  useEffect(() => () => stopSpeaking(), []);

  const handleSpeak = (key: string, text: string) => {
    if (!text.trim()) return;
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

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = draftSentence.trim();
    if (!cleaned || isSaving) return;
    setIsSaving(true);
    try {
      const ok = await onAddPracticeLog({
        cardId: card.id,
        sourceType: 'formula_card',
        customSentence: cleaned,
        contextNote: contextNote.trim(),
      });
      if (ok) {
        setDraftSentence('');
        setContextNote('');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleInsertTemplate = () => {
    setDraftSentence(card.fullTemplate);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const slotIdx = card.fullTemplate.indexOf('[');
      const slotEnd = slotIdx >= 0 ? card.fullTemplate.indexOf(']', slotIdx) : -1;
      if (slotIdx >= 0 && slotEnd > slotIdx) {
        el.setSelectionRange(slotIdx, slotEnd + 1);
      } else {
        el.setSelectionRange(card.fullTemplate.length, card.fullTemplate.length);
      }
    });
  };

  const shortActTitle = act.title.replace(/^Act\s*\d+\s*[·:-]?\s*/i, '');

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
        aria-label={`Practice ${card.intentTag}`}
        className={`fixed inset-x-0 bottom-0 max-h-[88dvh] rounded-t-3xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:rounded-none lg:static w-full md:max-w-[480px] lg:w-[456px] xl:w-[480px] shrink-0 bg-white dark:bg-slate-900 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 shadow-2xl lg:shadow-none flex flex-col md:h-full z-50 pb-safe overflow-hidden ${sheetClassName}`}
      >
        {/* Mobile iOS Drag Handle */}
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
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <span
              className={`w-5 h-5 rounded-md text-[11px] font-bold inline-flex items-center justify-center shrink-0 tabular-nums ${style.badge}`}
            >
              {act.actNumber}
            </span>
            <span className={`font-semibold truncate ${style.text}`}>{shortActTitle}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {canNavigate && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateCard('prev')}
                  title="Prev"
                  aria-label="Previous card"
                  className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateCard('next')}
                  title="Next"
                  aria-label="Next card"
                  className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={requestClose}
              title="Close"
              aria-label="Close"
              className="w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden chunk-scroll px-5 py-5 space-y-5">
          {/* SECTION 1: Mnemonic + Intent + Template */}
          <section className="space-y-3 min-w-0">
            <div className="flex items-start gap-3.5 min-w-0">
              <MnemonicVisual
                imageUrl={card.imageUrl || act.illustrationSvg}
                intentTag={card.intentTag}
                colorTheme={act.colorTheme}
                alt={card.intentTag}
                size="md"
              />

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <h2 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                      {card.icon} {card.intentTag}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums">{card.reviewCount}x reviews</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{cardLogs.length} notes</span>
                    </div>
                  </div>

                  {speechAvailable && (
                    <button
                      type="button"
                      onClick={() => handleSpeak(`tpl-${card.id}`, card.fullTemplate)}
                      title="Listen"
                      aria-label="Listen to template"
                      className={`w-9 h-9 md:w-8 md:h-8 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                        speakingKey === `tpl-${card.id}`
                          ? 'bg-slate-900 dark:bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <p className="text-[15px] font-bold leading-relaxed text-slate-900 dark:text-white break-words">
                {renderHighlightedTemplate(card.fullTemplate)}
              </p>
            </div>
          </section>

          {/* SECTION 2: 3-Beat Rhythm (Semantic Domain Colors) */}
          <section className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 min-w-0">
            <h3 className="text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>3-Beat Rhythm</span>
            </h3>

            <div className="grid grid-cols-1 gap-2 min-w-0">
              {[
                {
                  label: '1. Opener',
                  text: beats[0],
                  cls: 'bg-violet-50/80 dark:bg-violet-950/45 border-violet-200/80 dark:border-violet-800/70 text-violet-900 dark:text-violet-200',
                  dot: 'bg-violet-500',
                },
                {
                  label: '2. Core',
                  text: beats[1],
                  cls: 'bg-orange-50/80 dark:bg-orange-950/45 border-orange-200/80 dark:border-orange-800/70 text-orange-900 dark:text-orange-200',
                  dot: 'bg-orange-500',
                },
                {
                  label: '3. Closer',
                  text: beats[2],
                  cls: 'bg-teal-50/80 dark:bg-teal-950/45 border-teal-200/80 dark:border-teal-800/70 text-teal-900 dark:text-teal-200',
                  dot: 'bg-teal-500',
                },
              ].map((beat) => (
                <div
                  key={beat.label}
                  className={`px-3 py-2 rounded-xl border min-w-0 ${beat.cls}`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${beat.dot}`} />
                    <span className="text-[11px] font-semibold opacity-75">{beat.label}</span>
                  </div>
                  <p className="text-xs font-semibold mt-1 leading-snug break-words">{beat.text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 3: Academic Example */}
          <section className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Example</span>
              </h3>

              {speechAvailable && card.exampleAcademic && (
                <button
                  type="button"
                  onClick={() => handleSpeak(`ex-${card.id}`, card.exampleAcademic)}
                  title="Listen"
                  aria-label="Listen to example"
                  className={`w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg transition-colors shrink-0 cursor-pointer ${
                    speakingKey === `ex-${card.id}`
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                </button>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/75 dark:border-slate-700/80">
              <p className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 break-words">
                {card.exampleAcademic || 'No sample yet.'}
              </p>
            </div>

            <VoiceCoachWidget
              referenceText={card.exampleAcademic || card.fullTemplate}
              targetPhrase={card.coreText || card.fullTemplate}
              contextLabel={`Tracks · Act ${act.actNumber} (${card.intentTag})`}
              onOpenSettings={onOpenSettings}
            />
          </section>

          {/* SECTION 4: Mastery Rating */}
          <section className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 min-w-0">
            <span className="block text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400 uppercase">
              Mastery
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {([0, 1, 2] as MasteryLevel[]).map((lvl) => {
                const active = card.masteryLevel === lvl;
                const meta = MASTERY_META[lvl];
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onRateMastery(card.id, lvl)}
                    className={`h-9 md:h-8 inline-flex items-center justify-center gap-1 px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <Check
                        className={`w-3.5 h-3.5 stroke-[2.5] shrink-0 ${
                          lvl === 2
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : lvl === 1
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-300'
                        }`}
                      />
                    )}
                    <span className="truncate">{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* SECTION 5: Practice Form & Saved Notes */}
          <section className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <h3 className="text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1.5">
                <PenLine className="w-3.5 h-3.5" />
                <span>Practice ({cardLogs.length})</span>
              </h3>
              <button
                type="button"
                onClick={handleInsertTemplate}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                + Template
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="space-y-2.5 min-w-0">
              <textarea
                ref={textareaRef}
                rows={3}
                value={draftSentence}
                onChange={(e) => setDraftSentence(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    void handleSave();
                  }
                }}
                placeholder="Write your sentence replacing [X] / [Y] / [Z]..."
                className="w-full max-w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 resize-none leading-relaxed"
              />

              <div className="flex items-center gap-2 min-w-0">
                <input
                  type="text"
                  value={contextNote}
                  onChange={(e) => setContextNote(e.target.value)}
                  placeholder="Context note (optional)"
                  className="flex-1 min-w-0 h-10 md:h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <button
                  type="submit"
                  disabled={!draftSentence.trim() || isSaving}
                  className="h-10 md:h-9 inline-flex items-center justify-center gap-1.5 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <Plus className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
                  <span>Save</span>
                </button>
              </div>
            </form>

            {cardLogs.length === 0 ? (
              <div className="py-4 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                No notes yet.
              </div>
            ) : (
              <div className="space-y-2">
                {cardLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 break-words">
                        {log.customSentence}
                      </p>
                      {log.contextNote && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {log.contextNote}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 md:gap-0.5 shrink-0">
                      {speechAvailable && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(`log-${log.id}`, log.customSentence)}
                          title="Listen"
                          aria-label="Listen to note"
                          className={`w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg md:rounded-md transition-colors cursor-pointer ${
                            speakingKey === `log-${log.id}`
                              ? 'bg-slate-900 dark:bg-blue-600 text-white'
                              : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200'
                          }`}
                        >
                          <Volume2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeletePracticeLog(log.id)}
                        title="Delete"
                        aria-label="Delete note"
                        className="w-9 h-9 md:w-7 md:h-7 inline-flex items-center justify-center rounded-lg md:rounded-md text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </aside>
    </>
  );
};
