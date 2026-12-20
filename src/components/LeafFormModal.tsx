import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { CoreAxis, LeafItem, MindmapBranch } from '../types/kkkkk';
import { useIosSheetMotion } from '../hooks/useIosSheetMotion';

interface LeafFormModalProps {
  branches: MindmapBranch[];
  coreAxes: CoreAxis[];
  initialBranchId: string;
  editingLeaf?: LeafItem | null;
  onClose: () => void;
  onSave: (targetBranchId: string, leaf: LeafItem, originalBranchId?: string) => void;
  onDelete?: (branchId: string, leafId: string) => void;
}

const QUICK_EMOJIS = [
  '💡', '🎯', '🧭', '⚖️', '🗓️', '🤝', '✨', '🌟',
  '📈', '💪', '💼', '💰', '🎁', '🏁', '🛠️', '🧩',
  '🕊️', '💬', '🚀', '🌱', '⏰', '✅', '📢', '🔥',
];

export const LeafFormModal: React.FC<LeafFormModalProps> = ({
  branches,
  coreAxes,
  initialBranchId,
  editingLeaf,
  onClose,
  onSave,
  onDelete,
}) => {
  const isEditing = Boolean(editingLeaf);
  const [branchId, setBranchId] = useState(initialBranchId || branches[0]?.id || 'A');
  const [phrase, setPhrase] = useState(editingLeaf?.phrase ?? '');
  const [meaning, setMeaning] = useState(editingLeaf?.meaning ?? '');
  const [icon, setIcon] = useState(editingLeaf?.icon ?? '💡');
  const [axisId, setAxisId] = useState<number>(editingLeaf?.axisId ?? coreAxes[0]?.id ?? 1);
  const [note, setNote] = useState(editingLeaf?.note ?? '');
  const [sampleSentence, setSampleSentence] = useState(
    editingLeaf?.sampleExamples[0]?.sentence ?? ''
  );
  const [blankTarget, setBlankTarget] = useState(
    editingLeaf?.sampleExamples[0]?.blankTarget ?? ''
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { sheetRef, backdropRef, requestClose, sheetClassName, backdropClassName } =
    useIosSheetMotion<HTMLDivElement, HTMLDivElement>({
      onClose,
      variant: 'modal',
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhrase = phrase.trim();
    const cleanMeaning = meaning.trim();

    if (!cleanPhrase || !cleanMeaning) {
      setError('Phrase and meaning are required.');
      return;
    }

    const cleanSentence = sampleSentence.trim();
    const cleanTarget = blankTarget.trim() || cleanPhrase;
    const remainingSamples = editingLeaf ? editingLeaf.sampleExamples.slice(1) : [];
    const nextSamples = cleanSentence
      ? [{ sentence: cleanSentence, blankTarget: cleanTarget }, ...remainingSamples]
      : remainingSamples;

    const leafPayload: LeafItem = {
      id:
        editingLeaf?.id ??
        `${cleanPhrase
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')}-${Date.now().toString(36)}`,
      phrase: cleanPhrase,
      meaning: cleanMeaning,
      icon: icon.trim() || '💬',
      axisId,
      note: note.trim(),
      sampleExamples: nextSamples,
      userExamples: editingLeaf?.userExamples ?? [],
      quizPassed: editingLeaf?.quizPassed ?? false,
    };

    onSave(branchId, leafPayload, editingLeaf ? initialBranchId : undefined);
    requestClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaf-form-title"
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
        className={`relative z-10 w-full md:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl md:rounded-2xl border-t md:border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] pb-safe md:pb-0 ${sheetClassName}`}
      >
        {/* Mobile iOS Drag Handle */}
        <div
          data-sheet-handle="true"
          onClick={requestClose}
          className="md:hidden pt-3 pb-1.5 flex justify-center shrink-0 cursor-pointer touch-none"
          aria-hidden="true"
        >
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div
          data-sheet-handle="true"
          className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0 touch-none md:touch-auto"
        >
          <h2 id="leaf-form-title" className="text-base font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            {isEditing ? 'Edit Phrase' : 'New Phrase'}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form id="leaf-editor-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto overflow-x-hidden chunk-scroll p-5 space-y-4 min-w-0">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-800 dark:text-rose-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 min-w-0">
            <div className="min-w-0 w-full">
              <label htmlFor="leaf-branch" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Branch
              </label>
              <select
                id="leaf-branch"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full max-w-full min-w-0 truncate h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                {branches.map((br) => (
                  <option key={br.id} value={br.id}>
                    {br.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0 w-full">
              <label htmlFor="leaf-axis" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Axis
              </label>
              <select
                id="leaf-axis"
                value={axisId}
                onChange={(e) => setAxisId(Number(e.target.value))}
                className="w-full max-w-full min-w-0 truncate h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                {coreAxes.map((ax) => (
                  <option key={ax.id} value={ax.id}>
                    {ax.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-3 min-w-0">
            <div className="min-w-0">
              <label htmlFor="leaf-icon" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Icon
              </label>
              <input
                id="leaf-icon"
                type="text"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="w-full max-w-full min-w-0 h-10 text-center text-xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="leaf-phrase" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Phrase *
              </label>
              <input
                id="leaf-phrase"
                type="text"
                value={phrase}
                onChange={(e) => {
                  setPhrase(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. make a breakthrough"
                className="w-full max-w-full min-w-0 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          {/* Quick Emoji Picker */}
          <div className="flex flex-wrap gap-1">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setIcon(em)}
                className={`w-7 h-7 flex items-center justify-center rounded-md text-base transition-colors cursor-pointer ${
                  icon === em ? 'bg-blue-100 dark:bg-blue-950/70 ring-1 ring-blue-400' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          <div className="min-w-0">
            <label htmlFor="leaf-meaning" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Meaning *
            </label>
            <input
              id="leaf-meaning"
              type="text"
              value={meaning}
              onChange={(e) => {
                setMeaning(e.target.value);
                setError(null);
              }}
              placeholder="Short meaning"
              className="w-full max-w-full min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="leaf-note" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Note
            </label>
            <input
              id="leaf-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Usage note..."
              className="w-full max-w-full min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3 min-w-0">
            <div className="min-w-0">
              <label htmlFor="leaf-sample" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Sample
              </label>
              <textarea
                id="leaf-sample"
                rows={2}
                value={sampleSentence}
                onChange={(e) => setSampleSentence(e.target.value)}
                placeholder="e.g. After months of practice, I finally made a breakthrough."
                className="w-full max-w-full min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
              />
            </div>

            <div className="min-w-0">
              <label htmlFor="leaf-blank" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Blank Target
              </label>
              <input
                id="leaf-blank"
                type="text"
                value={blankTarget}
                onChange={(e) => setBlankTarget(e.target.value)}
                placeholder="e.g. made a breakthrough"
                className="w-full max-w-full min-w-0 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          {isEditing && editingLeaf && onDelete ? (
            confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-rose-700 dark:text-rose-400">Delete?</span>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(initialBranchId, editingLeaf.id);
                    requestClose();
                  }}
                  className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-9 px-3 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={requestClose}
              className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="leaf-editor-form"
              className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {isEditing ? 'Save' : 'Add'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
