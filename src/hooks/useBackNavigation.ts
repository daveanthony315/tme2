import { useEffect, useRef } from 'react';

interface BackHandlerEntry {
  id: number;
  priority: number;
  handler: () => boolean | void;
}

const GUARD_STATE = { __thdrGuard: true } as const;

let nextHandlerId = 1;
const registeredHandlers = new Map<number, BackHandlerEntry>();

function isGuardState(state: unknown): boolean {
  return Boolean(
    state &&
      typeof state === 'object' &&
      (state as { __thdrGuard?: boolean }).__thdrGuard === true
  );
}

/**
 * Ensures the browser history always has an active in-app guard sentinel on top.
 * When the phone's hardware/gesture Back button is pressed, Chrome pops to the
 * base entry inside the app instead of closing the tab or navigating out.
 */
export function ensureHistoryGuard(): void {
  if (typeof window === 'undefined' || typeof window.history === 'undefined') return;
  try {
    if (isGuardState(window.history.state)) return;
    const baseState =
      window.history.state && typeof window.history.state === 'object'
        ? { ...(window.history.state as Record<string, unknown>), __thdrBase: true }
        : { __thdrBase: true };
    window.history.replaceState(baseState, '', window.location.href);
    window.history.pushState(GUARD_STATE, '', window.location.href);
  } catch {
    // Ignore history API restrictions in sandboxed preview iframes
  }
}

/**
 * Safely updates the current URL query string without erasing the active back-guard state.
 */
export function replaceUrlPreservingGuard(nextUrl: string): void {
  if (typeof window === 'undefined' || typeof window.history === 'undefined') return;
  try {
    const preservedState = isGuardState(window.history.state)
      ? window.history.state
      : GUARD_STATE;
    window.history.replaceState(preservedState, '', nextUrl);
  } catch {
    // Ignore sandboxed iframe errors
  }
}

/**
 * Runs the highest-priority active in-app back handler.
 * Returns true if an in-app screen/modal/drawer handled the back navigation.
 */
export function dispatchInAppBack(): boolean {
  const ordered = Array.from(registeredHandlers.values()).sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.id - a.id;
  });

  for (const entry of ordered) {
    const result = entry.handler();
    if (result !== false) {
      return true;
    }
  }
  return false;
}

/**
 * Registers a component-level back handler (e.g. close modal, close drawer,
 * step back from sub-view, or step back through route/section history).
 * Higher priority runs first (Modals: 100, Drawers: 80, Sub-views: 60, Routes: 40, Sections: 30, Modes: 20).
 */
export function useBackHandler(
  active: boolean,
  onBack: () => boolean | void,
  priority = 50
): void {
  const handlerRef = useRef(onBack);
  handlerRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    ensureHistoryGuard();
    const id = nextHandlerId++;
    registeredHandlers.set(id, {
      id,
      priority,
      handler: () => handlerRef.current(),
    });
    return () => {
      registeredHandlers.delete(id);
    };
  }, [active, priority]);
}

/**
 * Installs the single app-wide browser/phone Back button interceptor.
 * Guarantees hitting Back on mobile navigates smoothly inside the app and
 * never accidentally exits the workspace or logs the user out.
 */
export function useGlobalPhoneBackGuard(onRootBack?: () => void): void {
  const rootBackRef = useRef(onRootBack);
  rootBackRef.current = onRootBack;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    ensureHistoryGuard();

    // Re-arm guard after any user interaction so mobile Chrome always honors pushState
    const rearmOnInteraction = () => {
      if (!isGuardState(window.history.state)) {
        ensureHistoryGuard();
      }
    };

    const handlePopState = () => {
      // Immediately re-push the guard entry so subsequent back presses stay inside the app
      try {
        window.history.pushState(GUARD_STATE, '', window.location.href);
      } catch {
        // Ignore sandboxed iframe errors
      }

      const handled = dispatchInAppBack();
      if (!handled) {
        rootBackRef.current?.();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pointerdown', rearmOnInteraction, { passive: true });
    window.addEventListener('keydown', rearmOnInteraction, { passive: true });

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pointerdown', rearmOnInteraction);
      window.removeEventListener('keydown', rearmOnInteraction);
    };
  }, []);
}
