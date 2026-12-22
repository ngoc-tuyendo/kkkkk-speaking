import { exportBlobOrShare, type ExportTransferResult } from '../services/fileTransfer';

export const BRAND_NAME = 'Speaking';
export const BRAND_TAGLINE = 'Luyện cho kkkkk bon mồm';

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
    backgroundFill: '#FAF5E8',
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

function buildBigBenBookDefs(prefix: string): string {
  return `
    <linearGradient id="${prefix}-cover" x1="140" y1="0" x2="1024" y2="1024" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FDFBF4" />
      <stop offset="56%" stop-color="#FAF5E8" />
      <stop offset="100%" stop-color="#F2EBDA" />
    </linearGradient>
    <linearGradient id="${prefix}-spine" x1="0" y1="0" x2="144" y2="1024" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#122756" />
      <stop offset="50%" stop-color="#0B1E4A" />
      <stop offset="100%" stop-color="#081536" />
    </linearGradient>
    <linearGradient id="${prefix}-crease" x1="144" y1="0" x2="168" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#D6CCB6" stop-opacity="0.85" />
      <stop offset="50%" stop-color="#EAE2D0" stop-opacity="0.5" />
      <stop offset="100%" stop-color="#FAF5E8" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="${prefix}-gold" x1="584" y1="148" x2="584" y2="568" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E4A62E" />
      <stop offset="55%" stop-color="#D4901E" />
      <stop offset="100%" stop-color="#BE7A12" />
    </linearGradient>
    <radialGradient id="${prefix}-goldGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.14" />
      <stop offset="100%" stop-color="#FAF5E8" stop-opacity="0" />
    </radialGradient>
    <clipPath id="${prefix}-ribbonClip">
      <path d="M 726 0 L 850 0 L 850 192 L 788 148 L 726 192 Z" />
    </clipPath>
    <linearGradient id="${prefix}-ribbonTop" x1="0" y1="0" x2="0" y2="28" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#071330" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#071330" stop-opacity="0" />
    </linearGradient>`;
}

function buildBigBenBookLayers(prefix: string): string {
  return `
  <rect width="1024" height="1024" fill="#FAF5E8" />
  <rect width="1024" height="1024" fill="url(#${prefix}-cover)" />

  <rect x="0" y="0" width="144" height="1024" fill="url(#${prefix}-spine)" />
  <rect x="128" y="0" width="9" height="1024" fill="#23417C" fill-opacity="0.55" />
  <rect x="0" y="176" width="144" height="8" fill="#D99B26" fill-opacity="0.7" />
  <rect x="0" y="840" width="144" height="8" fill="#D99B26" fill-opacity="0.7" />
  <rect x="144" y="0" width="24" height="1024" fill="url(#${prefix}-crease)" />

  <path d="M 732 0 L 856 0 L 856 198 L 794 154 L 732 198 Z" fill="#0B1E4A" fill-opacity="0.14" />
  <g clip-path="url(#${prefix}-ribbonClip)">
    <rect x="726" y="0" width="124" height="196" fill="#012169" />
    <line x1="714" y1="-14" x2="862" y2="166" stroke="#FFFFFF" stroke-width="22" />
    <line x1="862" y1="-14" x2="714" y2="166" stroke="#FFFFFF" stroke-width="22" />
    <line x1="714" y1="-14" x2="862" y2="166" stroke="#C8102E" stroke-width="9" />
    <line x1="862" y1="-14" x2="714" y2="166" stroke="#C8102E" stroke-width="9" />
    <rect x="772" y="0" width="32" height="196" fill="#FFFFFF" />
    <rect x="726" y="60" width="124" height="32" fill="#FFFFFF" />
    <rect x="779" y="0" width="18" height="196" fill="#C8102E" />
    <rect x="726" y="67" width="124" height="18" fill="#C8102E" />
    <rect x="726" y="0" width="124" height="28" fill="url(#${prefix}-ribbonTop)" />
  </g>

  <ellipse cx="584" cy="378" rx="156" ry="200" fill="url(#${prefix}-goldGlow)" />

  <polygon points="584,148 589,188 579,188" fill="url(#${prefix}-gold)" />
  <path d="M 584 176 L 606 234 L 616 234 L 638 288 L 530 288 L 552 234 L 562 234 Z" fill="url(#${prefix}-gold)" />

  <rect x="522" y="286" width="124" height="44" rx="5" fill="url(#${prefix}-gold)" />
  <rect x="541" y="297" width="16" height="26" rx="8" fill="#FAF5E8" />
  <rect x="576" y="297" width="16" height="26" rx="8" fill="#FAF5E8" />
  <rect x="611" y="297" width="16" height="26" rx="8" fill="#FAF5E8" />

  <rect x="500" y="328" width="168" height="18" rx="6" fill="url(#${prefix}-gold)" />
  <rect x="508" y="344" width="152" height="148" rx="8" fill="url(#${prefix}-gold)" />

  <rect x="522" y="490" width="124" height="72" fill="url(#${prefix}-gold)" />
  <rect x="504" y="554" width="160" height="15" rx="5" fill="url(#${prefix}-gold)" />
  <rect x="544" y="504" width="10" height="44" rx="5" fill="#FAF5E8" fill-opacity="0.82" />
  <rect x="579" y="504" width="10" height="44" rx="5" fill="#FAF5E8" fill-opacity="0.82" />
  <rect x="614" y="504" width="10" height="44" rx="5" fill="#FAF5E8" fill-opacity="0.82" />

  <circle cx="584" cy="418" r="52" fill="#FAF5E8" />
  <circle cx="584" cy="418" r="43" stroke="#D4901E" stroke-opacity="0.45" stroke-width="3" />
  <g stroke="#B87A16" stroke-opacity="0.65" stroke-width="4" stroke-linecap="round">
    <line x1="584" y1="376" x2="584" y2="383" />
    <line x1="626" y1="418" x2="619" y2="418" />
    <line x1="584" y1="460" x2="584" y2="453" />
    <line x1="542" y1="418" x2="549" y2="418" />
  </g>
  <line x1="584" y1="418" x2="561" y2="401" stroke="#0B1E4A" stroke-width="7.5" stroke-linecap="round" />
  <line x1="584" y1="418" x2="613" y2="391" stroke="#0B1E4A" stroke-width="6.5" stroke-linecap="round" />
  <circle cx="584" cy="418" r="5.5" fill="#C8102E" />

  <line x1="398" y1="626" x2="770" y2="626" stroke="#CFCBC0" stroke-width="3.5" stroke-linecap="round" />

  <text
    x="584"
    y="772"
    text-anchor="middle"
    fill="#0B1E4A"
    font-family="Georgia, 'Times New Roman', Times, serif"
    font-size="148"
    font-weight="400"
    letter-spacing="12"
  >kkkkk</text>

  <circle cx="526" cy="852" r="15" fill="#012169" />
  <circle cx="584" cy="852" r="13.5" fill="#FFFFFF" stroke="#012169" stroke-opacity="0.32" stroke-width="3.5" />
  <circle cx="642" cy="852" r="15" fill="#C8102E" />`;
}

/**
 * Generates the canonical full-bleed 1024x1024 square SVG for the Speaking App Icon.
 * Zero outer border-radius so Apple iOS applies its native superellipse squircle mask cleanly.
 */
export function buildAppIconSvg(_variant: 'dark' | 'light' = 'light'): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" fill="none">
  <defs>${buildBigBenBookDefs('uk')}
  </defs>${buildBigBenBookLayers('uk')}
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
  const ringStroke = isDark ? '#FFFFFF' : '#0B1E4A';
  const ringOpacity = isDark ? '0.06' : '0.05';
  const glowColor = isDark ? '#2563EB' : '#D4901E';
  const glowOpacity = isDark ? '0.18' : '0.1';
  const frameStroke = isDark ? '#FFFFFF' : '#0B1E4A';
  const frameOpacity = isDark ? '0.18' : '0.12';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732" fill="none">
  <defs>
    <radialGradient id="splashAura" cx="50%" cy="46%" r="36%">
      <stop offset="0%" stop-color="${glowColor}" stop-opacity="${glowOpacity}" />
      <stop offset="100%" stop-color="${bg}" stop-opacity="0" />
    </radialGradient>${buildBigBenBookDefs('sp')}
    <clipPath id="squircleClip">
      <rect width="1024" height="1024" rx="228" />
    </clipPath>
  </defs>

  <rect width="2732" height="2732" fill="${bg}" />
  <rect width="2732" height="2732" fill="url(#splashAura)" />
  <circle cx="1366" cy="1220" r="410" stroke="${ringStroke}" stroke-opacity="${ringOpacity}" stroke-width="2" />

  <!-- Centered Speaking Big Ben Notebook squircle app icon -->
  <g transform="translate(1156 1010) scale(0.41015625)">
    <g clip-path="url(#squircleClip)">${buildBigBenBookLayers('sp')}
    </g>
    <rect x="2" y="2" width="1020" height="1020" rx="226" stroke="${frameStroke}" stroke-opacity="${frameOpacity}" stroke-width="4" />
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
      ? buildAppIconSvg('light')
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
