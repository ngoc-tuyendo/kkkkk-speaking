import { useCallback, useEffect, useRef, useState } from 'react';

export type SheetVariant = 'modal' | 'drawer';

interface UseIosSheetMotionOptions {
  onClose: () => void;
  variant: SheetVariant;
}

const IOS_SPRING_CURVE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const MOBILE_MEDIA_QUERY = '(max-width: 767px)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// Module-level LIFO stack so Escape always dismisses only the topmost open sheet/modal
const openSheetStack: Array<() => void> = [];
let keydownBound = false;

function handleGlobalEscape(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  const topClose = openSheetStack[openSheetStack.length - 1];
  if (topClose) {
    e.preventDefault();
    topClose();
  }
}

function registerSheetClose(fn: () => void): () => void {
  openSheetStack.push(fn);
  if (!keydownBound && typeof window !== 'undefined') {
    window.addEventListener('keydown', handleGlobalEscape);
    keydownBound = true;
  }
  return () => {
    const idx = openSheetStack.lastIndexOf(fn);
    if (idx !== -1) openSheetStack.splice(idx, 1);
    if (openSheetStack.length === 0 && keydownBound && typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleGlobalEscape);
      keydownBound = false;
    }
  };
}

function isReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

function isMobileSheetViewport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(MOBILE_MEDIA_QUERY).matches
  );
}

/**
 * Checks whether a touch starting inside the sheet body can initiate a downward
 * pull-to-dismiss: true only if every scrollable ancestor inside the sheet is
 * currently scrolled to the very top (`scrollTop <= 1`).
 */
function areScrollableAncestorsAtTop(target: EventTarget | null, boundary: HTMLElement): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    const isScrollable =
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      node.scrollHeight > node.clientHeight + 1;
    if (isScrollable && node.scrollTop > 1) {
      return false;
    }
    node = node.parentElement;
  }
  return true;
}

/**
 * Avoid hijacking native gestures on inputs that need direct touch manipulation
 * (e.g. range sliders, textareas with internal scroll, native selects).
 */
function isDragExcludedTarget(target: EventTarget | null, boundary: HTMLElement): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary) {
    if (node.dataset.sheetHandle === 'true') return false;
    if (node.dataset.sheetNoDrag === 'true') return true;
    const tag = node.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION') return true;
    if (tag === 'INPUT') {
      const inputType = (node as HTMLInputElement).type;
      if (inputType === 'range' || inputType === 'text' || inputType === 'search') {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

function isInsideHandle(target: EventTarget | null, boundary: HTMLElement): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary) {
    if (node.dataset.sheetHandle === 'true') return true;
    node = node.parentElement;
  }
  return false;
}

export function useIosSheetMotion<
  TSheet extends HTMLElement = HTMLDivElement,
  TBackdrop extends HTMLElement = HTMLDivElement,
>({ onClose, variant }: UseIosSheetMotionOptions) {
  const sheetRef = useRef<TSheet | null>(null);
  const backdropRef = useRef<TBackdrop | null>(null);
  const [isClosing, setIsClosing] = useState(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const dragDismissingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  const scheduleFinalClose = useCallback((delayMs: number) => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    if (delayMs <= 0) {
      onCloseRef.current();
      return;
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseRef.current();
    }, delayMs);
  }, []);

  /**
   * Animated close triggered by X button, backdrop tap, handle tap, or Escape.
   */
  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    dragDismissingRef.current = false;

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    if (sheet) {
      sheet.style.transition = '';
      sheet.style.transform = '';
      sheet.style.animation = '';
    }
    if (backdrop) {
      backdrop.style.transition = '';
      backdrop.style.opacity = '';
      backdrop.style.animation = '';
    }

    if (isReducedMotion()) {
      onCloseRef.current();
      return;
    }

    setIsClosing(true);
    const mobile = isMobileSheetViewport();
    const durationMs = mobile ? 250 : variant === 'modal' ? 200 : 220;
    scheduleFinalClose(durationMs);
  }, [scheduleFinalClose, variant]);

  // Register on LIFO Escape stack
  useEffect(() => registerSheetClose(requestClose), [requestClose]);

  // Attach native non-passive touch listeners for iOS-smooth pull-down-to-dismiss
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;

    let startX = 0;
    let startY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocityY = 0;
    let currentDy = 0;
    let fromHandle = false;
    let canDragFromTop = false;
    let mode: 'idle' | 'pending' | 'dragging' | 'scroll' = 'idle';
    let suppressClickUntil = 0;

    const onClickCapture = (e: MouseEvent) => {
      if (performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const clearInlineDragStyles = () => {
      sheet.style.transition = '';
      sheet.style.transform = '';
      const backdrop = backdropRef.current;
      if (backdrop) {
        backdrop.style.transition = '';
        backdrop.style.opacity = '';
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (closingRef.current) return;
      if (!isMobileSheetViewport()) return;
      if (e.touches.length !== 1) return;

      fromHandle = isInsideHandle(e.target, sheet);
      if (!fromHandle && isDragExcludedTarget(e.target, sheet)) {
        mode = 'scroll';
        return;
      }

      canDragFromTop = fromHandle || areScrollableAncestorsAtTop(e.target, sheet);
      if (!canDragFromTop) {
        mode = 'scroll';
        return;
      }

      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      lastY = t.clientY;
      lastTime = performance.now();
      velocityY = 0;
      currentDy = 0;
      mode = 'pending';
    };

    const onTouchMove = (e: TouchEvent) => {
      if (closingRef.current || mode === 'idle' || mode === 'scroll') return;
      if (e.touches.length !== 1) return;

      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (mode === 'pending') {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;

        // Moving upward or predominantly horizontally -> yield to native scroll/gesture
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy) * (fromHandle ? 0.9 : 0.78)) {
          mode = 'scroll';
          return;
        }

        // Re-check scrollTop right when locking in case momentum scroll shifted it
        if (!fromHandle && !areScrollableAncestorsAtTop(e.target, sheet)) {
          mode = 'scroll';
          return;
        }

        mode = 'dragging';
        // Cancel any lingering enter animation so inline transform takes full control
        sheet.style.animation = 'none';
        sheet.style.transition = 'none';
        const backdrop = backdropRef.current;
        if (backdrop) {
          backdrop.style.animation = 'none';
          backdrop.style.transition = 'none';
        }
      }

      if (mode === 'dragging') {
        if (e.cancelable) {
          e.preventDefault();
        }

        const now = performance.now();
        const dt = Math.max(1, now - lastTime);
        const instantVy = (t.clientY - lastY) / dt;
        // Exponential smoothing for responsive, jitter-free flick velocity
        velocityY = velocityY * 0.45 + instantVy * 0.55;
        lastY = t.clientY;
        lastTime = now;

        // Clamp at 0 so the bottom edge never detaches from the bottom of the screen
        currentDy = Math.max(0, dy);
        sheet.style.transform = `translate3d(0, ${currentDy}px, 0)`;

        const backdrop = backdropRef.current;
        if (backdrop) {
          const sheetHeight = Math.max(240, sheet.getBoundingClientRect().height);
          const progress = Math.min(1, currentDy / sheetHeight);
          backdrop.style.opacity = String(Math.max(0, 1 - progress * 0.9));
        }
      }
    };

    const finishDrag = (cancelled: boolean) => {
      if (mode !== 'dragging') {
        mode = 'idle';
        return;
      }
      mode = 'idle';
      suppressClickUntil = performance.now() + 260;

      const sheetHeight = Math.max(240, sheet.getBoundingClientRect().height);
      const distanceThreshold = Math.min(130, sheetHeight * 0.28);
      const shouldDismiss =
        !cancelled &&
        (currentDy >= distanceThreshold || (velocityY >= 0.48 && currentDy >= 24));

      const backdrop = backdropRef.current;

      if (shouldDismiss) {
        closingRef.current = true;
        dragDismissingRef.current = true;
        sheet.style.pointerEvents = 'none';
        if (backdrop) backdrop.style.pointerEvents = 'none';

        if (isReducedMotion()) {
          onCloseRef.current();
          return;
        }

        // Scale exit duration slightly by remaining distance & velocity for natural momentum
        const remainingRatio = Math.max(0.25, 1 - currentDy / sheetHeight);
        const durationMs = Math.round(
          Math.max(160, Math.min(270, 260 * remainingRatio - Math.min(60, velocityY * 35)))
        );

        sheet.style.transition = `transform ${durationMs}ms ${IOS_SPRING_CURVE}`;
        sheet.style.transform = 'translate3d(0, 100%, 0)';

        if (backdrop) {
          backdrop.style.transition = `opacity ${Math.max(140, durationMs - 20)}ms ease-out`;
          backdrop.style.opacity = '0';
        }

        scheduleFinalClose(durationMs);
      } else {
        // Spring cleanly back to resting position
        sheet.style.transition = `transform 300ms ${IOS_SPRING_CURVE}`;
        sheet.style.transform = 'translate3d(0, 0, 0)';

        if (backdrop) {
          backdrop.style.transition = 'opacity 260ms ease-out';
          backdrop.style.opacity = '1';
        }

        window.setTimeout(() => {
          if (!closingRef.current && mode === 'idle') {
            clearInlineDragStyles();
          }
        }, 310);
      }
    };

    const onTouchEnd = () => finishDrag(false);
    const onTouchCancel = () => finishDrag(true);

    sheet.addEventListener('touchstart', onTouchStart, { passive: true });
    sheet.addEventListener('touchmove', onTouchMove, { passive: false });
    sheet.addEventListener('touchend', onTouchEnd, { passive: true });
    sheet.addEventListener('touchcancel', onTouchCancel, { passive: true });
    sheet.addEventListener('click', onClickCapture, true);

    return () => {
      sheet.removeEventListener('touchstart', onTouchStart);
      sheet.removeEventListener('touchmove', onTouchMove);
      sheet.removeEventListener('touchend', onTouchEnd);
      sheet.removeEventListener('touchcancel', onTouchCancel);
      sheet.removeEventListener('click', onClickCapture, true);
    };
  }, [scheduleFinalClose]);

  const sheetClassName = isClosing
    ? variant === 'modal'
      ? 'ios-sheet-exit'
      : 'app-drawer-exit'
    : variant === 'modal'
      ? 'ios-sheet-enter'
      : 'app-drawer-enter';

  const backdropClassName = isClosing ? 'app-backdrop-exit' : 'app-backdrop-enter';

  return {
    sheetRef,
    backdropRef,
    isClosing,
    requestClose,
    sheetClassName,
    backdropClassName,
  };
}
