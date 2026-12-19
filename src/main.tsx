import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {clearDevServiceWorkersAndCaches} from './utils/lazyWithRetry';
import {isBareApexDomain, isFieldPwaAllowedContext} from './utils/hostRouting';

// Redirect bare apex domains (e.g., thehousedrcny.com -> www.thehousedrcny.com) immediately
if (typeof window !== 'undefined' && isBareApexDomain(window.location.hostname)) {
  const target = `https://www.${window.location.hostname}${window.location.pathname}${window.location.search}${window.location.hash}`;
  window.location.replace(target);
}

// Enforce strict locked viewport with zero pinch-zoom, double-tap zoom, or browser zoom gestures
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  let lastTouchEndAt = 0;

  document.addEventListener(
    'touchstart',
    (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  document.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  document.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      const now = Date.now();
      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest('button, a, input, select, textarea, label, [role="button"]')
      );
      if (!isInteractive && now - lastTouchEndAt <= 300) {
        e.preventDefault();
      }
      lastTouchEndAt = now;
    },
    { passive: false }
  );

  const preventGesture = (e: Event) => e.preventDefault();
  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });

  window.addEventListener(
    'wheel',
    (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '-' || e.key === '=' || e.key === '0')) {
      e.preventDefault();
    }
  });
}

if ('serviceWorker' in navigator) {
  const allowFieldPwa =
    import.meta.env.PROD &&
    isFieldPwaAllowedContext(
      window.location.hostname,
      window.location.search,
      window.location.pathname
    );
  if (allowFieldPwa) {
    registerSW({
      immediate: true,
    });
  } else {
    void clearDevServiceWorkersAndCaches();
  }
}

createRoot(document.getElementById('root')!).render(<App />);
