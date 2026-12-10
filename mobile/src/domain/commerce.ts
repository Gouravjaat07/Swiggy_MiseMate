import type { MenuItem } from '../../../src/domain/types';
import type { CartLine } from '../repositories/demoRepository';

export const DEMO_DELIVERY_FEE_PAISE = 2000;

export function calculateCartTotals(lines: CartLine[], catalog: MenuItem[]) {
  const menu = new Map(catalog.map((item) => [item.id, item]));
  const subtotalPaise = lines.reduce((sum, line) => {
    const item = menu.get(line.menuItemId);
    return sum + (item?.pricePaise ?? 0) * line.quantity;
  }, 0);
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const feesPaise = lines.length > 0 ? DEMO_DELIVERY_FEE_PAISE : 0;
  return { subtotalPaise, feesPaise, totalPaise: subtotalPaise + feesPaise, itemCount };
}
