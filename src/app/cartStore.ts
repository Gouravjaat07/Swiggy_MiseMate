// Pure cart logic. The cart holds non-sensitive references only (menu item ids,
// quantities, last-seen price snapshots for display). The server revalidates
// prices and availability at checkout; snapshots are never trusted for totals.
import type { MenuItemDto } from '../api/types';

export interface CartLine {
  menuItemId: string;
  restaurantId: string;
  restaurantName: string;
  quantity: number;
  name: string;
  pricePaise: number;
  available: boolean;
  dishKind?: string;
  seedKey?: string;
}

export interface CartState {
  /** First restaurant group; informational only. The cart holds many groups. */
  restaurantId: string | null;
  restaurantName: string;
  lines: CartLine[];
}

export interface RestaurantGroup {
  restaurantId: string;
  restaurantName: string;
  lines: CartLine[];
  subtotalPaise: number;
}

export function groupLinesByRestaurant(cart: CartState): RestaurantGroup[] {
  const groups = new Map<string, RestaurantGroup>();
  for (const line of cart.lines) {
    let group = groups.get(line.restaurantId);
    if (!group) {
      group = { restaurantId: line.restaurantId, restaurantName: line.restaurantName, lines: [], subtotalPaise: 0 };
      groups.set(line.restaurantId, group);
    }
    group.lines.push(line);
    group.subtotalPaise += line.pricePaise * line.quantity;
  }
  return [...groups.values()];
}

export const MAX_QTY = 10;

export function emptyCart(): CartState {
  return { restaurantId: null, restaurantName: '', lines: [] };
}

export function cartCount(cart: CartState): number {
  return cart.lines.reduce((n, l) => n + l.quantity, 0);
}

export function cartSubtotal(cart: CartState): number {
  return cart.lines.reduce((n, l) => n + l.quantity * l.pricePaise, 0);
}

export function addLine(cart: CartState, item: MenuItemDto, restaurantName: string, qty = 1): CartState {
  if (item.availabilityStatus !== 'AVAILABLE') return cart;
  const lines = cart.lines.slice();
  const idx = lines.findIndex((l) => l.menuItemId === item._id);
  if (idx >= 0) {
    lines[idx] = { ...lines[idx], quantity: Math.min(MAX_QTY, lines[idx].quantity + qty) };
  } else {
    lines.push({
      menuItemId: item._id,
      restaurantId: item.restaurantId,
      restaurantName,
      quantity: Math.min(MAX_QTY, Math.max(1, qty)),
      name: item.name,
      pricePaise: item.pricePaise,
      available: true,
      dishKind: (item as { dishKind?: string }).dishKind,
      seedKey: (item as { seedKey?: string }).seedKey,
    });
  }
  return { restaurantId: lines[0].restaurantId, restaurantName: lines[0].restaurantName, lines };
}

export function removeRestaurant(cart: CartState, restaurantId: string): CartState {
  const lines = cart.lines.filter((l) => l.restaurantId !== restaurantId);
  if (lines.length === 0) return emptyCart();
  return { restaurantId: lines[0].restaurantId, restaurantName: lines[0].restaurantName, lines };
}

export function setQty(cart: CartState, menuItemId: string, qty: number): CartState {
  if (qty <= 0) return removeLine(cart, menuItemId);
  const lines = cart.lines.map((l) =>
    l.menuItemId === menuItemId ? { ...l, quantity: Math.min(MAX_QTY, qty) } : l,
  );
  return { ...cart, lines };
}

export function removeLine(cart: CartState, menuItemId: string): CartState {
  const lines = cart.lines.filter((l) => l.menuItemId !== menuItemId);
  if (lines.length === 0) return emptyCart();
  return { restaurantId: lines[0].restaurantId, restaurantName: lines[0].restaurantName, lines };
}

// Refresh snapshots after a server revalidation; drops lines that vanished.
export function revalidateLines(cart: CartState, fresh: MenuItemDto[]): { cart: CartState; changed: boolean } {
  const byId = new Map(fresh.map((f) => [f._id, f]));
  let changed = false;
  const lines: CartLine[] = [];
  for (const line of cart.lines) {
    const item = byId.get(line.menuItemId);
    if (!item) {
      changed = true;
      continue;
    }
    const available = item.availabilityStatus === 'AVAILABLE';
    if (!available || item.pricePaise !== line.pricePaise || item.name !== line.name) changed = true;
    lines.push({ ...line, name: item.name, pricePaise: item.pricePaise, available, seedKey: (item as { seedKey?: string }).seedKey ?? line.seedKey });
  }
  if (lines.length === 0) return { cart: emptyCart(), changed: true };
  return { cart: { restaurantId: lines[0].restaurantId, restaurantName: lines[0].restaurantName, lines }, changed };
}

export function serializeCart(cart: CartState): string {
  return JSON.stringify({ v: 2, restaurantId: cart.restaurantId, restaurantName: cart.restaurantName, lines: cart.lines });
}

export function deserializeCart(raw: string | null): CartState {
  if (!raw) return emptyCart();
  try {
    const data = JSON.parse(raw) as CartState & { v?: number };
    if (!data || !Array.isArray(data.lines)) return emptyCart();
    // v1 lines lack restaurantName; inherit the top-level single-restaurant name.
    const fallbackName = String(data.restaurantName || '');
    const lines = data.lines
      .filter((l) => l && typeof l.menuItemId === 'string' && typeof l.restaurantId === 'string')
      .map((l) => ({
        menuItemId: l.menuItemId,
        restaurantId: l.restaurantId,
        restaurantName: typeof l.restaurantName === 'string' && l.restaurantName ? l.restaurantName : fallbackName,
        quantity: Math.min(MAX_QTY, Math.max(1, Math.floor(Number(l.quantity) || 1))),
        name: String(l.name || ''),
        pricePaise: Math.max(0, Math.floor(Number(l.pricePaise) || 0)),
        available: l.available !== false,
        dishKind: typeof l.dishKind === 'string' ? l.dishKind : undefined,
        seedKey: typeof l.seedKey === 'string' ? l.seedKey : undefined,
      }));
    if (lines.length === 0) return emptyCart();
    return { restaurantId: data.restaurantId || lines[0].restaurantId, restaurantName: String(data.restaurantName || lines[0].restaurantName), lines };
  } catch {
    return emptyCart();
  }
}
