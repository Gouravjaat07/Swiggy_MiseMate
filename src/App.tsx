import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { SwiggyMark } from './components/SwiggyVisuals';
import { LanguageSelector } from './i18n/LanguageSelector';
import { useTranslation } from './i18n/useTranslation';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { useBackend } from './hooks/useBackend';
import { usePhase2 } from './hooks/usePhase2';
import { AuthScreen } from './features/auth/AuthScreen';
import { putLanguage } from './api/misemate.api';
import { goLanding, useRawHash, useRoute, useRouteParam, type RouteId } from './app/router';
import { LandingPage } from './pages/LandingPage';
import { AppShell } from './app/shell';
import { LoadingState } from './app/ui';
import { dismissOnboarding, isOnboardingDismissed } from './app/onboarding';
import { CartProvider, useCart } from './app/cart';
import { CartDrawer } from './components/CartDrawer';
import { OPEN_CART_EVENT } from './components/commerce';

const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const PlanningPage = lazy(() => import('./pages/PlanningPage').then((m) => ({ default: m.PlanningPage })));
const CatalogPage = lazy(() => import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage })));
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const AutoOrderPage = lazy(() => import('./pages/AutoOrderPage').then((m) => ({ default: m.AutoOrderPage })));
const BudgetPage = lazy(() => import('./pages/BudgetPage').then((m) => ({ default: m.BudgetPage })));
const NutritionPage = lazy(() => import('./pages/WellnessPages').then((m) => ({ default: m.NutritionPage })));
const RewardsPage = lazy(() => import('./pages/WellnessPages').then((m) => ({ default: m.RewardsPage })));
const NotificationsPage = lazy(() => import('./pages/MiscPages').then((m) => ({ default: m.NotificationsPage })));
const SupportPage = lazy(() => import('./pages/MiscPages').then((m) => ({ default: m.SupportPage })));
const AdminPage = lazy(() => import('./pages/MiscPages').then((m) => ({ default: m.AdminPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));
const RestaurantPage = lazy(() => import('./pages/RestaurantPage').then((m) => ({ default: m.RestaurantPage })));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const TrackingPage = lazy(() => import('./pages/TrackingPage').then((m) => ({ default: m.TrackingPage })));
const SuccessPage = lazy(() => import('./pages/SuccessPage').then((m) => ({ default: m.SuccessPage })));

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}

function Shell() {
  const { t } = useTranslation();
  const { user, loading, error, refresh } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F5F6F8] text-[#535665]">
        <SwiggyMark className="w-10 h-10" />
        <p className="text-sm font-medium flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> {t('common.loadingData')}
        </p>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F5F6F8] px-4 text-center">
        <SwiggyMark className="w-10 h-10" />
        <p className="text-sm text-[#535665]">{error}</p>
        <button
          type="button"
          onClick={() => refresh()}
          className="rounded-xl bg-[#171A29] text-white text-sm font-semibold px-5 py-2.5 min-h-[44px] cursor-pointer"
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  if (!user) {
    return <PublicSite />;
  }

  return <ConnectedApp />;
}

// Unauthenticated entry: the bare root shows the public landing page while
// every hash route keeps the existing auth-gate behavior (after login the
// preserved hash lands on the originally requested page).
function PublicSite() {
  const [route, go] = useRoute();
  const rawHash = useRawHash();
  const toLogin = () => go('login');
  const toRegister = () => go('register');
  if (!rawHash || rawHash === '#/') {
    return <LandingPage onLogin={toLogin} onRegister={toRegister} />;
  }
  const authMode = route === 'register' ? 'register' : 'login';
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#171A29]">
      <header className="bg-white/95 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <span className="flex items-center gap-2.5 font-extrabold tracking-tight">
            <SwiggyMark className="w-7 h-7" /> Swiggy MiseMate
          </span>
          <LanguageSelector />
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6">
        <AuthScreen
          key={authMode}
          initialMode={authMode}
          onBack={route === 'login' || route === 'register' ? goLanding : undefined}
        />
      </main>
    </div>
  );
}



function ConnectedApp() {
  const { t, language, switchLanguage, languages } = useTranslation();
  const { user, profile, logout } = useAuth();
  const [route, go] = useRoute();
  const backend = useBackend(language.locale);
  const phase2 = usePhase2();
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  useEffect(() => {
    if (backend.actionError) showToast(backend.actionError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend.actionError]);

  useEffect(() => {
    if (phase2.actionError) showToast(phase2.actionError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase2.actionError]);

  // Account language preference merge (runs once per login).
  const mergedLang = useRef<string | null>(null);
  useEffect(() => {
    if (!profile || mergedLang.current === user?.id) return;
    mergedLang.current = user?.id || 'x';
    const accountLocale = profile.localeId;
    const hadPreLoginChoice = (() => {
      try { return window.localStorage.getItem('misemate.language.preference') != null; } catch { return false; }
    })();
    if (hadPreLoginChoice) {
      putLanguage({ localeId: language.id }).catch(() => {});
    } else if (accountLocale && accountLocale !== language.id && languages.some((l) => l.id === accountLocale)) {
      switchLanguage(accountLocale);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);
  const firstLang = useRef(language.id);
  useEffect(() => {
    if (!profile || firstLang.current === language.id) return;
    firstLang.current = language.id;
    putLanguage({ localeId: language.id }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language.id]);

  // First-run onboarding: brand-new accounts land on the guided setup once.
  const dash = backend.dashboard;
  const isBrandNew = backend.status === 'ready' && !!dash && !dash.hasPreferences && !dash.hasBudget && !dash.hasPlan;
  useEffect(() => {
    if (route === 'home' && isBrandNew && !isOnboardingDismissed()) {
      go('onboarding');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, isBrandNew]);

  const handleOnboardingDone = () => {
    dismissOnboarding();
    go('home');
  };

  const displayName = profile?.displayName || user?.email.split('@')[0] || 'Student';

  return (
    <CartProvider userId={user?.id || 'anon'}>
      <ConnectedShell
        route={route}
        go={go}
        backend={backend}
        phase2={phase2}
        displayName={displayName}
        email={user?.email || ''}
        toast={toast}
        showToast={showToast}
        onOnboardingDone={handleOnboardingDone}
      />
    </CartProvider>
  );
}

function ConnectedShell({ route, go, backend, phase2, displayName, email, toast, showToast, onOnboardingDone }: {
  route: RouteId;
  go: (id: RouteId, param?: string) => void;
  backend: ReturnType<typeof useBackend>;
  phase2: ReturnType<typeof usePhase2>;
  displayName: string;
  email: string;
  toast: string | null;
  showToast: (msg: string) => void;
  onOnboardingDone: () => void;
}) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const param = useRouteParam();
  const { count } = useCart();
  const [cartOpen, setCartOpen] = useState(false);
  useEffect(() => {
    const open = () => setCartOpen(true);
    window.addEventListener(OPEN_CART_EVENT, open);
    return () => window.removeEventListener(OPEN_CART_EVENT, open);
  }, []);
  const isAdmin = phase2.isAdmin;
  const effectiveRoute: RouteId = route === 'admin' && !isAdmin ? 'home' : route;

  const renderPage = () => {
    switch (effectiveRoute) {
      case 'home':
        return <HomePage backend={backend} phase2={phase2} go={go} showToast={showToast} />;
      case 'plan':
        return <PlanningPage backend={backend} phase2={phase2} go={go} showToast={showToast} />;
      case 'catalog':
        return <CatalogPage go={go} onPlanSaved={() => backend.reload()} />;
      case 'restaurant':
        return param
          ? <RestaurantPage restaurantId={param} go={go} onPlanSaved={() => backend.reload()} />
          : <HomePage backend={backend} phase2={phase2} go={go} showToast={showToast} />;
      case 'checkout':
        return <CheckoutPage phase2={phase2} go={go} displayName={displayName} />;
      case 'track':
        return param
          ? <TrackingPage orderId={param} phase2={phase2} go={go} />
          : <OrdersPage backend={backend} phase2={phase2} go={go} />;
      case 'success':
        return param
          ? <SuccessPage orderId={param} go={go} />
          : <OrdersPage backend={backend} phase2={phase2} go={go} />;
      case 'orders':
        return <OrdersPage backend={backend} phase2={phase2} go={go} />;
      case 'auto-order':
        return <AutoOrderPage phase2={phase2} go={go} />;
      case 'budget':
        return <BudgetPage backend={backend} phase2={phase2} />;
      case 'nutrition':
        return <NutritionPage backend={backend} phase2={phase2} showToast={showToast} />;
      case 'rewards':
        return <RewardsPage backend={backend} phase2={phase2} showToast={showToast} />;
      case 'notifications':
        return <NotificationsPage phase2={phase2} go={go} />;
      case 'support':
        return <SupportPage phase2={phase2} />;
      case 'profile':
        return <ProfilePage go={go} onChanged={() => backend.reload()} />;
      case 'admin':
        return <AdminPage phase2={phase2} />;
      case 'onboarding':
        return <OnboardingPage backend={backend} phase2={phase2} go={go} onDone={onOnboardingDone} />;
      default:
        return <HomePage backend={backend} phase2={phase2} go={go} showToast={showToast} />;
    }
  };

  return (
    <AppShell
      route={effectiveRoute}
      go={go}
      displayName={displayName}
      email={email}
      isAdmin={isAdmin}
      unreadCount={phase2.notifications.data.unread}
      cartCount={count}
      onOpenCart={() => setCartOpen(true)}
      onLogout={() => logout()}
      globalBusy={backend.actionBusy || phase2.busy}
    >
      {backend.status === 'loading' ? (
        <LoadingState label={t('common.loadingData')} lines={4} />
      ) : backend.status === 'error' ? (
        <div className="max-w-md mx-auto text-center space-y-3 py-16">
          <p className="text-sm text-[#535665]">{backend.fatal || t('common.errorRetry')}</p>
          <button
            type="button"
            onClick={() => backend.reload()}
            className="rounded-xl bg-[#171A29] text-white text-sm font-semibold px-5 py-2.5 min-h-[44px] cursor-pointer"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : (
        <Suspense fallback={<LoadingState label={t('common.loading')} lines={3} />}>
          {renderPage()}
        </Suspense>
      )}
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-20 md:bottom-6 right-4 left-4 md:left-auto md:max-w-md z-50 bg-[#171A29] text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-lg border border-white/10">
          {toast}
        </div>
      )}
      {cartOpen && <CartDrawer go={go} onClose={() => setCartOpen(false)} />}
    </AppShell>
  );
}
