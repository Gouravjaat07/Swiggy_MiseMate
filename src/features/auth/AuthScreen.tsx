import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { SwiggyMark } from '../../components/SwiggyVisuals';
import { useTranslation } from '../../i18n/useTranslation';
import { useAuth } from '../../hooks/useAuth';
import { getCampuses } from '../../api/misemate.api';
import { friendlyMessage } from '../../api/client';
import type { CampusDto } from '../../api/types';

export function AuthScreen({ initialMode, onBack }: {
  initialMode?: 'login' | 'register';
  onBack?: () => void;
} = {}) {
  const { t } = useTranslation();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode || 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [campusId, setCampusId] = useState('');
  const [campuses, setCampuses] = useState<CampusDto[]>([]);
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCampuses()
      .then((data) => { if (!cancelled) setCampuses(data.items); })
      .catch(() => { /* campus list is optional; registration works without it */ });
    return () => { cancelled = true; };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'register' && !adultConfirmed) {
      setError(t('auth.adultRequired'));
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          email: email.trim(), password, displayName: displayName.trim(),
          ...(campusId ? { campusId } : {}),
          adultConfirmed: true, personalizationConsent: true,
        });
      }
    } catch (err) {
      setError(friendlyMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-orange-500/5 p-6 sm:p-8">
        <div className="flex items-center gap-2.5 mb-1">
          <SwiggyMark className="w-8 h-8" />
          <span className="text-lg font-extrabold tracking-tight">Swiggy MiseMate</span>
        </div>
        <p className="text-sm text-[#535665] mb-6">{t('auth.subtitle')}</p>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl mb-6" role="tablist">
          {(['login', 'register'] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => { setMode(m); setError(null); }}
              className={`py-2 rounded-lg text-sm font-semibold transition ${mode === m ? 'bg-white shadow text-[#171A29]' : 'text-[#535665]'}`}
            >
              {m === 'login' ? t('auth.loginTab') : t('auth.registerTab')}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === 'register' && (
            <label className="block">
              <span className="text-xs font-semibold text-[#535665]">{t('auth.displayName')}</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                maxLength={80}
                autoComplete="name"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                placeholder={t('auth.displayNamePh')}
              />
            </label>
          )}
          <label className="block">
            <span className="text-xs font-semibold text-[#535665]">{t('auth.email')}</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete={mode === 'login' ? 'username' : 'email'}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              placeholder="student@campus.edu"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#535665]">{t('auth.password')}</span>
            <div className="mt-1 relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === 'register' ? 10 : 1}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 pr-11 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                placeholder={mode === 'register' ? t('auth.passwordHint') : '••••••••••'}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>
          {mode === 'register' && campuses.length > 0 && (
            <label className="block">
              <span className="text-xs font-semibold text-[#535665]">{t('auth.campus')}</span>
              <select
                value={campusId}
                onChange={(e) => setCampusId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 bg-white"
              >
                <option value="">{t('auth.campusLater')}</option>
                {campuses.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </label>
          )}
          {mode === 'register' && (
            <label className="flex items-start gap-2.5 text-xs text-[#535665] cursor-pointer">
              <input
                type="checkbox"
                checked={adultConfirmed}
                onChange={(e) => setAdultConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-orange-600"
              />
              <span>{t('auth.adultConfirm')}</span>
            </label>
          )}
          {error && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#FC8019] hover:bg-[#e56e0e] disabled:opacity-60 text-white font-bold text-sm py-3 flex items-center justify-center gap-2 transition"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? t('auth.loginCta') : t('auth.registerCta')}
          </button>
        </form>
        <p className="mt-4 text-[11px] leading-relaxed text-slate-500">{t('auth.privacyNote')}</p>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mt-3 w-full text-center text-xs font-semibold text-[#535665] hover:text-[#171A29] transition-colors cursor-pointer min-h-[32px]"
          >
            ← {t('common.back')}
          </button>
        )}
      </div>
    </div>
  );
}
