import { useEffect, useRef, useState, useCallback, type RefObject } from 'react';

export interface ViewportMetrics {
  visibleTop: number;
  visibleBottom: number;
  visibleHeight: number;
  keyboardInset: number;
  isKeyboardOpen: boolean;
}

export function getVisualViewportMetrics(baselineHeight?: number): ViewportMetrics {
  if (typeof window === 'undefined') {
    return {
      visibleTop: 0,
      visibleBottom: 800,
      visibleHeight: 800,
      keyboardInset: 0,
      isKeyboardOpen: false,
    };
  }

  const vv = window.visualViewport;
  const visibleTop = vv ? vv.offsetTop : 0;
  const visibleHeight = vv ? vv.height : window.innerHeight;
  const visibleBottom = visibleTop + visibleHeight;
  const keyboardInset = vv
    ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
    : 0;

  const activeEl = document.activeElement as HTMLElement | null;
  const isInputFocused =
    !!activeEl &&
    (activeEl.tagName === 'INPUT' ||
      activeEl.tagName === 'TEXTAREA' ||
      activeEl.tagName === 'SELECT' ||
      activeEl.isContentEditable);

  const shrunkFromBaseline =
    typeof baselineHeight === 'number' &&
    baselineHeight > 0 &&
    baselineHeight - visibleHeight > 110;

  const isKeyboardOpen = keyboardInset > 80 || (isInputFocused && shrunkFromBaseline);

  return {
    visibleTop,
    visibleBottom,
    visibleHeight,
    keyboardInset,
    isKeyboardOpen,
  };
}

export function ensureElementInVisualViewport(
  el: HTMLElement | null,
  options?: { topPadding?: number; bottomPadding?: number; smooth?: boolean }
) {
  if (!el || typeof window === 'undefined') return;

  const { visibleTop, visibleBottom } = getVisualViewportMetrics();
  const topPadding = options?.topPadding ?? 16;
  const bottomPadding = options?.bottomPadding ?? 24;
  const behavior: ScrollBehavior = options?.smooth === false ? 'auto' : 'smooth';

  const rect = el.getBoundingClientRect();
  const safeTop = visibleTop + topPadding;
  const safeBottom = visibleBottom - bottomPadding;

  let delta = 0;
  if (rect.bottom > safeBottom) {
    delta = rect.bottom - safeBottom;
  } else if (rect.top < safeTop) {
    delta = rect.top - safeTop;
  }

  if (Math.abs(delta) > 2) {
    window.scrollBy({
      top: delta,
      behavior,
    });
  }
}

export function useVisualViewportKeyboard(containerRef: RefObject<HTMLElement | null>) {
  const baselineRef = useRef<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 0,
    height: typeof window !== 'undefined' ? (window.visualViewport?.height ?? window.innerHeight) : 0,
  });

  const [metrics, setMetrics] = useState<ViewportMetrics>(() =>
    getVisualViewportMetrics(baselineRef.current.height)
  );
  const wasKeyboardOpenRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const syncFocusedElement = useCallback(
    (smooth = true) => {
      const container = containerRef.current;
      const activeEl = document.activeElement as HTMLElement | null;
      if (!container || !activeEl || !container.contains(activeEl)) return;

      const isTextControl =
        activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT';

      if (!isTextControl) return;

      // Give extra bottom room while typing so cursor & focus ring never touch keyboard
      ensureElementInVisualViewport(activeEl, {
        topPadding: 20,
        bottomPadding: 28,
        smooth,
      });
    },
    [containerRef]
  );

  const updateMetrics = useCallback(() => {
    const currentWidth = window.innerWidth;
    const currentVisibleHeight = window.visualViewport?.height ?? window.innerHeight;

    // Reset baseline if orientation/viewport width changed or keyboard is closed and viewport grew
    if (Math.abs(currentWidth - baselineRef.current.width) > 40) {
      baselineRef.current = { width: currentWidth, height: currentVisibleHeight };
    } else if (currentVisibleHeight > baselineRef.current.height) {
      baselineRef.current.height = currentVisibleHeight;
    }

    const next = getVisualViewportMetrics(baselineRef.current.height);
    setMetrics(next);

    if (wasKeyboardOpenRef.current && !next.isKeyboardOpen) {
      // Keyboard just closed: ensure scroll doesn't sit past the bottom of restored viewport
      window.requestAnimationFrame(() => {
        const maxScroll = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight
        );
        if (window.scrollY > maxScroll) {
          window.scrollTo({ top: maxScroll, behavior: 'smooth' });
        }
      });
    }

    wasKeyboardOpenRef.current = next.isKeyboardOpen;

    if (next.isKeyboardOpen) {
      syncFocusedElement(true);
    }
  }, [syncFocusedElement]);

  useEffect(() => {
    const vv = window.visualViewport;

    const handleViewportChange = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = window.requestAnimationFrame(() => {
        updateMetrics();
      });
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !containerRef.current?.contains(target)) return;
      if (
        target.tagName !== 'INPUT' &&
        target.tagName !== 'TEXTAREA' &&
        target.tagName !== 'SELECT'
      ) {
        return;
      }

      clearTimers();
      // Sync immediately and after virtual keyboard animation phases
      rafRef.current = window.requestAnimationFrame(() => {
        updateMetrics();
        syncFocusedElement(true);
      });
      timersRef.current.push(
        window.setTimeout(() => {
          updateMetrics();
          syncFocusedElement(true);
        }, 160),
        window.setTimeout(() => {
          updateMetrics();
          syncFocusedElement(true);
        }, 340)
      );
    };

    const handleFocusOut = () => {
      timersRef.current.push(
        window.setTimeout(() => {
          updateMetrics();
        }, 180)
      );
    };

    const handleTyping = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target || !containerRef.current?.contains(target)) return;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = window.requestAnimationFrame(() => {
        syncFocusedElement(true);
      });
    };

    vv?.addEventListener('resize', handleViewportChange);
    vv?.addEventListener('scroll', handleViewportChange);
    window.addEventListener('resize', handleViewportChange);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    document.addEventListener('input', handleTyping);

    return () => {
      clearTimers();
      vv?.removeEventListener('resize', handleViewportChange);
      vv?.removeEventListener('scroll', handleViewportChange);
      window.removeEventListener('resize', handleViewportChange);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      document.removeEventListener('input', handleTyping);
    };
  }, [clearTimers, containerRef, syncFocusedElement, updateMetrics]);

  return metrics;
}
