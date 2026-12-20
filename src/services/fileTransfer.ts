export type ExportTransferResult = 'shared' | 'downloaded' | 'cancelled';

function isTouchOrIosEnvironment(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isCapacitor =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'capacitor:' || 'Capacitor' in window);
  return isIos || isCapacitor || navigator.maxTouchPoints > 1;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  try {
    if (
      typeof window !== 'undefined' &&
      window.isSecureContext &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.writeText
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for iOS Safari / WKWebView / HTTP LAN contexts
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('aria-hidden', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.width = '1px';
    textarea.style.height = '1px';
    textarea.style.padding = '0';
    textarea.style.border = 'none';
    textarea.style.outline = 'none';
    textarea.style.boxShadow = 'none';
    textarea.style.background = 'transparent';
    textarea.style.fontSize = '16px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);

    const prevReadOnly = textarea.readOnly;
    const prevContentEditable = textarea.contentEditable;
    textarea.contentEditable = 'true';
    textarea.readOnly = false;
    textarea.focus({ preventScroll: true });

    const range = document.createRange();
    range.selectNodeContents(textarea);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    textarea.setSelectionRange(0, text.length);

    const ok = document.execCommand('copy');

    selection?.removeAllRanges();
    textarea.readOnly = prevReadOnly;
    textarea.contentEditable = prevContentEditable;
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function readTextFromClipboard(): Promise<string> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
    return await navigator.clipboard.readText();
  }
  throw new Error('Clipboard blocked — long-press field and tap Paste.');
}

/**
 * Exports a JSON/Markdown/CSV payload cleanly across both iOS Capacitor (Web Share Sheet)
 * and Desktop browsers (classic file download).
 */
export async function exportFileOrShare(options: {
  filename: string;
  mimeType: string;
  title: string;
  content: string;
  preferShareSheet?: boolean;
}): Promise<ExportTransferResult> {
  const { filename, mimeType, title, content, preferShareSheet } = options;
  const shouldTryShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    (preferShareSheet || isTouchOrIosEnvironment());

  if (shouldTryShare) {
    // 1. Try native Share Sheet with File attachment (saves directly to iOS Files / AirDrop)
    try {
      if (typeof File !== 'undefined') {
        const file = new File([content], filename, { type: mimeType });
        const canShareFiles =
          typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
        if (canShareFiles) {
          await navigator.share({ title, files: [file] });
          return 'shared';
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
    }

    // 2. Fallback to text share (ideal for Apple Notes on iOS)
    try {
      await navigator.share({ title, text: content });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  // 3. Desktop classic Blob download fallback
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

/**
 * Exports a binary Blob (e.g. PNG generated from HTML5 Canvas) via iOS Share Sheet
 * on touch/iOS devices or standard file download on desktop browsers.
 */
export async function exportBlobOrShare(options: {
  filename: string;
  mimeType: string;
  title: string;
  blob: Blob;
  preferShareSheet?: boolean;
}): Promise<ExportTransferResult> {
  const { filename, mimeType, title, blob, preferShareSheet } = options;
  const shouldTryShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    (preferShareSheet || isTouchOrIosEnvironment());

  if (shouldTryShare && typeof File !== 'undefined') {
    try {
      const file = new File([blob], filename, { type: mimeType });
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
      if (canShareFiles) {
        await navigator.share({ title, files: [file] });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}

