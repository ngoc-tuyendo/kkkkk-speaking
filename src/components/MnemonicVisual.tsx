import React, { useState } from 'react';
import { ACT_THEME_STYLES, ActColorTheme, MnemonicPresetKey } from '../types/presentation';

export const MNEMONIC_PRESET_OPTIONS: { key: MnemonicPresetKey; label: string }[] = [
  { key: 'spotlight', label: 'Spotlight (Highlight)' },
  { key: 'twist', label: 'Twist (Surprise)' },
  { key: 'pipeline', label: 'Pipeline (Cause)' },
  { key: 'parallel', label: 'Parallel (Compare)' },
  { key: 'balance', label: 'Balance (Concede)' },
  { key: 'lens', label: 'Lens (Hedge)' },
  { key: 'compass', label: 'Compass (Clarify)' },
  { key: 'dialogue', label: 'Dialogue (Q&A)' },
  { key: 'scope', label: 'Scope' },
  { key: 'bottleneck', label: 'Bottleneck' },
  { key: 'layers', label: 'Layers (Sequence)' },
  { key: 'pattern', label: 'Pattern (Analyze)' },
  { key: 'scale', label: 'Scale (Trade-off)' },
  { key: 'shield', label: 'Shield (Conditions)' },
  { key: 'expand', label: 'Expand (Scale)' },
  { key: 'roadmap', label: 'Roadmap (Next)' },
];

function inferPresetFromIntent(intentTag?: string): MnemonicPresetKey {
  const lower = (intentTag || '').toLowerCase();
  if (lower.includes('surprise')) return 'twist';
  if (lower.includes('cause')) return 'pipeline';
  if (lower.includes('compare')) return 'parallel';
  if (lower.includes('concede')) return 'balance';
  if (lower.includes('hedge')) return 'lens';
  if (lower.includes('clarify')) return 'compass';
  if (lower.includes('q&a') || lower.includes('qa')) return 'dialogue';
  if (lower.includes('scale')) return 'expand';
  if (lower.includes('scope')) return 'scope';
  if (lower.includes('sequence')) return 'layers';
  if (lower.includes('analyze')) return 'pattern';
  if (lower.includes('trade')) return 'scale';
  if (lower.includes('condition')) return 'shield';
  return 'spotlight';
}

function renderPresetSvg(preset: MnemonicPresetKey, accent: string) {
  switch (preset) {
    case 'twist':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <path d="M12 46 C26 46, 28 20, 44 20" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="2.5" strokeDasharray="4 4" />
          <path d="M12 46 C28 46, 38 46, 50 28 L72 16" fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          <path d="M64 14 L74 15 L69 24" fill="none" stroke={accent} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="48" cy="30" r="5" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'pipeline':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <rect x="8" y="22" width="18" height="20" rx="5" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2" />
          <rect x="35" y="22" width="18" height="20" rx="5" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="2" />
          <rect x="62" y="22" width="18" height="20" rx="5" fill={accent} stroke={accent} strokeWidth="2" />
          <path d="M26 32 L35 32 M53 32 L62 32" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'parallel':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <line x1="14" y1="22" x2="74" y2="22" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="5 4" />
          <line x1="14" y1="42" x2="74" y2="42" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="30" cy="22" r="4" fill="currentColor" fillOpacity="0.35" />
          <circle cx="58" cy="42" r="5.5" fill={accent} />
        </svg>
      );
    case 'balance':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <line x1="44" y1="16" x2="44" y2="50" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="32" y1="50" x2="56" y2="50" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="18" y1="26" x2="70" y2="20" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="22" cy="36" r="7" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="2" />
          <circle cx="66" cy="30" r="7" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'lens':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <path d="M16 32 Q44 10 72 32 Q44 54 16 32 Z" fill={accent} fillOpacity="0.12" stroke={accent} strokeWidth="2.2" />
          <circle cx="44" cy="32" r="8" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="2.2" />
          <circle cx="44" cy="32" r="3" fill={accent} />
        </svg>
      );
    case 'compass':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <circle cx="44" cy="32" r="20" fill={accent} fillOpacity="0.1" stroke={accent} strokeWidth="2.2" />
          <polygon points="44,17 50,32 44,47 38,32" fill={accent} fillOpacity="0.85" />
          <circle cx="44" cy="32" r="3" fill="#ffffff" />
        </svg>
      );
    case 'dialogue':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <rect x="12" y="14" width="38" height="22" rx="7" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
          <rect x="38" y="28" width="38" height="22" rx="7" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2.2" />
          <line x1="47" y1="37" x2="67" y2="37" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="47" y1="43" x2="60" y2="43" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'scope':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <circle cx="44" cy="32" r="20" fill="none" stroke="currentColor" strokeOpacity="0.24" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="44" cy="32" r="11" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2.2" />
          <circle cx="44" cy="32" r="3.5" fill={accent} />
          <path d="M44 7 V14 M44 50 V57 M19 32 H26 M62 32 H69" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bottleneck':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <path d="M12 14 L38 28 L50 28 L76 14" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M12 50 L38 36 L50 36 L76 50" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="37" y="27" width="14" height="10" rx="4" fill={accent} />
        </svg>
      );
    case 'layers':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <polygon points="44,12 72,22 44,32 16,22" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2" />
          <polyline points="16,32 44,42 72,32" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <polyline points="16,42 44,52 72,42" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'pattern':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <rect x="16" y="36" width="10" height="16" rx="3" fill={accent} fillOpacity="0.25" />
          <rect x="32" y="28" width="10" height="24" rx="3" fill={accent} fillOpacity="0.45" />
          <rect x="48" y="20" width="10" height="32" rx="3" fill={accent} fillOpacity="0.7" />
          <rect x="64" y="13" width="10" height="39" rx="3" fill={accent} />
        </svg>
      );
    case 'scale':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <line x1="16" y1="24" x2="72" y2="24" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" strokeLinecap="round" />
          <circle cx="54" cy="24" r="6" fill={accent} />
          <line x1="16" y1="42" x2="72" y2="42" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" strokeLinecap="round" />
          <circle cx="34" cy="42" r="6" fill={accent} fillOpacity="0.5" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <path d="M44 12 L64 20 V34 C64 45 55 52 44 56 C33 52 24 45 24 34 V20 Z" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="2.3" />
          <path d="M36 33 L42 39 L53 27" fill="none" stroke={accent} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'expand':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <rect x="18" y="34" width="16" height="16" rx="4" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="2" />
          <rect x="46" y="14" width="24" height="24" rx="5" fill={accent} fillOpacity="0.15" stroke={accent} strokeWidth="2.2" strokeDasharray="4 3" />
          <path d="M36 34 L46 24 M40 24 H46 V30" fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'roadmap':
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <path d="M14 48 C28 48, 30 22, 44 22 C58 22, 58 40, 74 18" fill="none" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="14" cy="48" r="4" fill={accent} />
          <circle cx="44" cy="22" r="4" fill={accent} />
          <circle cx="74" cy="18" r="5" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="2.2" />
        </svg>
      );
    case 'spotlight':
    default:
      return (
        <svg viewBox="0 0 88 64" className="w-full h-full" aria-hidden="true">
          <circle cx="38" cy="29" r="15" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2.4" />
          <circle cx="38" cy="29" r="5" fill={accent} />
          <line x1="49" y1="40" x2="64" y2="53" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
  }
}

interface MnemonicVisualProps {
  imageUrl?: string;
  intentTag?: string;
  colorTheme?: ActColorTheme;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
}

export const MnemonicVisual: React.FC<MnemonicVisualProps> = ({
  imageUrl,
  intentTag,
  colorTheme = 'blue',
  alt,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const style = ACT_THEME_STYLES[colorTheme] ?? ACT_THEME_STYLES.blue;

  const sizeClass =
    size === 'sm'
      ? 'w-16 h-12 rounded-lg'
      : size === 'lg'
        ? 'w-44 h-32 rounded-2xl'
        : 'w-24 h-[72px] rounded-xl';

  const trimmed = (imageUrl || '').trim();
  const isCustomImage =
    !imgFailed &&
    trimmed.length > 0 &&
    !trimmed.startsWith('preset:') &&
    (trimmed.startsWith('/uploads/') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://'));

  if (isCustomImage) {
    return (
      <div
        className={`${sizeClass} overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0`}
      >
        <img
          src={trimmed}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const presetKey: MnemonicPresetKey = trimmed.startsWith('preset:')
    ? (trimmed.slice('preset:'.length) as MnemonicPresetKey)
    : inferPresetFromIntent(intentTag);

  return (
    <div
      className={`${sizeClass} ${style.softBg} border ${style.border} text-slate-700 dark:text-slate-200 flex items-center justify-center p-2 shrink-0`}
    >
      {renderPresetSvg(presetKey, style.accentHex)}
    </div>
  );
};
