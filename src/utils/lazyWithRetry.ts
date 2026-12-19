import { ComponentType, LazyExoticComponent, lazy } from 'react';

const RETRY_RELOAD_KEY = 'thdr_lazy_reload_at';
const RELOAD_COOLDOWN_MS = 15000;

export function isDynamicImportError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === 'string'
        ? error
        : String(error ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\w-]+ failed|ChunkLoadError|Outdated Optimize Dep/i.test(
    msg
  );
}

export async function clearDevServiceWorkersAndCaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
  } catch {
    // Ignore SW cleanup errors in restricted browser contexts
  }
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => /workbox|vite-pwa|precache/i.test(key))
          .map((key) => caches.delete(key))
      );
    }
  } catch {
    // Ignore CacheStorage cleanup errors
  }
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  label = 'workspace module'
): LazyExoticComponent<T> {
  return lazy(async (): Promise<{ default: T }> => {
    const backoffDelaysMs = [0, 350, 900];
    let lastError: unknown;

    for (let attempt = 0; attempt < backoffDelaysMs.length; attempt++) {
      const delay = backoffDelaysMs[attempt];
      if (delay > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, delay));
      }
      try {
        const mod = await importer();
        try {
          window.sessionStorage.removeItem(RETRY_RELOAD_KEY);
        } catch {
          // Ignore storage restrictions
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err)) {
          throw err;
        }
      }
    }

    if (typeof window !== 'undefined' && isDynamicImportError(lastError)) {
      if (import.meta.env.DEV) {
        await clearDevServiceWorkersAndCaches();
      }
      try {
        const lastReload = Number(window.sessionStorage.getItem(RETRY_RELOAD_KEY) || '0');
        if (!Number.isFinite(lastReload) || Date.now() - lastReload > RELOAD_COOLDOWN_MS) {
          window.sessionStorage.setItem(RETRY_RELOAD_KEY, String(Date.now()));
          window.location.reload();
          return await new Promise<{ default: T }>(() => {});
        }
      } catch {
        // Fall through to ErrorBoundary with manual retry UI
      }
    }

    console.error(`[lazyWithRetry] Failed to load ${label}:`, lastError);
    throw lastError;
  });
}
