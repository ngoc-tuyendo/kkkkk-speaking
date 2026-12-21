import React, { useState } from 'react';
import { Check, Download, Loader2, Play, Smartphone } from 'lucide-react';
import {
  BRAND_NAME,
  BRAND_TAGLINE,
  exportIosBrandPngAsset,
  IOS_BRAND_ASSET_SPECS,
  type BrandAssetKind,
} from '../utils/brandAssets';
import { BrandMark } from './BrandMark';

interface IosAssetKitCardProps {
  onReplaySplash: () => void;
  onNotify?: (message: string, tone?: 'success' | 'error') => void;
}

const IphoneHomePreview: React.FC<{ mode: 'light' | 'dark' }> = ({ mode }) => {
  const isDark = mode === 'dark';

  return (
    <div
      className={`h-full flex flex-col justify-between rounded-2xl p-4 border transition-colors ${
        isDark
          ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 border-slate-800 text-slate-100'
          : 'bg-gradient-to-br from-sky-100 via-indigo-50 to-slate-100 border-slate-200 text-slate-900'
      }`}
    >
      {/* Top caption + simulated iOS status bar */}
      <div className="flex items-center justify-between text-[11px] font-semibold mb-3">
        <span className="font-mono tabular-nums opacity-80">9:41</span>
        <span className={`text-[11px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          {isDark ? 'iPhone Dark' : 'iPhone Light'}
        </span>
      </div>

      {/* Simulated iPhone icon grid with Speaking squircle */}
      <div className="grid grid-cols-4 gap-2.5 items-start py-1">
        {/* Highlighted Speaking App Icon */}
        <div className="flex flex-col items-center gap-1.5">
          <div
            className={`w-12 h-12 sm:w-[54px] sm:h-[54px] rounded-[22.5%] overflow-hidden ${
              isDark
                ? 'shadow-lg shadow-black/60 ring-1 ring-white/15'
                : 'shadow-md shadow-slate-900/20 ring-1 ring-black/10'
            }`}
          >
            <BrandMark className="w-full h-full" rounded="none" />
          </div>
          <span
            className={`text-[10.5px] font-semibold leading-none tracking-tight ${
              isDark ? 'text-white' : 'text-slate-900'
            }`}
          >
            {BRAND_NAME}
          </span>
        </div>

        {/* Subtle neighbor app icon placeholders */}
        {['Notes', 'Safari', 'Files'].map((appLabel) => (
          <div key={appLabel} className="flex flex-col items-center gap-1.5 opacity-45">
            <div
              className={`w-12 h-12 sm:w-[54px] sm:h-[54px] rounded-[22.5%] ${
                isDark
                  ? 'bg-slate-800/90 border border-slate-700/70'
                  : 'bg-white/80 border border-slate-200/80'
              }`}
            />
            <span
              className={`text-[10px] font-medium leading-none ${
                isDark ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              {appLabel}
            </span>
          </div>
        ))}
      </div>

      {/* Mini Splash Preview Strip */}
      <div
        className={`mt-3.5 pt-3 border-t flex items-center justify-between gap-2 ${
          isDark ? 'border-white/10' : 'border-slate-900/10'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            style={{ backgroundColor: isDark ? '#0F172A' : '#F8FAFC' }}
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
              isDark ? 'border-slate-700' : 'border-slate-200'
            }`}
          >
            <BrandMark className="w-5 h-5" rounded="sm" />
          </div>
          <div className="min-w-0">
            <p className={`text-[11px] font-bold truncate ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
              {isDark ? 'splash-dark.png' : 'splash.png'}
            </p>
            <p className={`text-[10px] font-mono tabular-nums ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {isDark ? '#0F172A · 2732px' : '#F8FAFC · 2732px'}
            </p>
          </div>
        </div>
        <span className={`text-[10px] truncate max-w-[110px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
          {BRAND_TAGLINE}
        </span>
      </div>
    </div>
  );
};

export const IosAssetKitCard: React.FC<IosAssetKitCardProps> = ({
  onReplaySplash,
  onNotify,
}) => {
  const [exportingKind, setExportingKind] = useState<BrandAssetKind | 'all' | null>(null);
  const [batchProgress, setBatchProgress] = useState<string>('');
  const [doneKinds, setDoneKinds] = useState<Partial<Record<BrandAssetKind, boolean>>>({});

  const handleDownloadSingle = async (kind: BrandAssetKind) => {
    if (exportingKind) return;
    setExportingKind(kind);
    try {
      const result = await exportIosBrandPngAsset(kind);
      if (result !== 'cancelled') {
        const spec = IOS_BRAND_ASSET_SPECS.find((s) => s.kind === kind);
        setDoneKinds((prev) => ({ ...prev, [kind]: true }));
        onNotify?.(
          result === 'shared'
            ? `Shared ${spec?.filename ?? 'PNG'}.`
            : `Exported ${spec?.filename ?? 'PNG'} (${spec?.dimensions ?? ''}).`,
          'success'
        );
        window.setTimeout(() => {
          setDoneKinds((prev) => ({ ...prev, [kind]: false }));
        }, 2000);
      }
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Export failed.',
        'error'
      );
    } finally {
      setExportingKind(null);
    }
  };

  const handleDownloadAllThree = async () => {
    if (exportingKind) return;
    setExportingKind('all');
    try {
      for (let i = 0; i < IOS_BRAND_ASSET_SPECS.length; i++) {
        const spec = IOS_BRAND_ASSET_SPECS[i];
        setBatchProgress(`${i + 1}/3`);
        await exportIosBrandPngAsset(spec.kind, false);
        setDoneKinds((prev) => ({ ...prev, [spec.kind]: true }));
        if (i < IOS_BRAND_ASSET_SPECS.length - 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 280));
        }
      }
      onNotify?.('Exported 3 iOS PNGs.', 'success');
      window.setTimeout(() => setDoneKinds({}), 2500);
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Batch export failed.',
        'error'
      );
    } finally {
      setBatchProgress('');
      setExportingKind(null);
    }
  };

  return (
    <section className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark className="w-10 h-10 shadow-xs shrink-0" rounded="squircle" />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>iOS Icon &amp; Splash Kit</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <strong className="text-slate-700 dark:text-slate-200">{BRAND_NAME}</strong> · <span className="font-mono">com.kkkkk.studio</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReplaySplash}
          className="h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Play className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>Splash</span>
        </button>
      </div>

      {/* Light & Dark iPhone Home Screen Previews */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
        <IphoneHomePreview mode="light" />
        <IphoneHomePreview mode="dark" />
      </div>

      {/* 3 Individual PNG Export Buttons + Batch Download All 3 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
        {IOS_BRAND_ASSET_SPECS.map((spec) => {
          const isBusy = exportingKind === spec.kind;
          const isDone = Boolean(doneKinds[spec.kind]);
          return (
            <button
              key={spec.kind}
              type="button"
              disabled={exportingKind !== null}
              onClick={() => void handleDownloadSingle(spec.kind)}
              title={spec.description}
              className="h-11 inline-flex items-center justify-between gap-2 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-indigo-400 shrink-0" />
                ) : isDone ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                )}
                <span className="truncate">{spec.filename}</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                {spec.dimensions}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          disabled={exportingKind !== null}
          onClick={() => void handleDownloadAllThree()}
          className="h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
        >
          {exportingKind === 'all' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>
            {exportingKind === 'all'
              ? `Exporting ${batchProgress}...`
              : 'Download All'}
          </span>
        </button>
      </div>

      {/* Short MacBook Capacitor Assets Guide */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed space-y-1">
        <p>
          <strong className="text-slate-800 dark:text-slate-200">MacBook:</strong> Drop{' '}
          <code className="font-mono text-[11px] text-slate-800 dark:text-slate-200">icon-only.png</code>,{' '}
          <code className="font-mono text-[11px] text-slate-800 dark:text-slate-200">splash.png</code>,{' '}
          <code className="font-mono text-[11px] text-slate-800 dark:text-slate-200">splash-dark.png</code> into{' '}
          <code className="font-mono text-[11px] text-slate-800 dark:text-slate-200">assets/</code>, then run:
        </p>
        <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2 overflow-x-auto whitespace-nowrap">
          npx @capacitor/assets generate --ios &amp;&amp; npm run cap:sync &amp;&amp; npm run cap:open
        </p>
      </div>
    </section>
  );
};
