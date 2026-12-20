import React, { useEffect, useState } from 'react';
import type { AppTheme } from '../types/presentation';
import { BRAND_NAME, BRAND_TAGLINE } from '../utils/brandAssets';
import { BrandMark } from './BrandMark';

interface SplashScreenProps {
  theme: AppTheme;
  durationMs?: number;
  fadeOutMs?: number;
  onComplete: () => void;
}

/**
 * Smooth ~0.9s launch Splash Screen for "kkkkk" adapting to Light (#F8FAFC) and Dark (#0F172A).
 * Bridges seamlessly after iOS LaunchScreen and provides instant in-app preview on Web.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  theme,
  durationMs = 900,
  fadeOutMs = 300,
  onComplete,
}) => {
  const [phase, setPhase] = useState<'enter' | 'visible' | 'leaving'>('enter');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const enterFrame = window.requestAnimationFrame(() => {
      setPhase('visible');
    });

    const holdMs = prefersReduced ? Math.min(durationMs, 450) : durationMs;
    const exitMs = prefersReduced ? 150 : fadeOutMs;

    const fadeTimer = window.setTimeout(() => {
      setPhase('leaving');
    }, holdMs);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, holdMs + exitMs);

    return () => {
      window.cancelAnimationFrame(enterFrame);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs, fadeOutMs, onComplete]);

  const isDark = theme === 'dark';

  return (
    <div
      role="status"
      aria-label={`Loading ${BRAND_NAME}`}
      style={{
        backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
        transitionDuration: `${fadeOutMs}ms`,
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 pt-safe pb-safe transition-opacity ease-out select-none ${
        phase === 'leaving' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Ambient radial depth behind icon */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute w-80 h-80 rounded-full blur-3xl transition-opacity duration-500 ${
          isDark ? 'bg-indigo-600/20' : 'bg-indigo-500/12'
        }`}
      />

      <div
        style={{
          transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className={`relative flex flex-col items-center transition-all duration-300 ${
          phase === 'enter'
            ? 'opacity-0 scale-95 translate-y-2'
            : phase === 'leaving'
              ? 'opacity-0 scale-[1.03]'
              : 'opacity-100 scale-100 translate-y-0'
        }`}
      >
        {/* Squircle Icon */}
        <div
          className={`p-0.5 rounded-[26px] ${
            isDark
              ? 'shadow-2xl shadow-indigo-950/80 ring-1 ring-white/15'
              : 'shadow-xl shadow-slate-900/15 ring-1 ring-slate-900/10'
          }`}
        >
          <BrandMark className="w-24 h-24 sm:w-28 sm:h-28" rounded="squircle" />
        </div>

        {/* Crisp Brand Wordmark */}
        <h1
          className={`mt-6 text-3xl sm:text-4xl font-extrabold tracking-tight ${
            isDark ? 'text-slate-50' : 'text-slate-900'
          }`}
        >
          {BRAND_NAME}
        </h1>

        {/* Refined Tagline */}
        <p
          className={`mt-2 text-xs sm:text-sm font-medium tracking-wide ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          {BRAND_TAGLINE}
        </p>
      </div>
    </div>
  );
};
