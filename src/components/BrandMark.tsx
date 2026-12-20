import React, { useId } from 'react';

interface BrandMarkProps {
  className?: string;
  rounded?: 'none' | 'squircle' | 'sm';
  variant?: 'dark' | 'light';
}

/**
 * Crisp inline vector mark for "kkkkk":
 * Full-bleed indigo-slate gradient with a geometric fine-lined "k"
 * connecting 3 luminous chunk nodes (Sky #38BDF8, Orange #FB923C, Purple #C084FC).
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'w-8 h-8',
  rounded = 'squircle',
  variant = 'dark',
}) => {
  const uid = useId().replace(/:/g, '');
  const isLight = variant === 'light';
  const bgStart = isLight ? '#1E293B' : '#0F172A';
  const bgMid = isLight ? '#273558' : '#1E293B';
  const bgEnd = isLight ? '#3730A3' : '#312E81';

  const radiusClass =
    rounded === 'none'
      ? 'rounded-none'
      : rounded === 'sm'
        ? 'rounded-[22%]'
        : 'rounded-[22.5%]';

  return (
    <svg
      viewBox="0 0 1024 1024"
      fill="none"
      aria-hidden="true"
      className={`${className} ${radiusClass} overflow-hidden shrink-0 select-none`}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1024" y2="1024" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={bgStart} />
          <stop offset="52%" stopColor={bgMid} />
          <stop offset="100%" stopColor={bgEnd} />
        </linearGradient>
        <radialGradient id={`${uid}-ambient`} cx="50%" cy="48%" r="52%">
          <stop offset="0%" stopColor="#6366F1" stopOpacity="0.28" />
          <stop offset="62%" stopColor="#1E293B" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-stem`} x1="340" y1="246" x2="340" y2="778" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={`${uid}-top`} x1="340" y1="566" x2="674" y2="300" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="55%" stopColor="#FDBA74" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={`${uid}-bot`} x1="460" y1="470" x2="684" y2="742" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#C084FC" />
        </linearGradient>
        <radialGradient id={`${uid}-gb`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-go`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FB923C" stopOpacity="0.7" />
          <stop offset="50%" stopColor="#FB923C" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FB923C" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-gp`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#C084FC" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#C084FC" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#C084FC" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="1024" height="1024" fill={bgStart} />
      <rect width="1024" height="1024" fill={`url(#${uid}-bg)`} />
      <rect width="1024" height="1024" fill={`url(#${uid}-ambient)`} />
      <circle cx="512" cy="512" r="364" stroke="#FFFFFF" strokeOpacity="0.07" strokeWidth="4" />
      <path
        d="M 674 300 Q 758 520 684 742"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray="12 20"
      />

      <path d="M 340 246 L 340 778" stroke={`url(#${uid}-stem)`} strokeWidth="48" strokeLinecap="round" />
      <path
        d="M 340 566 L 674 300"
        stroke={`url(#${uid}-top)`}
        strokeWidth="38"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 460 470 L 684 742"
        stroke={`url(#${uid}-bot)`}
        strokeWidth="38"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <circle cx="674" cy="300" r="102" fill={`url(#${uid}-gb)`} />
      <circle cx="674" cy="300" r="46" fill="#38BDF8" />
      <circle cx="674" cy="300" r="18" fill="#E0F2FE" />

      <circle cx="460" cy="470" r="112" fill={`url(#${uid}-go)`} />
      <circle cx="460" cy="470" r="50" fill="#FB923C" />
      <circle cx="460" cy="470" r="20" fill="#FFEDD5" />

      <circle cx="684" cy="742" r="102" fill={`url(#${uid}-gp)`} />
      <circle cx="684" cy="742" r="46" fill="#C084FC" />
      <circle cx="684" cy="742" r="18" fill="#F3E8FF" />
    </svg>
  );
};
