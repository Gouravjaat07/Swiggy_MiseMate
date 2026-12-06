import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Languages, LoaderCircle, X } from 'lucide-react';
import { useTranslation } from './useTranslation';
import { formatCount } from '../app/format';
import { BUILT_IN_LANGUAGE_ALIASES, normalizeLanguageName } from './localeConfig';

export function LanguageSelector() {
  const { language, languages, switchLanguage, addLanguage, loading, error, clearError, t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [languageName, setLanguageName] = useState('');
  const [usageNotice, setUsageNotice] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (dialogOpen) inputRef.current?.focus();
  }, [dialogOpen]);

  useEffect(() => {
    if (!dialogOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDialogOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [dialogOpen]);

  const choose = (id: string) => {
    switchLanguage(id);
    setMenuOpen(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearError();
    const name = languageName.trim();
    if (!name) return;
    const builtIn = languages.find((item) =>
      [item.name, item.nativeName, item.id, ...(BUILT_IN_LANGUAGE_ALIASES[item.id] ?? [])]
        .some((value) => normalizeLanguageName(value) === normalizeLanguageName(name)));
    if (builtIn) {
      choose(builtIn.id);
      setDialogOpen(false);
      setLanguageName('');
      return;
    }
    const existing = languages.find((item) => item.custom && normalizeLanguageName(item.name) === normalizeLanguageName(name));
    if (existing) {
      choose(existing.id);
      setDialogOpen(false);
      setLanguageName('');
      return;
    }
    try {
      const result = await addLanguage(name);
      const estimated = formatCount((result.estimatedInputTokens ?? 0) + (result.estimatedOutputTokens ?? 0));
      const actual = result.usage?.totalTokens;
      setUsageNotice(actual === undefined
        ? t('dialog.usageEstimated', { name, estimated })
        : t('dialog.usageActual', {
            name, estimated, actual: formatCount(actual),
            input: formatCount(result.usage!.inputTokens), output: formatCount(result.usage!.outputTokens),
          }));
      setDialogOpen(false);
      setLanguageName('');
    } catch {
      // Provider retains a safe translated error and leaves the current language active.
    }
  };

  return (
    <>
      {usageNotice && <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-[80] max-w-sm rounded-xl border border-slate-200 bg-white p-3 shadow-xl text-xs text-[#535665]">
        <p>{usageNotice}</p><button type="button" onClick={() => setUsageNotice('')} className="mt-1 font-semibold text-[#C25305]">{t('common.dismiss')}</button>
      </div>}
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          aria-label={`${t('nav.language')}: ${language.nativeName}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-2 sm:px-3 rounded-xl border border-slate-200 bg-white hover:border-[#FC8019] text-xs sm:text-sm font-semibold text-[#171A29] cursor-pointer"
        >
          <Languages className="w-4 h-4 text-[#FC8019] shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline max-w-24 truncate">{language.nativeName}</span>
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        {menuOpen && (
          <div role="menu" aria-label={t('nav.language')} className="absolute right-0 top-full mt-2 z-50 w-52 max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
            {languages.map((item) => (
              <button key={item.id} role="menuitemradio" aria-checked={item.id === language.id} type="button"
                onClick={() => choose(item.id)} className="w-full min-h-10 flex items-center justify-between gap-2 rounded-xl px-3 text-left text-sm hover:bg-[#FFF4EB] cursor-pointer">
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span className="truncate">{item.nativeName}</span>
                  {item.status === 'partial' && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-[#686B78] shrink-0">{t('common.partial')}</span>
                  )}
                </span>
                {item.id === language.id && <Check className="w-4 h-4 text-[#FC8019] shrink-0" aria-hidden="true" />}
              </button>
            ))}
            <div className="border-t border-slate-100 mt-1 pt-1">
              <button role="menuitem" type="button" onClick={() => { setMenuOpen(false); setDialogOpen(true); clearError(); }}
                className="w-full min-h-10 rounded-xl px-3 text-left text-sm font-semibold text-[#C25305] hover:bg-[#FFF4EB] cursor-pointer">
                + {t('dialog.addLanguage')}
              </button>
            </div>
          </div>
        )}
      </div>

      {dialogOpen && (
        <div className="fixed inset-0 z-[70] bg-[#171A29]/45 p-4 flex items-center justify-center" onMouseDown={(e) => { if (e.target === e.currentTarget) setDialogOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="language-dialog-title" aria-describedby="language-dialog-description" className="w-full max-w-md rounded-2xl bg-white p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3"><h2 id="language-dialog-title" className="text-lg font-bold text-[#171A29]">{t('dialog.addLanguage')}</h2>
              <button type="button" aria-label={t('common.close')} onClick={() => setDialogOpen(false)} className="-mt-1 -mr-1 rounded-lg p-2 hover:bg-slate-100"><X className="h-4 w-4" aria-hidden="true" /></button>
            </div>
            <p id="language-dialog-description" className="mt-1 text-sm text-[#686B78]">{t('dialog.languageName')}</p>
            <form onSubmit={submit} className="mt-4 space-y-3">
              <label htmlFor="custom-language-name" className="sr-only">{t('dialog.languageName')}</label>
              <input ref={inputRef} id="custom-language-name" value={languageName} maxLength={40} autoComplete="off"
                onChange={(event) => { setLanguageName(event.target.value); clearError(); }}
                placeholder={t('dialog.languageExample')} disabled={loading}
                className="w-full min-h-11 rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20 disabled:bg-slate-50" />
              {loading && <p role="status" aria-live="polite" className="flex items-start gap-2 text-xs text-[#535665]"><LoaderCircle className="w-4 h-4 animate-spin text-[#FC8019] shrink-0" />{t('dialog.loading')}</p>}
              {error && <div role="alert" className="space-y-2 text-xs text-[#B42318]"><p>{error}</p><button type="button" onClick={() => inputRef.current?.form?.requestSubmit()} className="underline font-semibold">{t('common.retry')}</button></div>}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => { setDialogOpen(false); clearError(); }} className="min-h-10 px-3.5 rounded-xl border border-slate-200 text-sm font-medium">{t('common.cancel')}</button>
                <button type="submit" disabled={loading || !languageName.trim()} className="min-h-10 px-4 rounded-xl bg-[#FC8019] hover:bg-[#E56E0C] text-white text-sm font-semibold disabled:opacity-50 inline-flex items-center gap-2">
                  {loading && <LoaderCircle className="w-4 h-4 animate-spin" />}{loading ? t('dialog.preparing', { language: languageName.trim() }) : t('common.apply')}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
