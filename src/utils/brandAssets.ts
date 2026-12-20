import { exportBlobOrShare, type ExportTransferResult } from '../services/fileTransfer';

export const BRAND_NAME = 'kkkkk';
export const BRAND_TAGLINE = 'Think in Chunks · Speak Naturally';

export type BrandAssetKind = 'icon-only' | 'splash' | 'splash-dark';

export interface BrandAssetSpec {
  kind: BrandAssetKind;
  filename: string;
  label: string;
  dimensions: string;
  size: number;
  backgroundFill: string;
  description: string;
}

export const IOS_BRAND_ASSET_SPECS: BrandAssetSpec[] = [
  {
    kind: 'icon-only',
    filename: 'icon-only.png',
    label: 'App Icon',
    dimensions: '1024 × 1024',
    size: 1024,
    backgroundFill: '#0F172A',
    description: 'Opaque square · Xcode',
  },
  {
    kind: 'splash',
    filename: 'splash.png',
    label: 'Splash Light',
    dimensions: '2732 × 2732',
    size: 2732,
    backgroundFill: '#F8FAFC',
    description: 'Light splash (#F8FAFC)',
  },
  {
    kind: 'splash-dark',
    filename: 'splash-dark.png',
    label: 'Splash Dark',
    dimensions: '2732 × 2732',
    size: 2732,
    backgroundFill: '#0F172A',
    description: 'Dark splash (#0F172A)',
  },
];

/**
 * Generates the canonical full-bleed 1024x1024 square SVG for the kkkkk App Icon.
 * Zero outer border-radius so Apple iOS applies its native superellipse squircle mask cleanly.
 */
export function buildAppIconSvg(variant: 'dark' | 'light' = 'dark'): string {
  const isLight = variant === 'light';
  const bgStart = isLight ? '#1E293B' : '#0F172A';
  const bgMid = isLight ? '#273558' : '#1E293B';
  const bgEnd = isLight ? '#3730A3' : '#312E81';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" fill="none">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1024" y2="1024" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${bgStart}" />
      <stop offset="52%" stop-color="${bgMid}" />
      <stop offset="100%" stop-color="${bgEnd}" />
    </linearGradient>
    <radialGradient id="ambientGlow" cx="50%" cy="48%" r="52%">
      <stop offset="0%" stop-color="#6366F1" stop-opacity="0.28" />
      <stop offset="62%" stop-color="#1E293B" stop-opacity="0.06" />
      <stop offset="100%" stop-color="#0F172A" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="stemGrad" x1="340" y1="246" x2="340" y2="778" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="100%" stop-color="#CBD5E1" />
    </linearGradient>
    <linearGradient id="armTopGrad" x1="340" y1="566" x2="674" y2="300" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E2E8F0" />
      <stop offset="55%" stop-color="#FDBA74" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
    <linearGradient id="armBottomGrad" x1="460" y1="470" x2="684" y2="742" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FB923C" />
      <stop offset="100%" stop-color="#C084FC" />
    </linearGradient>
    <radialGradient id="glowBlue" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.65" />
      <stop offset="50%" stop-color="#38BDF8" stop-opacity="0.18" />
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="glowOrange" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FB923C" stop-opacity="0.7" />
      <stop offset="50%" stop-color="#FB923C" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#FB923C" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="glowPurple" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#C084FC" stop-opacity="0.65" />
      <stop offset="50%" stop-color="#C084FC" stop-opacity="0.18" />
      <stop offset="100%" stop-color="#C084FC" stop-opacity="0" />
    </radialGradient>
  </defs>

  <!-- Full-bleed opaque square background (iOS crops squircle natively) -->
  <rect width="1024" height="1024" fill="${bgStart}" />
  <rect width="1024" height="1024" fill="url(#bgGrad)" />
  <rect width="1024" height="1024" fill="url(#ambientGlow)" />

  <!-- Subtle architectural framing ring -->
  <circle cx="512" cy="512" r="364" stroke="#FFFFFF" stroke-opacity="0.06" stroke-width="2" />

  <!-- Subtle Mindmap connector arc linking the 3 chunk nodes -->
  <path
    d="M 674 300 Q 758 520 684 742"
    stroke="#FFFFFF"
    stroke-opacity="0.15"
    stroke-width="6"
    stroke-linecap="round"
    stroke-dasharray="10 18"
  />

  <!-- Stylized geometric fine-lined 'k' -->
  <path
    d="M 340 246 L 340 778"
    stroke="url(#stemGrad)"
    stroke-width="44"
    stroke-linecap="round"
  />
  <path
    d="M 340 566 L 674 300"
    stroke="url(#armTopGrad)"
    stroke-width="34"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
  <path
    d="M 460 470 L 684 742"
    stroke="url(#armBottomGrad)"
    stroke-width="34"
    stroke-linecap="round"
    stroke-linejoin="round"
  />

  <!-- Node 1: Opener Chunk (Sky Blue #38BDF8) -->
  <circle cx="674" cy="300" r="102" fill="url(#glowBlue)" />
  <circle cx="674" cy="300" r="44" fill="#38BDF8" />
  <circle cx="674" cy="300" r="17" fill="#E0F2FE" />

  <!-- Node 2: Core Chunk (Orange #FB923C) -->
  <circle cx="460" cy="470" r="112" fill="url(#glowOrange)" />
  <circle cx="460" cy="470" r="48" fill="#FB923C" />
  <circle cx="460" cy="470" r="19" fill="#FFEDD5" />

  <!-- Node 3: Closer Chunk (Purple #C084FC) -->
  <circle cx="684" cy="742" r="102" fill="url(#glowPurple)" />
  <circle cx="684" cy="742" r="44" fill="#C084FC" />
  <circle cx="684" cy="742" r="17" fill="#F3E8FF" />
</svg>`;
}

/**
 * Generates the canonical 2732x2732 Apple LaunchScreen / Capacitor Splash SVG.
 * Centered within the safe 1200x1200 core zone so all iPhone & iPad aspect ratios crop cleanly.
 */
export function buildSplashSvg(theme: 'light' | 'dark'): string {
  const isDark = theme === 'dark';
  const bg = isDark ? '#0F172A' : '#F8FAFC';
  const titleColor = isDark ? '#F8FAFC' : '#0F172A';
  const subColor = isDark ? '#94A3B8' : '#64748B';
  const ringStroke = isDark ? '#FFFFFF' : '#0F172A';
  const ringOpacity = isDark ? '0.05' : '0.04';
  const glowColor = isDark ? '#4F46E5' : '#6366F1';
  const glowOpacity = isDark ? '0.18' : '0.09';

  // Embedded squircle icon centered at (1366, 1220), size 420x420 -> origin (1156, 1010)
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732" fill="none">
  <defs>
    <radialGradient id="splashAura" cx="50%" cy="46%" r="36%">
      <stop offset="0%" stop-color="${glowColor}" stop-opacity="${glowOpacity}" />
      <stop offset="100%" stop-color="${bg}" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="tileGrad" x1="0" y1="0" x2="1024" y2="1024" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="52%" stop-color="#1E293B" />
      <stop offset="100%" stop-color="#312E81" />
    </linearGradient>
    <linearGradient id="spStem" x1="340" y1="246" x2="340" y2="778" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="100%" stop-color="#CBD5E1" />
    </linearGradient>
    <linearGradient id="spTop" x1="340" y1="566" x2="674" y2="300" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E2E8F0" />
      <stop offset="55%" stop-color="#FDBA74" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
    <linearGradient id="spBot" x1="460" y1="470" x2="684" y2="742" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FB923C" />
      <stop offset="100%" stop-color="#C084FC" />
    </linearGradient>
    <radialGradient id="spGlowBlue" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.65" />
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="spGlowOrange" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FB923C" stop-opacity="0.7" />
      <stop offset="100%" stop-color="#FB923C" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="spGlowPurple" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#C084FC" stop-opacity="0.65" />
      <stop offset="100%" stop-color="#C084FC" stop-opacity="0" />
    </radialGradient>
    <clipPath id="squircleClip">
      <rect width="1024" height="1024" rx="228" />
    </clipPath>
  </defs>

  <rect width="2732" height="2732" fill="${bg}" />
  <rect width="2732" height="2732" fill="url(#splashAura)" />
  <circle cx="1366" cy="1220" r="410" stroke="${ringStroke}" stroke-opacity="${ringOpacity}" stroke-width="2" />

  <!-- Centered kkkkk squircle app icon -->
  <g transform="translate(1156 1010) scale(0.41015625)">
    <g clip-path="url(#squircleClip)">
      <rect width="1024" height="1024" fill="url(#tileGrad)" />
      <circle cx="512" cy="512" r="364" stroke="#FFFFFF" stroke-opacity="0.06" stroke-width="2" />
      <path d="M 674 300 Q 758 520 684 742" stroke="#FFFFFF" stroke-opacity="0.15" stroke-width="6" stroke-linecap="round" stroke-dasharray="10 18" />
      <path d="M 340 246 L 340 778" stroke="url(#spStem)" stroke-width="44" stroke-linecap="round" />
      <path d="M 340 566 L 674 300" stroke="url(#spTop)" stroke-width="34" stroke-linecap="round" />
      <path d="M 460 470 L 684 742" stroke="url(#spBot)" stroke-width="34" stroke-linecap="round" />
      <circle cx="674" cy="300" r="102" fill="url(#spGlowBlue)" />
      <circle cx="674" cy="300" r="44" fill="#38BDF8" />
      <circle cx="674" cy="300" r="17" fill="#E0F2FE" />
      <circle cx="460" cy="470" r="112" fill="url(#spGlowOrange)" />
      <circle cx="460" cy="470" r="48" fill="#FB923C" />
      <circle cx="460" cy="470" r="19" fill="#FFEDD5" />
      <circle cx="684" cy="742" r="102" fill="url(#spGlowPurple)" />
      <circle cx="684" cy="742" r="44" fill="#C084FC" />
      <circle cx="684" cy="742" r="17" fill="#F3E8FF" />
    </g>
    <rect x="2" y="2" width="1020" height="1020" rx="226" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="4" />
  </g>

  <!-- Crisp wordmark + tagline -->
  <text
    x="1366"
    y="1560"
    text-anchor="middle"
    fill="${titleColor}"
    font-family="'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif"
    font-size="112"
    font-weight="800"
    letter-spacing="-3"
  >${BRAND_NAME}</text>

  <text
    x="1366"
    y="1644"
    text-anchor="middle"
    fill="${subColor}"
    font-family="'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif"
    font-size="40"
    font-weight="500"
    letter-spacing="1.2"
  >${BRAND_TAGLINE}</text>
</svg>`;
}

/**
 * Renders any SVG string onto an offscreen HTML5 Canvas at exact pixel dimensions
 * with an opaque background fill first (required for Apple Xcode icon-only.png).
 */
export async function renderSvgToPngBlob(
  svgString: string,
  size: number,
  opaqueBackgroundFill: string
): Promise<Blob> {
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('SVG render failed.'));
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D unavailable.');
    }

    // Solid background fill first to guarantee zero transparency
    ctx.fillStyle = opaqueBackgroundFill;
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, size, size);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('PNG encode failed.'));
        },
        'image/png',
        1
      );
    });

    return pngBlob;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export async function exportIosBrandPngAsset(
  kind: BrandAssetKind,
  preferShareSheet = false
): Promise<ExportTransferResult> {
  const spec = IOS_BRAND_ASSET_SPECS.find((s) => s.kind === kind);
  if (!spec) {
    throw new Error('Invalid asset kind.');
  }

  const svg =
    kind === 'icon-only'
      ? buildAppIconSvg('dark')
      : kind === 'splash'
        ? buildSplashSvg('light')
        : buildSplashSvg('dark');

  const blob = await renderSvgToPngBlob(svg, spec.size, spec.backgroundFill);
  return await exportBlobOrShare({
    filename: spec.filename,
    mimeType: 'image/png',
    title: `${BRAND_NAME} ${spec.label} (${spec.dimensions})`,
    blob,
    preferShareSheet,
  });
}
