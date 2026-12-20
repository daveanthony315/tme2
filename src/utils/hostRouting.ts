import { normalizeHostname } from '../types/cloudModels';

export function isPreviewOrLocalHost(host: string): boolean {
  const h = normalizeHostname(host);
  return (
    !h ||
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h.endsWith('.run.app') ||
    h.endsWith('.web.app') ||
    h.endsWith('.firebaseapp.com') ||
    h.endsWith('.googleusercontent.com') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(h)
  );
}

export function isDedicatedFieldHost(host: string): boolean {
  const h = normalizeHostname(host);
  return (
    h.startsWith('tme.') ||
    h.startsWith('field.') ||
    h.startsWith('app.') ||
    h.startsWith('crew.')
  );
}

/**
 * Detects a bare two-label apex domain (e.g. `thehousedrcny.com`) that should
 * permanently redirect to `www.<domain>` (`www.thehousedrcny.com`).
 */
export function isBareApexDomain(host: string): boolean {
  const h = normalizeHostname(host);
  if (!h || isPreviewOrLocalHost(h) || isDedicatedFieldHost(h) || h.startsWith('www.')) {
    return false;
  }
  const parts = h.split('.').filter(Boolean);
  return parts.length === 2;
}

/**
 * Returns true on custom customer-facing website hosts (such as `www.thehousedrcny.com`
 * or `thehousedrcny.com`), where only the customer storefront, shared proposal view, and
 * privacy policy are permitted—never internal Field App, Admin, or Owner screens.
 */
export function isPublicStorefrontHost(host: string): boolean {
  const h = normalizeHostname(host);
  if (!h || isPreviewOrLocalHost(h) || isDedicatedFieldHost(h)) {
    return false;
  }
  return true;
}

/**
 * PWA manifest + Service Worker registration is permitted ONLY on dedicated Field App
 * subdomains (`tme.*`, `field.*`, `app.*`, `crew.*`) or explicit standalone Field launch routes
 * in preview/local environments—never on public customer storefront domains.
 */
export function isFieldPwaAllowedContext(
  host: string,
  search: string = '',
  pathname: string = '/'
): boolean {
  const h = normalizeHostname(host);
  if (isDedicatedFieldHost(h)) {
    return true;
  }
  if (!isPreviewOrLocalHost(h)) {
    return false;
  }
  try {
    const params = new URLSearchParams(search);
    const cleanPath = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
    return (
      params.get('mode') === 'field' ||
      params.get('standalone') === '1' ||
      params.get('launch') === 'field' ||
      cleanPath === '/field' ||
      cleanPath === '/app'
    );
  } catch {
    return false;
  }
}

/**
 * Resolves the dedicated Field App origin for any host. When currently on a public
 * domain such as `www.thehousedrcny.com` or `thehousedrcny.com`, maps cleanly to
 * `https://tme.thehousedrcny.com`; otherwise preserves the current origin.
 */
export function resolveFieldAppOrigin(): string {
  if (typeof window === 'undefined') return '';
  const h = normalizeHostname(window.location.hostname);
  if (isPreviewOrLocalHost(h) || isDedicatedFieldHost(h)) {
    return window.location.origin;
  }
  const rootDomain = h.startsWith('www.') ? h.slice(4) : h;
  return `${window.location.protocol}//tme.${rootDomain}`;
}
