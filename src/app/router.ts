import { useCallback, useEffect, useState } from 'react';

export type RouteId =
  | 'home'
  | 'plan'
  | 'catalog'
  | 'orders'
  | 'auto-order'
  | 'budget'
  | 'nutrition'
  | 'rewards'
  | 'notifications'
  | 'support'
  | 'profile'
  | 'admin'
  | 'onboarding'
  | 'restaurant'
  | 'checkout'
  | 'track'
  | 'success'
  | 'login'
  | 'register';

export type RouteGroup = 'main' | 'food' | 'comms' | 'account' | 'admin';

export interface RouteDef {
  id: RouteId;
  labelKey: string;
  group: RouteGroup;
  adminOnly?: boolean;
  hidden?: boolean;
}

export const ROUTES: RouteDef[] = [
  { id: 'home', labelKey: 'nav.home', group: 'main' },
  { id: 'plan', labelKey: 'nav.plan', group: 'main' },
  { id: 'catalog', labelKey: 'nav.catalog', group: 'main' },
  { id: 'orders', labelKey: 'nav.orders', group: 'main' },
  { id: 'auto-order', labelKey: 'nav.autoOrder', group: 'food' },
  { id: 'budget', labelKey: 'nav.budget', group: 'food' },
  { id: 'nutrition', labelKey: 'nav.nutrition', group: 'food' },
  { id: 'rewards', labelKey: 'nav.rewards', group: 'food' },
  { id: 'notifications', labelKey: 'nav.notifications', group: 'comms' },
  { id: 'support', labelKey: 'nav.support', group: 'comms' },
  { id: 'profile', labelKey: 'nav.profile', group: 'account' },
  { id: 'admin', labelKey: 'nav.admin', group: 'admin', adminOnly: true },
  { id: 'onboarding', labelKey: 'nav.onboarding', group: 'account', hidden: true },
  { id: 'restaurant', labelKey: 'nav.restaurant', group: 'main', hidden: true },
  { id: 'checkout', labelKey: 'nav.checkout', group: 'main', hidden: true },
  { id: 'track', labelKey: 'nav.track', group: 'main', hidden: true },
  { id: 'success', labelKey: 'nav.success', group: 'main', hidden: true },
  { id: 'login', labelKey: 'landing.navLogin', group: 'account', hidden: true },
  { id: 'register', labelKey: 'landing.navGetStarted', group: 'account', hidden: true },
];

const ROUTE_IDS = new Set<string>(ROUTES.map((r) => r.id));

function normalizeHash(hash: string): RouteId {
  const clean = hash.replace(/^#\/?/, '').split('?')[0].split('/')[0].trim();
  if (ROUTE_IDS.has(clean)) return clean as RouteId;
  // Backward-compatible aliases for the legacy tab ids.
  if (clean === '' || clean === 'settings') return clean === 'settings' ? 'profile' : 'home';
  return 'home';
}

export function parseHash(hash: string): RouteId {
  return normalizeHash(hash);
}

export function parseHashParam(hash: string): string {
  const seg = hash.replace(/^#\/?/, '').split('?')[0].split('/');
  return decodeURIComponent(seg[1] || '').trim();
}

export function buildHash(id: RouteId, param?: string): string {
  return param ? `#/${id}/${encodeURIComponent(param)}` : `#/${id}`;
}

export function navigate(id: RouteId, param?: string): void {
  const next = buildHash(id, param);
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = next;
  }
}

export function useRoute(): [RouteId, (id: RouteId, param?: string) => void] {
  const [route, setRoute] = useState<RouteId>(() =>
    typeof window === 'undefined' ? 'home' : normalizeHash(window.location.hash),
  );
  useEffect(() => {
    const onChange = () => setRoute(normalizeHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  const go = useCallback((id: RouteId, param?: string) => navigate(id, param), []);
  return [route, go];
}

export function useRouteParam(): string {
  const [param, setParam] = useState<string>(() =>
    typeof window === 'undefined' ? '' : parseHashParam(window.location.hash),
  );
  useEffect(() => {
    const onChange = () => setParam(parseHashParam(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return param;
}

export function routeDef(id: RouteId): RouteDef {
  return ROUTES.find((r) => r.id === id) ?? ROUTES[0];
}

/** Raw location hash ('' on the bare root path). Landing vs app-gate logic. */
export function useRawHash(): string {
  const [hash, setHash] = useState<string>(() =>
    typeof window === 'undefined' ? '' : window.location.hash,
  );
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

/** Return to the bare public root without leaving a dangling '#' behind. */
export function goLanding(): void {
  window.history.pushState(null, '', window.location.pathname + window.location.search);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
