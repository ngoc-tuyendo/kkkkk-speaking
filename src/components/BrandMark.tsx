import React, { useId } from 'react';

interface BrandMarkProps {
  className?: string;
  rounded?: 'none' | 'squircle' | 'sm';
  variant?: 'dark' | 'light';
}

/**
 * Crisp inline vector mark for "Speaking":
 * Full-bleed warm ivory hardcover notebook (no outer blue border),
 * deep British navy spine, Union Jack ribbon bookmark tucked at top-right,
 * minimalist golden Big Ben silhouette, slim classic serif "kkkkk",
 * and England Red-White-Red (St. George's Cross) accent dots.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  className = 'w-8 h-8',
  rounded = 'squircle',
}) => {
  const uid = useId().replace(/:/g, '');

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
        {/* Warm cream / ivory hardcover paper gradient */}
        <linearGradient id={`${uid}-cover`} x1="140" y1="0" x2="1024" y2="1024" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDFBF4" />
          <stop offset="56%" stopColor="#FAF5E8" />
          <stop offset="100%" stopColor="#F2EBDA" />
        </linearGradient>

        {/* Deep British Navy book spine gradient */}
        <linearGradient id={`${uid}-spine`} x1="0" y1="0" x2="144" y2="1024" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#122756" />
          <stop offset="50%" stopColor="#0B1E4A" />
          <stop offset="100%" stopColor="#081536" />
        </linearGradient>

        {/* Subtle binding crease shadow beside spine */}
        <linearGradient id={`${uid}-crease`} x1="144" y1="0" x2="168" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D6CCB6" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#EAE2D0" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#FAF5E8" stopOpacity="0" />
        </linearGradient>

        {/* Warm Westminster Gold Big Ben silhouette gradient */}
        <linearGradient id={`${uid}-gold`} x1="584" y1="148" x2="584" y2="568" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E4A62E" />
          <stop offset="55%" stopColor="#D4901E" />
          <stop offset="100%" stopColor="#BE7A12" />
        </linearGradient>

        {/* Soft warm golden halo behind Big Ben */}
        <radialGradient id={`${uid}-goldGlow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#FAF5E8" stopOpacity="0" />
        </radialGradient>

        {/* Clip for top-right Union Jack ribbon bookmark */}
        <clipPath id={`${uid}-ribbonClip`}>
          <path d="M 730 0 L 850 0 L 850 112 Q 850 130 832 130 L 748 130 Q 730 130 730 112 Z" />
        </clipPath>

        {/* Subtle inner top fold shadow on ribbon */}
        <linearGradient id={`${uid}-ribbonTop`} x1="0" y1="0" x2="0" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#071330" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#071330" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* 1. Full-Bleed Cream Hardcover Book */}
      <rect width="1024" height="1024" fill="#FAF5E8" />
      <rect width="1024" height="1024" fill={`url(#${uid}-cover)`} />

      {/* 2. Left British Navy Book Spine + Binding Crease */}
      <rect x="0" y="0" width="144" height="1024" fill={`url(#${uid}-spine)`} />
      <rect x="128" y="0" width="9" height="1024" fill="#23417C" fillOpacity="0.55" />
      <rect x="144" y="0" width="24" height="1024" fill={`url(#${uid}-crease)`} />

      {/* 3. Union Jack Ribbon Bookmark clipped cleanly from top-right edge */}
      <path
        d="M 736 6 L 856 6 L 856 118 Q 856 136 838 136 L 754 136 Q 736 136 736 118 Z"
        fill="#0B1E4A"
        fillOpacity="0.12"
      />
      <g clipPath={`url(#${uid}-ribbonClip)`}>
        <rect x="730" y="0" width="120" height="130" fill="#012169" />
        {/* White diagonal saltire */}
        <line x1="722" y1="-6" x2="858" y2="136" stroke="#FFFFFF" strokeWidth="22" />
        <line x1="858" y1="-6" x2="722" y2="136" stroke="#FFFFFF" strokeWidth="22" />
        {/* England crimson diagonal saltire */}
        <line x1="722" y1="-6" x2="858" y2="136" stroke="#C8102E" strokeWidth="9" />
        <line x1="858" y1="-6" x2="722" y2="136" stroke="#C8102E" strokeWidth="9" />
        {/* White St. George cross */}
        <rect x="774" y="0" width="32" height="130" fill="#FFFFFF" />
        <rect x="730" y="49" width="120" height="32" fill="#FFFFFF" />
        {/* England crimson St. George cross */}
        <rect x="781" y="0" width="18" height="130" fill="#C8102E" />
        <rect x="730" y="56" width="120" height="18" fill="#C8102E" />
        {/* Top tuck shadow */}
        <rect x="730" y="0" width="120" height="28" fill={`url(#${uid}-ribbonTop)`} />
      </g>

      {/* 4. Minimalist Golden Big Ben Silhouette (centered on cream cover at cx=584) */}
      <ellipse cx="584" cy="378" rx="156" ry="200" fill={`url(#${uid}-goldGlow)`} />

      {/* Spire finial needle */}
      <polygon points="584,148 589,188 579,188" fill={`url(#${uid}-gold)`} />

      {/* Stepped Gothic spire roof */}
      <path
        d="M 584 176 L 606 234 L 616 234 L 638 288 L 530 288 L 552 234 L 562 234 Z"
        fill={`url(#${uid}-gold)`}
      />

      {/* Belfry tier with 3 clean Gothic arch cutouts */}
      <rect x="522" y="286" width="124" height="44" rx="5" fill={`url(#${uid}-gold)`} />
      <rect x="541" y="297" width="16" height="26" rx="8" fill="#FAF5E8" />
      <rect x="576" y="297" width="16" height="26" rx="8" fill="#FAF5E8" />
      <rect x="611" y="297" width="16" height="26" rx="8" fill="#FAF5E8" />

      {/* Overhanging cornice lip */}
      <rect x="500" y="328" width="168" height="18" rx="6" fill={`url(#${uid}-gold)`} />

      {/* Square Clock Housing */}
      <rect x="508" y="344" width="152" height="148" rx="8" fill={`url(#${uid}-gold)`} />

      {/* Lower Gothic Tower Shaft + Plinth */}
      <rect x="522" y="490" width="124" height="72" fill={`url(#${uid}-gold)`} />
      <rect x="504" y="554" width="160" height="15" rx="5" fill={`url(#${uid}-gold)`} />
      {/* Slender vertical Gothic shaft flutes */}
      <rect x="544" y="504" width="10" height="44" rx="5" fill="#FAF5E8" fillOpacity="0.82" />
      <rect x="579" y="504" width="10" height="44" rx="5" fill="#FAF5E8" fillOpacity="0.82" />
      <rect x="614" y="504" width="10" height="44" rx="5" fill="#FAF5E8" fillOpacity="0.82" />

      {/* Clean Big Ben Clock Dial cutout */}
      <circle cx="584" cy="418" r="52" fill="#FAF5E8" />
      <circle cx="584" cy="418" r="43" stroke="#D4901E" strokeOpacity="0.45" strokeWidth="3" />
      {/* Subtle 12/3/6/9 cardinal ticks */}
      <g stroke="#B87A16" strokeOpacity="0.65" strokeWidth="4" strokeLinecap="round">
        <line x1="584" y1="376" x2="584" y2="383" />
        <line x1="626" y1="418" x2="619" y2="418" />
        <line x1="584" y1="460" x2="584" y2="453" />
        <line x1="542" y1="418" x2="549" y2="418" />
      </g>
      {/* Crisp British Navy clock hands (10:10 symmetry) + England crimson pin */}
      <line x1="584" y1="418" x2="561" y2="401" stroke="#0B1E4A" strokeWidth="7.5" strokeLinecap="round" />
      <line x1="584" y1="418" x2="613" y2="391" stroke="#0B1E4A" strokeWidth="6.5" strokeLinecap="round" />
      <circle cx="584" cy="418" r="5.5" fill="#C8102E" />

      {/* 5. Delicate Hairline Divider */}
      <line x1="398" y1="626" x2="770" y2="626" stroke="#CFCBC0" strokeWidth="3.5" strokeLinecap="round" />

      {/* 6. Slim Editorial Serif Wordmark "kkkkk" */}
      <text
        x="584"
        y="772"
        textAnchor="middle"
        fill="#0B1E4A"
        fontFamily="Georgia, 'Times New Roman', Times, serif"
        fontSize="148"
        fontWeight="400"
        letterSpacing="12"
      >
        kkkkk
      </text>

      {/* 7. Three England Palette Dots (St. George's Cross: Crimson Red · Crisp White · Crimson Red) */}
      <circle cx="526" cy="852" r="15" fill="#C8102E" />
      <circle cx="584" cy="852" r="13" fill="#FFFFFF" stroke="#C8102E" strokeWidth="5" />
      <circle cx="642" cy="852" r="15" fill="#C8102E" />
    </svg>
  );
};
