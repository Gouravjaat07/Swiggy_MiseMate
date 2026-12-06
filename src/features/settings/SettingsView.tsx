import React, { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, LogOut } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import { dietLabel, spiceLabel } from '../../app/labels';
import { useAuth } from '../../hooks/useAuth';
import { getBudget, patchProfile, putBudget, putPreferences } from '../../api/misemate.api';
import { friendlyMessage } from '../../api/client';

const TIMEZONES = ['Asia/Kolkata', 'Asia/Dubai', 'America/New_York', 'America/Chicago', 'Europe/London', 'Australia/Sydney'];
const DIETS = ['VEG', 'VEGAN', 'EGGETARIAN', 'NON_VEG', 'JAIN'];
const SPICES = ['MILD', 'MEDIUM', 'SPICY', 'ANY'];

function csv(value: string): string[] {
  return value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4">
      <h2 className="text-sm font-bold text-[#171A29]">{title}</h2>
      {children}
    </section>
  );
}

const inputCls = 'mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 bg-white';
const labelCls = 'block text-xs font-semibold text-[#535665]';

export function SettingsView({ onClose, onChanged }: { onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation();
  const { user, profile, preferences, setProfile, setPreferences, logout } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [program, setProgram] = useState(profile?.program || '');
  const [timeZone, setTimeZone] = useState(profile?.timeZone || 'Asia/Kolkata');
  const [protein, setProtein] = useState(String(profile?.proteinTargetG ?? 55));
  const [diet, setDiet] = useState<string>(preferences?.dietType || 'VEG');
  const [allergens, setAllergens] = useState((preferences?.allergens || []).join(', '));
  const [disliked, setDisliked] = useState((preferences?.dislikedIngredients || []).join(', '));
  const [spice, setSpice] = useState(preferences?.spice || 'ANY');
  const [daily, setDaily] = useState('');
  const [weekly, setWeekly] = useState('');
  const [monthly, setMonthly] = useState('');
  const [perMeal, setPerMeal] = useState('');

  useEffect(() => {
    let cancelled = false;
    getBudget()
      .then((d) => {
        if (cancelled || !d.budget) return;
        const show = (p: number | null) => (p == null ? '' : String(Math.round(p / 100)));
        setDaily(show(d.budget.dailyPaise));
        setWeekly(show(d.budget.weeklyPaise));
        setMonthly(show(d.budget.monthlyPaise));
        setPerMeal(show(d.budget.perMealPaise));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const saveProfile = async () => {
    setBusy('profile'); setError(null); setSaved(null);
    try {
      const out = await patchProfile({ displayName: displayName.trim(), program: program.trim(), timeZone, proteinTargetG: Math.max(0, Number(protein) || 0) });
      setProfile(out.profile);
      setSaved(t('common.saved'));
      onChanged();
    } catch (err) {
      setError(friendlyMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const savePreferences = async () => {
    setBusy('prefs'); setError(null); setSaved(null);
    try {
      const out = await putPreferences({
        dietType: diet as 'VEG', allergens: csv(allergens), dislikedIngredients: csv(disliked),
        spice: spice as 'ANY', cuisineInclude: [], cuisineExclude: [], restrictions: [],
      });
      setPreferences(out.preferences);
      setSaved(t('common.saved'));
      onChanged();
    } catch (err) {
      setError(friendlyMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const rupees = (v: string): number | null => {
    if (v.trim() === '') return null;
    const n = Math.round(Number(v) * 100);
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  };

  const saveBudget = async () => {
    setBusy('budget'); setError(null); setSaved(null);
    try {
      await putBudget({ dailyPaise: rupees(daily), weeklyPaise: rupees(weekly), monthlyPaise: rupees(monthly), perMealPaise: rupees(perMeal) });
      setSaved(t('common.saved'));
      onChanged();
    } catch (err) {
      setError(friendlyMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#535665] hover:text-[#171A29] min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" /> {t('settings.close')}
        </button>
        <h1 className="text-xl font-bold text-[#171A29]">{t('settings.title')}</h1>
      </div>

      {error && <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-700">{error}</div>}
      {saved && <div role="status" className="rounded-xl bg-green-50 border border-green-200 px-3 py-2.5 text-xs text-green-700">{saved}</div>}

      <Section title={t('common.account')}>
        <div className="text-sm"><span className="text-[#535665]">{t('settings.email')}: </span><strong>{user?.email}</strong></div>
        <button
          type="button"
          onClick={() => logout()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 min-h-[44px]"
        >
          <LogOut className="w-4 h-4" /> {t('auth.logout')}
        </button>
      </Section>

      <Section title={t('settings.profile')}>
        <label className={labelCls}>{t('settings.displayName')}
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} className={inputCls} />
        </label>
        <label className={labelCls}>{t('settings.program')}
          <input value={program} onChange={(e) => setProgram(e.target.value)} maxLength={120} className={inputCls} />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className={labelCls}>{t('settings.timezone')}
            <select value={timeZone} onChange={(e) => setTimeZone(e.target.value)} className={inputCls}>
              {TIMEZONES.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
          </label>
          <label className={labelCls}>{t('settings.proteinTarget')}
            <input value={protein} onChange={(e) => setProtein(e.target.value)} inputMode="numeric" className={inputCls} />
          </label>
        </div>
        <button type="button" onClick={saveProfile} disabled={busy !== null} className="rounded-xl bg-[#171A29] text-white text-xs font-bold px-4 py-2.5 min-h-[44px] disabled:opacity-60 inline-flex items-center gap-2">
          {busy === 'profile' && <Loader2 className="w-4 h-4 animate-spin" />}{t('common.save')}
        </button>
      </Section>

      <Section title={t('settings.preferences')}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className={labelCls}>{t('settings.diet')}
            <select value={diet} onChange={(e) => setDiet(e.target.value)} className={inputCls}>
              {DIETS.map((d) => <option key={d} value={d}>{dietLabel(t, d)}</option>)}
            </select>
          </label>
          <label className={labelCls}>{t('settings.spice')}
            <select value={spice} onChange={(e) => setSpice(e.target.value)} className={inputCls}>
              {SPICES.map((s) => <option key={s} value={s}>{spiceLabel(t, s)}</option>)}
            </select>
          </label>
        </div>
        <label className={labelCls}>{t('settings.allergens')}
          <input value={allergens} onChange={(e) => setAllergens(e.target.value)} className={inputCls} placeholder={t('settings.allergyPh')} />
        </label>
        <p className="-mt-2 text-[11px] text-slate-500">{t('settings.allergensHint')}</p>
        <label className={labelCls}>{t('settings.disliked')}
          <input value={disliked} onChange={(e) => setDisliked(e.target.value)} className={inputCls} placeholder={t('settings.dislikePh')} />
        </label>
        <button type="button" onClick={savePreferences} disabled={busy !== null} className="rounded-xl bg-[#171A29] text-white text-xs font-bold px-4 py-2.5 min-h-[44px] disabled:opacity-60 inline-flex items-center gap-2">
          {busy === 'prefs' && <Loader2 className="w-4 h-4 animate-spin" />}{t('common.save')}
        </button>
      </Section>

      <Section title={t('settings.budget')}>
        <p className="text-[11px] text-slate-500">{t('settings.budgetHint')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className={labelCls}>{t('settings.daily')}<input value={daily} onChange={(e) => setDaily(e.target.value)} inputMode="numeric" className={inputCls} placeholder="300" /></label>
          <label className={labelCls}>{t('settings.weekly')}<input value={weekly} onChange={(e) => setWeekly(e.target.value)} inputMode="numeric" className={inputCls} placeholder="1125" /></label>
          <label className={labelCls}>{t('settings.monthly')}<input value={monthly} onChange={(e) => setMonthly(e.target.value)} inputMode="numeric" className={inputCls} placeholder="4500" /></label>
          <label className={labelCls}>{t('settings.perMeal')}<input value={perMeal} onChange={(e) => setPerMeal(e.target.value)} inputMode="numeric" className={inputCls} placeholder="135" /></label>
        </div>
        <button type="button" onClick={saveBudget} disabled={busy !== null} className="rounded-xl bg-[#171A29] text-white text-xs font-bold px-4 py-2.5 min-h-[44px] disabled:opacity-60 inline-flex items-center gap-2">
          {busy === 'budget' && <Loader2 className="w-4 h-4 animate-spin" />}{t('common.save')}
        </button>
      </Section>

      <p className="text-[11px] text-slate-500 text-center">{t('settings.languageNote')}</p>
    </div>
  );
}
