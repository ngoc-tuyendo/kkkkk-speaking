import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Code2,
  Copy,
  FileJson,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { FRAMES_GENERATOR_PROMPT, JSON_GENERATOR_PROMPT, SAMPLE_IMPORT_JSON } from '../data/makeDeck';
import { copyTextToClipboard, readTextFromClipboard } from '../services/fileTransfer';
import type { ComboStory, GlobalFrame, MindmapDeck } from '../types/kkkkk';
import { parseAndValidateImportJson } from '../utils/storage';
import { useIosSheetMotion } from '../hooks/useIosSheetMotion';

interface ImportModalProps {
  existingDeckIds: string[];
  onClose: () => void;
  onImportDecks: (payload: {
    decks: MindmapDeck[];
    globalFrames?: GlobalFrame[];
    comboStories?: ComboStory[];
  }) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  existingDeckIds,
  onClose,
  onImportDecks,
}) => {
  const [activeTab, setActiveTab] = useState<'import' | 'sample' | 'prompt'>('import');
  const [promptKind, setPromptKind] = useState<'word' | 'frames'>('word');
  const [rawJson, setRawJson] = useState('');
  const [promptWord, setPromptWord] = useState('GET');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedSample, setCopiedSample] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { sheetRef, backdropRef, requestClose, sheetClassName, backdropClassName } =
    useIosSheetMotion<HTMLDivElement, HTMLDivElement>({
      onClose,
      variant: 'modal',
    });

  const validation = useMemo(() => {
    if (!rawJson.trim()) return null;
    return parseAndValidateImportJson(rawJson);
  }, [rawJson]);

  const customizedPrompt = useMemo(() => {
    if (promptKind === 'frames') return FRAMES_GENERATOR_PROMPT;
    const cleanWord = promptWord.trim().toUpperCase();
    if (!cleanWord) return JSON_GENERATOR_PROMPT;
    return JSON_GENERATOR_PROMPT.replace('[TÊN TỪ, VD: GET / GO / TAKE]', cleanWord);
  }, [promptKind, promptWord]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawJson(content);
      setActiveTab('import');
    };
    reader.onerror = () => {
      setFileError('Cannot read .json file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyText = async (text: string, which: 'prompt' | 'sample') => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    if (which === 'prompt') {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } else {
      setCopiedSample(true);
      setTimeout(() => setCopiedSample(false), 2000);
    }
  };

  const handleConfirmImport = () => {
    if (!validation?.ok || !validation.decks) return;
    onImportDecks({
      decks: validation.decks,
      globalFrames: validation.globalFrames,
      comboStories: validation.comboStories,
    });
    requestClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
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
        className={`relative z-10 w-full md:max-w-2xl bg-white dark:bg-slate-900 rounded-t-3xl md:rounded-2xl border-t md:border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[88dvh] pb-safe md:pb-0 overflow-hidden ${sheetClassName}`}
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
          className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0 touch-none md:touch-auto"
        >
          <div>
            <h2 id="import-modal-title" className="text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              Import Mindmap
            </h2>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('import')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${activeTab === 'import'
                ? 'border-slate-900 dark:border-slate-100 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('prompt')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${activeTab === 'prompt'
                ? 'border-slate-900 dark:border-slate-100 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Prompt</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sample')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${activeTab === 'sample'
                ? 'border-slate-900 dark:border-slate-100 text-slate-900 dark:text-slate-100'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Sample</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto chunk-scroll p-6 space-y-4">
          {activeTab === 'import' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    <FileJson className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>File .json</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFileError(null);
                      void readTextFromClipboard()
                        .then((text) => {
                          if (text.trim()) setRawJson(text);
                          else setFileError('Clipboard is empty.');
                        })
                        .catch((err) =>
                          setFileError(
                            err instanceof Error ? err.message : 'Cannot read clipboard.'
                          )
                        );
                    }}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    <ClipboardPaste className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Paste</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setRawJson(SAMPLE_IMPORT_JSON)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Load Sample (GET)
                </button>
              </div>

              {fileError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{fileError}</span>
                </div>
              )}

              <div>
                <label htmlFor="json-paste-area" className="sr-only">
                  Mindmap JSON
                </label>
                <textarea
                  id="json-paste-area"
                  rows={10}
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  placeholder="Paste JSON here..."
                  spellCheck={false}
                  className="w-full p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 focus:bg-white leading-relaxed"
                />
              </div>

              {validation && !validation.ok && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Invalid JSON</p>
                    <p className="mt-0.5 text-rose-800">{validation.error}</p>
                  </div>
                </div>
              )}

              {validation?.ok && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-900 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Valid ·{' '}
                      {[
                        validation.decks && validation.decks.length > 0
                          ? `${validation.decks.length} deck(s)`
                          : null,
                        validation.globalFrames && validation.globalFrames.length > 0
                          ? `${validation.globalFrames.length} frame(s)`
                          : null,
                        validation.comboStories && validation.comboStories.length > 0
                          ? `${validation.comboStories.length} combo(s)`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}{' '}
                      ready:
                    </p>
                    <ul className="space-y-0.5 text-emerald-800 dark:text-emerald-300">
                      {(validation.decks ?? []).map((d) => {
                        const leafTotal = d.branches.reduce((acc, b) => acc + b.leaves.length, 0);
                        const tplCount = d.comboTemplates?.length ?? 0;
                        const willOverwrite = existingDeckIds.includes(d.id);
                        return (
                          <li key={d.id} className="tabular-nums">
                            • <strong>{d.word}</strong> — {d.branches.length} branches, {leafTotal} phrases
                            {tplCount > 0 ? `, ${tplCount} templates` : ''}
                            {willOverwrite ? ' (update)' : ' (new)'}
                          </li>
                        );
                      })}
                      {validation.globalFrames && validation.globalFrames.length > 0 && (
                        <li className="tabular-nums">
                          • Frames: {validation.globalFrames.length} (
                          {validation.globalFrames.filter((f) => f.category === 'fixed_opener').length} fixed,{' '}
                          {validation.globalFrames.filter((f) => f.category === 'semi_fixed_opener').length} semi-fixed,{' '}
                          {validation.globalFrames.filter((f) => f.category === 'closer').length} closer)
                        </li>
                      )}
                      {validation.comboStories && validation.comboStories.length > 0 && (
                        <li className="tabular-nums">
                          • Combos: {validation.comboStories.length}
                        </li>
                      )}
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'prompt' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setPromptKind('word')}
                    className={`h-7 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      promptKind === 'word'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Word
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptKind('frames')}
                    className={`h-7 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      promptKind === 'frames'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Frames
                  </button>
                </div>

                {promptKind === 'word' && (
                  <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
                    <label
                      htmlFor="prompt-word-input"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                    >
                      Verb:
                    </label>
                    <input
                      id="prompt-word-input"
                      type="text"
                      value={promptWord}
                      onChange={(e) => setPromptWord(e.target.value)}
                      placeholder="GET, TAKE, GO..."
                      className="w-32 sm:w-40 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold uppercase text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500"
                    />
                    <div className="hidden sm:flex items-center gap-1">
                      {['GET', 'TAKE', 'GO', 'PUT'].map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setPromptWord(w)}
                          className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${promptWord.toUpperCase() === w
                              ? 'bg-slate-900 dark:bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {customizedPrompt}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleCopyText(customizedPrompt, 'prompt')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copiedPrompt ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedPrompt ? 'Copied!' : 'Copy Prompt'}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'sample' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  Deck Schema (<code>comboTemplates</code> optional)
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyText(SAMPLE_IMPORT_JSON, 'sample')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {copiedSample ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedSample ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRawJson(SAMPLE_IMPORT_JSON);
                      setActiveTab('import');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Use Sample
                  </button>
                </div>
              </div>

              <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-[11.5px] font-mono overflow-x-auto leading-relaxed">
                {SAMPLE_IMPORT_JSON}
              </pre>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 bg-slate-50/60">
          <button
            type="button"
            onClick={requestClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            Close
          </button>
          {activeTab === 'import' && (
            <button
              type="button"
              disabled={!validation?.ok}
              onClick={handleConfirmImport}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              Import
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
