import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { BRAND_NAME } from '../utils/brandAssets';
import { IosAssetKitCard } from './IosAssetKitCard';

interface SplashOverviewViewProps {
  onBack: () => void;
  onReplaySplash: () => void;
  onNotify?: (message: string, tone?: 'success' | 'error') => void;
}

export const SplashOverviewView: React.FC<SplashOverviewViewProps> = ({
  onBack,
  onReplaySplash,
  onNotify,
}) => {
  return (
    <div className="flex-1 flex flex-col min-h-0 bg-transparent overflow-hidden">
      {/* Sub-header Bar */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/80 shrink-0">
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0" aria-hidden="true" />

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-tight truncate">
                Splash Overview
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {BRAND_NAME} · iOS Icon &amp; Splash Kit
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto chunk-scroll px-4 sm:px-6 pt-4 sm:py-6 pb-safe-nav md:pb-8">
        <div className="max-w-5xl mx-auto">
          <IosAssetKitCard onReplaySplash={onReplaySplash} onNotify={onNotify} />
        </div>
      </div>
    </div>
  );
};
