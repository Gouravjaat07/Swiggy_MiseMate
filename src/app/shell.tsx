import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronsLeft,
  ChevronsRight,
  HeartPulse,
  HelpCircle,
  Home,
  LifeBuoy,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  UserRound,
  UserPlus,
  UtensilsCrossed,
  Wallet,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES, type RouteGroup, type RouteId } from './router';
import { SwiggyMark } from '../components/SwiggyVisuals';
import { LanguageSelector } from '../i18n/LanguageSelector';
import { useTranslation } from '../i18n/useTranslation';

const ROUTE_ICONS: Record<RouteId, LucideIcon> = {
  home: Home,
  plan: CalendarDays,
  catalog: UtensilsCrossed,
  orders: ShoppingBag,
  'auto-order': Zap,
  budget: Wallet,
  nutrition: HeartPulse,
  rewards: Award,
  notifications: Bell,
  support: LifeBuoy,
  profile: UserRound,
  admin: ShieldCheck,
  onboarding: Settings,
  restaurant: Store,
  checkout: ReceiptText,
  track: MapPin,
  success: CheckCircle2,
  login: LogIn,
  register: UserPlus,
};

const GROUP_KEYS: Array<{ id: RouteGroup | 'admin'; labelKey: string }> = [
  { id: 'main', labelKey: 'shell.groupMain' },
  { id: 'food', labelKey: 'shell.groupFood' },
  { id: 'comms', labelKey: 'shell.groupComms' },
  { id: 'account', labelKey: 'shell.groupAccount' },
  { id: 'admin', labelKey: 'shell.groupAdmin' },
];

const BOTTOM_NAV: RouteId[] = ['home', 'plan', 'orders', 'nutrition'];
const COLLAPSE_KEY = 'misemate.sidebar.collapsed';

export interface ShellProps {
  route: RouteId;
  go: (id: RouteId, param?: string) => void;
  displayName: string;
  email: string;
  isAdmin: boolean;
  unreadCount: number;
  cartCount: number;
  onOpenCart: () => void;
  onLogout: () => void;
  globalBusy: boolean;
  children: React.ReactNode;
}

export function AppShell({ route, go, displayName, email, isAdmin, unreadCount, cartCount, onOpenCart, onLogout, globalBusy, children }: ShellProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const menuItemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, prev ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !prev;
    });
  };

  useEffect(() => {
    if (!profileOpen) return;
    const onDown = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [profileOpen]);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [route]);

  const visibleRoutes = ROUTES.filter((r) => !r.hidden && (!r.adminOnly || isAdmin));

  const onMenuKeyDown = (e: React.KeyboardEvent, index: number, total: number) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      menuItemRefs.current[(index + 1) % total]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      menuItemRefs.current[(index - 1 + total) % total]?.focus();
    }
  };

  const renderNavList = (compact: boolean) => (
    <nav aria-label={t('shell.primaryNav')} className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
      {GROUP_KEYS.map((group) => {
        const items = visibleRoutes.filter((r) => r.group === group.id);
        if (items.length === 0) return null;
        return (
          <div key={group.id}>
            {!compact && (
              <div className="px-3 pb-1.5 text-[10px] font-bold tracking-widest text-[#9AA0AE] uppercase">{t(group.labelKey as 'shell.groupMain')}</div>
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = ROUTE_ICONS[item.id];
                const active = route === item.id;
                const label = t(item.labelKey as 'nav.home');
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => go(item.id)}
                      title={compact ? label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full flex items-center gap-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer min-h-[42px] ${
                        compact ? 'justify-center px-0 py-2.5' : 'px-3 py-2.5'
                      } ${active ? 'bg-[#FFF4EB] text-[#C25305]' : 'text-[#535665] hover:text-[#171A29] hover:bg-slate-100'}`}
                    >
                      <Icon className="w-5 h-5 shrink-0" aria-hidden />
                      {!compact && <span className="truncate">{label}</span>}
                      {!compact && item.id === 'notifications' && unreadCount > 0 && (
                        <span className="ml-auto text-[10px] font-bold bg-[#FC8019] text-white rounded-full px-1.5 py-0.5 min-w-[20px] text-center tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                      {compact && item.id === 'notifications' && unreadCount > 0 && (
                        <span className="absolute ml-6 -mt-6 w-2.5 h-2.5 rounded-full bg-[#FC8019]" aria-hidden />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F6F8] text-[#171A29]">
      <a href="#page-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:px-3 focus:py-2 focus:bg-white focus:rounded-xl focus:text-sm focus:font-semibold">
        {t('shell.skipToContent')}
      </a>

      {/* Desktop sidebar */}
      <aside className={`hidden md:flex flex-col sticky top-0 h-screen shrink-0 bg-white border-r border-slate-200/80 transition-[width] duration-200 ${collapsed ? 'w-[68px]' : 'w-60'}`}>
        <div className={`h-16 flex items-center border-b border-slate-200/80 ${collapsed ? 'justify-center px-0' : 'px-4 gap-2.5'}`}>
          <button type="button" onClick={() => go('home')} className="flex items-center gap-2.5 rounded-xl p-1 cursor-pointer" aria-label="Swiggy MiseMate">
            <SwiggyMark className="w-7 h-7 shrink-0" />
            {!collapsed && <span className="font-extrabold tracking-tight whitespace-nowrap">Swiggy MiseMate</span>}
          </button>
        </div>
        {renderNavList(collapsed)}
        <div className="p-2 border-t border-slate-200/80">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? t('shell.expand') : t('shell.collapse')}
            title={collapsed ? t('shell.expand') : t('shell.collapse')}
            className="w-full flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#535665] hover:text-[#171A29] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {collapsed ? <ChevronsRight className="w-4 h-4" aria-hidden /> : <><ChevronsLeft className="w-4 h-4" aria-hidden />{t('shell.collapse')}</>}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={t('shell.primaryNav')}>
          <div className="absolute inset-0 bg-[#171A29]/50" aria-hidden onClick={() => setMobileOpen(false)} />
          <div className="relative w-[280px] max-w-[85vw] h-full bg-white flex flex-col">
            <div className="h-14 flex items-center justify-between px-4 border-b border-slate-200/80">
              <span className="flex items-center gap-2 font-extrabold tracking-tight">
                <SwiggyMark className="w-6 h-6" /> Swiggy MiseMate
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t('common.close')}
                className="p-2 rounded-lg text-[#535665] hover:text-[#171A29] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden />
              </button>
            </div>
            {renderNavList(false)}
          </div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label={t('shell.openMenu')}
                className="md:hidden p-2 -ml-2 rounded-xl text-[#535665] hover:text-[#171A29] hover:bg-slate-100 cursor-pointer"
              >
                <Menu className="w-5 h-5" aria-hidden />
              </button>
              <nav aria-label={t('shell.breadcrumb')} className="min-w-0">
                <ol className="flex items-center gap-1.5 text-sm whitespace-nowrap">
                  {route !== 'home' && (
                    <>
                      <li>
                        <button type="button" onClick={() => go('home')} className="text-[#686B78] hover:text-[#171A29] font-medium transition-colors cursor-pointer">
                          {t('nav.home')}
                        </button>
                      </li>
                      <li aria-hidden className="text-slate-300">/</li>
                    </>
                  )}
                  <li aria-current="page" className="font-bold text-[#171A29] truncate">
                    {t((ROUTES.find((r) => r.id === route)?.labelKey ?? 'nav.home') as 'nav.home')}
                  </li>
                </ol>
              </nav>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <LanguageSelector />
              <button
                type="button"
                onClick={onOpenCart}
                title={t('cart.title')}
                aria-label={`${t('cart.title')}${cartCount > 0 ? ` (${cartCount})` : ''}`}
                className="relative min-h-[40px] min-w-[40px] rounded-xl text-[#535665] hover:text-[#171A29] hover:bg-slate-100 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ShoppingCart className="w-5 h-5" aria-hidden />
                {cartCount > 0 && (
                  <span className="absolute top-1 right-1 text-[10px] font-bold bg-[#FC8019] text-white rounded-full px-1.5 py-px min-w-[20px] text-center tabular-nums">
                    {cartCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => go('notifications')}
                title={t('notify.title')}
                aria-label={`${t('notify.title')}${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
                className="relative min-h-[40px] min-w-[40px] rounded-xl text-[#535665] hover:text-[#171A29] hover:bg-slate-100 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" aria-hidden />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 text-[10px] font-bold bg-[#FC8019] text-white rounded-full px-1.5 py-px min-w-[20px] text-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => go('support')}
                title={t('support.title')}
                aria-label={t('support.title')}
                className="hidden sm:inline-flex min-h-[40px] min-w-[40px] rounded-xl text-[#535665] hover:text-[#171A29] hover:bg-slate-100 items-center justify-center transition-colors cursor-pointer"
              >
                <HelpCircle className="w-5 h-5" aria-hidden />
              </button>
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  title={displayName}
                  className="min-h-[40px] pl-1 pr-2 py-1 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer flex items-center gap-2"
                >
                  <span className="w-8 h-8 rounded-full bg-[#171A29] text-white flex items-center justify-center text-xs font-bold shrink-0" aria-hidden>
                    {(displayName || email || '?').trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden lg:block max-w-[110px] truncate text-xs font-bold text-left">{displayName}</span>
                </button>
                {profileOpen && (
                  <div role="menu" aria-label={t('shell.profileMenu')} className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 p-2 z-50">
                    <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
                      <div className="text-sm font-bold truncate">{displayName}</div>
                      <div className="text-xs text-[#686B78] truncate">{email}</div>
                    </div>
                    {[
                      { id: 'profile', label: t('shell.menuProfile'), icon: UserRound, action: () => go('profile') },
                      { id: 'notifications', label: t('shell.menuNotifications'), icon: Bell, action: () => go('notifications') },
                      { id: 'support', label: t('shell.menuSupport'), icon: LifeBuoy, action: () => go('support') },
                      { id: 'logout', label: t('auth.logout'), icon: LogOut, action: () => onLogout() },
                    ].map((item, i, arr) => (
                      <button
                        key={item.id}
                        ref={(el) => {
                          menuItemRefs.current[i] = el;
                        }}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileOpen(false);
                          item.action();
                        }}
                        onKeyDown={(e) => onMenuKeyDown(e, i, arr.length)}
                        className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                          item.id === 'logout' ? 'text-[#D92D20] hover:bg-red-50' : 'text-[#282C3F] hover:bg-slate-100'
                        }`}
                      >
                        <item.icon className="w-4 h-4 shrink-0" aria-hidden />
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          {globalBusy && (
            <div className="h-0.5 bg-slate-100 overflow-hidden" aria-hidden>
              <div className="h-full w-1/3 bg-[#FC8019] rounded-full animate-[shellprogress_1.2s_ease-in-out_infinite]" />
            </div>
          )}
        </header>

        <main id="page-content" className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 md:pb-12">
          {children}
        </main>

        {/* Mobile bottom nav */}
        <nav aria-label={t('shell.mobileNav')} className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200">
          <div className="grid grid-cols-4 h-[60px]">
            {BOTTOM_NAV.map((id) => {
              const def = ROUTES.find((r) => r.id === id)!;
              const Icon = ROUTE_ICONS[id];
              const active = route === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => go(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                    active ? 'text-[#FC8019]' : 'text-[#686B78]'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden />
                  <span className="text-[10px] font-semibold tracking-tight">{t(def.labelKey as 'nav.home')}</span>
                  {id === 'notifications' && unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1/2 translate-x-5 w-2 h-2 rounded-full bg-[#FC8019]" aria-hidden />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
