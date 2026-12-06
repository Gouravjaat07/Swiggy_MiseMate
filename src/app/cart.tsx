import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { MenuItemDto } from '../api/types';
import { getMenuItems, getRestaurants } from '../api/misemate.api';
import { ApiError } from '../api/client';
import { getCart, mergeCart, putCart, type ServerCartLine } from '../api/cart.api';
import {
  addLine, cartCount, cartSubtotal, deserializeCart, emptyCart,
  removeLine, removeRestaurant, revalidateLines, serializeCart, setQty, type CartLine, type CartState,
} from './cartStore';

interface CartContextValue {
  cart: CartState;
  count: number;
  subtotalPaise: number;
  add: (item: MenuItemDto, restaurantName: string, qty?: number) => void;
  updateQty: (menuItemId: string, qty: number) => void;
  remove: (menuItemId: string) => void;
  removeGroup: (restaurantId: string) => void;
  clear: () => void;
  revalidate: (fresh: MenuItemDto[]) => boolean;
}

const CartContext = createContext<CartContextValue | null>(null);

const GUEST_ID = 'anon';
const SYNC_DEBOUNCE_MS = 800;
const MAX_QTY = 10;

function storageKey(userId: string): string {
  return `misemate.cart.${userId}`;
}

function minimalLines(cart: CartState): ServerCartLine[] {
  return cart.lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity }));
}

function unionMinimal(a: ServerCartLine[], b: ServerCartLine[]): ServerCartLine[] {
  const qty = new Map<string, number>();
  for (const l of [...a, ...b]) qty.set(l.menuItemId, Math.min(MAX_QTY, Math.max(qty.get(l.menuItemId) || 0, l.quantity)));
  return [...qty.entries()].map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
}

async function fetchAllMenuItems(signal?: AbortSignal): Promise<MenuItemDto[]> {
  const out: MenuItemDto[] = [];
  let page = 1;
  for (;;) {
    const res = await getMenuItems({ page: String(page), limit: '100' }, signal);
    out.push(...res.items);
    if (out.length >= res.total || res.items.length === 0 || page >= 20) break;
    page += 1;
  }
  return out;
}

// Rebuild display snapshots (name, price, images) from the catalog. The
// server stores identity + quantity only; checkout revalidates everything.
async function rehydrate(lines: ServerCartLine[], signal?: AbortSignal): Promise<CartState> {
  if (lines.length === 0) return emptyCart();
  const [items, rests] = await Promise.all([fetchAllMenuItems(signal), getRestaurants({}, signal)]);
  const byId = new Map(items.map((m) => [m._id, m]));
  const restName = new Map(rests.items.map((r) => [r._id, r.name]));
  const out: CartLine[] = [];
  for (const l of lines) {
    const item = byId.get(l.menuItemId);
    if (!item) continue; // withdrawn dish: dropped, never rendered stale
    out.push({
      menuItemId: item._id,
      restaurantId: item.restaurantId,
      restaurantName: restName.get(item.restaurantId) || '',
      quantity: Math.min(MAX_QTY, Math.max(1, l.quantity)),
      name: item.name,
      pricePaise: item.pricePaise,
      available: item.availabilityStatus === 'AVAILABLE',
      dishKind: (item as { dishKind?: string }).dishKind,
      seedKey: (item as { seedKey?: string }).seedKey,
    });
  }
  if (out.length === 0) return emptyCart();
  return { restaurantId: out[0].restaurantId, restaurantName: out[0].restaurantName, lines: out };
}

export function CartProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const [cart, setCart] = useState<CartState>(() => {
    try {
      return deserializeCart(window.localStorage.getItem(storageKey(userId)));
    } catch {
      return emptyCart();
    }
  });
  const versionRef = useRef(0);
  const loadedRef = useRef(false);
  const lastSyncedRef = useRef<string | null>(null);
  const syncTimer = useRef<number | null>(null);

  // Account switch / login: guests stay local; authenticated users load the
  // server cart and merge any guest lines exactly once.
  useEffect(() => {
    loadedRef.current = false;
    lastSyncedRef.current = null;
    const controller = new AbortController();
    if (userId === GUEST_ID) {
      try {
        setCart(deserializeCart(window.localStorage.getItem(storageKey(userId))));
      } catch {
        setCart(emptyCart());
      }
      loadedRef.current = true;
      return () => controller.abort();
    }
    (async () => {
      try {
        let server = await getCart(controller.signal);
        // Merge once: guest lines plus any pre-sync on-device user cart, so
        // upgrading clients never lose dishes added before server sync.
        const localLines: ServerCartLine[] = [];
        for (const key of [storageKey(GUEST_ID), storageKey(userId)]) {
          try {
            const cached = deserializeCart(window.localStorage.getItem(key));
            localLines.push(...minimalLines(cached));
          } catch { /* ignore */ }
        }
        if (localLines.length > 0) {
          server = await mergeCart(unionMinimal(server.lines, localLines), controller.signal);
          try {
            window.localStorage.removeItem(storageKey(GUEST_ID));
          } catch { /* ignore */ }
        }
        if (controller.signal.aborted) return;
        versionRef.current = server.version;
        const next = await rehydrate(server.lines, controller.signal);
        if (controller.signal.aborted) return;
        lastSyncedRef.current = JSON.stringify(minimalLines(next));
        setCart(next);
      } catch {
        // Offline or failing backend: fall back to the on-device cache.
        if (!controller.signal.aborted) {
          try {
            setCart(deserializeCart(window.localStorage.getItem(storageKey(userId))));
          } catch {
            setCart(emptyCart());
          }
        }
      } finally {
        loadedRef.current = true;
      }
    })();
    return () => controller.abort();
  }, [userId]);

  const flush = useCallback(async () => {
    if (userId === GUEST_ID || !loadedRef.current) return;
    const payload = minimalLines(cart);
    const stamp = JSON.stringify(payload);
    if (stamp === lastSyncedRef.current) return; // echo of server state
    try {
      const saved = await putCart(payload, versionRef.current);
      versionRef.current = saved.version;
      lastSyncedRef.current = JSON.stringify(saved.lines);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CART_VERSION_CONFLICT') {
        // Another device won the race: union and retry once.
        try {
          const server = await getCart();
          const merged = unionMinimal(server.lines, payload);
          const saved = await putCart(merged, server.version);
          versionRef.current = saved.version;
          lastSyncedRef.current = JSON.stringify(saved.lines);
          setCart(await rehydrate(saved.lines));
        } catch { /* keep local; next edit retries */ }
      }
      // Network errors stay local; the next edit or reconnect retries.
    }
  }, [cart, userId]);

  // Write-through local cache + debounced server sync for signed-in users.
  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey(userId), serializeCart(cart));
    } catch {
      /* storage unavailable; cart still works in memory */
    }
    if (userId === GUEST_ID || !loadedRef.current) return;
    if (syncTimer.current) window.clearTimeout(syncTimer.current);
    syncTimer.current = window.setTimeout(() => { void flush(); }, SYNC_DEBOUNCE_MS);
    return () => {
      if (syncTimer.current) window.clearTimeout(syncTimer.current);
    };
  }, [cart, userId, flush]);

  // Reconnect flush for edits made while offline.
  useEffect(() => {
    const onOnline = (): void => { void flush(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flush]);

  const add = useCallback((item: MenuItemDto, restaurantName: string, qty = 1) => {
    setCart((prev) => addLine(prev, item, restaurantName, qty));
  }, []);

  const updateQty = useCallback((menuItemId: string, qty: number) => {
    setCart((prev) => setQty(prev, menuItemId, qty));
  }, []);

  const remove = useCallback((menuItemId: string) => {
    setCart((prev) => removeLine(prev, menuItemId));
  }, []);

  const removeGroup = useCallback((restaurantId: string) => {
    setCart((prev) => removeRestaurant(prev, restaurantId));
  }, []);

  const clear = useCallback(() => setCart(emptyCart()), []);

  const revalidate = useCallback((fresh: MenuItemDto[]) => {
    let changed = false;
    setCart((prev) => {
      const out = revalidateLines(prev, fresh);
      changed = out.changed;
      return out.cart;
    });
    return changed;
  }, []);

  const value = useMemo<CartContextValue>(() => ({
    cart, count: cartCount(cart), subtotalPaise: cartSubtotal(cart),
    add, updateQty, remove, removeGroup, clear, revalidate,
  }), [cart, add, updateQty, remove, removeGroup, clear, revalidate]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
