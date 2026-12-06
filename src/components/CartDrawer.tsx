import React, { useState } from 'react';
import { ShoppingBag, Trash2 } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';
import { useCart } from '../app/cart';
import { groupLinesByRestaurant } from '../app/cartStore';
import type { RouteId } from '../app/router';
import { Button, ConfirmDialog, FoodImage, Modal, Money } from '../app/ui';
import { QtyStepper } from './commerce';

export function CartDrawer({ go, onClose }: { go: (id: RouteId) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const { cart, count, subtotalPaise, updateQty, remove, removeGroup, clear } = useCart();
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmGroup, setConfirmGroup] = useState<string | null>(null);
  const groups = groupLinesByRestaurant(cart);

  return (
    <Modal title={t('cart.title')} onClose={onClose}>
      {cart.lines.length === 0 ? (
        <div className="text-center space-y-3 py-6">
          <ShoppingBag className="w-10 h-10 mx-auto text-[#B6BAC2]" aria-hidden />
          <p className="text-sm font-bold text-[#171A29]">{t('cart.empty')}</p>
          <p className="text-xs text-[#686B78]">{t('cart.emptyBody')}</p>
          <Button variant="outline" onClick={() => { onClose(); go('catalog'); }}>
            {t('cart.continue')}
          </Button>
        </div>
      ) : (
        <>
          <p className="text-xs font-bold text-[#535665]">
            {t('cart.count', { count })}
          </p>
          {groups.map((group) => (
            <section key={group.restaurantId} aria-label={group.restaurantName} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-[#171A29] uppercase tracking-wide truncate">{group.restaurantName}</h3>
                <button
                  type="button"
                  onClick={() => setConfirmGroup(group.restaurantId)}
                  aria-label={t('cart.removeRestaurant')}
                  className="text-[#9AA0AE] hover:text-red-600 transition-colors cursor-pointer p-1 min-w-[32px] min-h-[32px]"
                >
                  <Trash2 className="w-4 h-4" aria-hidden />
                </button>
              </div>
              <ul className="space-y-3">
                {group.lines.map((line) => (
                  <li key={line.menuItemId} className="flex gap-3 rounded-2xl border border-slate-200/80 p-3">
                    <FoodImage name={line.name} seedKey={line.seedKey} className="w-16 h-16 rounded-xl shrink-0" />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-[#171A29] leading-snug truncate">{line.name}</p>
                        <button
                          type="button"
                          onClick={() => remove(line.menuItemId)}
                          aria-label={t('cart.remove', { dish: line.name })}
                          className="text-[#9AA0AE] hover:text-red-600 transition-colors cursor-pointer p-1 min-w-[32px] min-h-[32px]"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden />
                        </button>
                      </div>
                      {!line.available && (
                        <p className="text-[11px] font-semibold text-[#B54708]">{t('cart.unavailableLine')}</p>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <QtyStepper small qty={line.quantity} onChange={(q) => updateQty(line.menuItemId, q)} />
                        <Money paise={line.pricePaise * line.quantity} className="text-sm font-bold text-[#171A29]" />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#535665]">{t('cart.subtotal')}</span>
                <Money paise={group.subtotalPaise} className="text-sm font-bold text-[#171A29]" />
              </div>
            </section>
          ))}
          <div className="flex items-center justify-between border-t border-slate-200 pt-3">
            <span className="text-sm font-bold text-[#535665]">{t('cart.subtotal')}</span>
            <Money paise={subtotalPaise} className="text-base font-extrabold text-[#171A29]" />
          </div>
          <p className="text-[11px] text-[#686B78]">{t('cart.revalidatedNote')}</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setConfirmClear(true)} className="flex-1">
              {t('cart.clear')}
            </Button>
            <Button onClick={() => { onClose(); go('checkout'); }} className="flex-[2]">
              {t('cart.checkout')}
            </Button>
          </div>
          {confirmClear && (
            <ConfirmDialog
              title={t('cart.clearTitle')}
              body={t('cart.clearBody')}
              confirmLabel={t('cart.clearConfirm')}
              cancelLabel={t('common.cancel')}
              danger
              busy={false}
              onConfirm={() => { clear(); setConfirmClear(false); }}
              onCancel={() => setConfirmClear(false)}
            />
          )}
          {confirmGroup && groups.some((g) => g.restaurantId === confirmGroup) && (
            <ConfirmDialog
              title={t('cart.removeRestaurantTitle', { name: groups.find((g) => g.restaurantId === confirmGroup)!.restaurantName })}
              body={t('cart.removeRestaurantBody', { name: groups.find((g) => g.restaurantId === confirmGroup)!.restaurantName })}
              confirmLabel={t('cart.removeRestaurant')}
              cancelLabel={t('common.cancel')}
              danger
              busy={false}
              onConfirm={() => { removeGroup(confirmGroup); setConfirmGroup(null); }}
              onCancel={() => setConfirmGroup(null)}
            />
          )}
        </>
      )}
    </Modal>
  );
}
