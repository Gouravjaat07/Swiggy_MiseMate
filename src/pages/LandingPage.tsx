import React, { useState } from 'react';
import {
  ArrowRight, Award, CalendarCheck, Check, Clock, GraduationCap, HeartPulse,
  MapPin, Menu, PiggyBank, Salad, ShoppingBasket, Users, UtensilsCrossed, Wallet, X,
} from 'lucide-react';
import { SwiggyMark } from '../components/SwiggyVisuals';
import { LanguageSelector } from '../i18n/LanguageSelector';
import type { TranslationKey } from '../i18n/types';
import { useTranslation } from '../i18n/useTranslation';
import { navigate, type RouteId } from '../app/router';
import { HERO_IMAGE_HEIGHT, HERO_IMAGE_SRC, HERO_IMAGE_WIDTH } from '../assets/images/landing/heroArt';

function scrollToSection(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

const NAV_LINKS = [
  { key: 'landing.navHome', target: 'top' },
  { key: 'landing.navFeatures', target: 'features' },
  { key: 'landing.navAbout', target: 'about' },
  { key: 'landing.navHow', target: 'how' },
  { key: 'landing.navStudents', target: 'students' },
] as const;

function Navbar({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const jump = (target: string) => { setOpen(false); scrollToSection(target); };
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => jump('top')}
          className="flex items-center gap-2.5 font-extrabold tracking-tight text-[#171A29] cursor-pointer min-h-[44px]"
          aria-label="Swiggy MiseMate"
        >
          <SwiggyMark className="w-7 h-7" />
          <span className="hidden xs:inline sm:inline">Swiggy MiseMate</span>
        </button>
        <nav aria-label={t('landing.navHome')} className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((l) => (
            <button
              key={l.key}
              type="button"
              onClick={() => jump(l.target)}
              className="px-3 py-2 rounded-lg text-sm font-semibold text-[#535665] hover:text-[#171A29] hover:bg-slate-100 transition-colors cursor-pointer min-h-[40px]"
            >
              {t(l.key)}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSelector />
          <button
            type="button"
            onClick={onLogin}
            className="hidden sm:inline-flex rounded-xl px-4 py-2 text-sm font-bold text-[#171A29] hover:bg-slate-100 transition-colors cursor-pointer min-h-[40px]"
          >
            {t('landing.navLogin')}
          </button>
          <button
            type="button"
            onClick={onRegister}
            className="rounded-xl bg-[#FC8019] hover:bg-[#e56e0e] text-white text-sm font-bold px-4 py-2 transition-colors cursor-pointer min-h-[40px]"
          >
            {t('landing.navGetStarted')}
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? t('landing.close') : t('landing.menu')}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label={t('landing.menu')} className="lg:hidden border-t border-slate-200/80 bg-white px-4 py-3 space-y-1">
          {NAV_LINKS.map((l) => (
            <button
              key={l.key}
              type="button"
              onClick={() => jump(l.target)}
              className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#171A29] hover:bg-slate-100 transition-colors cursor-pointer min-h-[44px]"
            >
              {t(l.key)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => { setOpen(false); onLogin(); }}
            className="sm:hidden block w-full text-left px-3 py-2.5 rounded-xl text-sm font-bold text-[#171A29] hover:bg-slate-100 transition-colors cursor-pointer min-h-[44px]"
          >
            {t('landing.navLogin')}
          </button>
        </nav>
      )}
    </header>
  );
}

function Hero({ onRegister }: { onRegister: () => void }) {
  const { t } = useTranslation();
  return (
    <section id="top" className="scroll-mt-24 bg-[#FFF9F4]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <div className="space-y-5">
          <p className="text-xs font-extrabold tracking-[0.2em] text-[#FC8019]">{t('landing.heroEyebrow')}</p>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#171A29] leading-[1.05]">
            {t('landing.heroTitle')}
          </h1>
          <p className="text-base sm:text-lg text-[#535665] max-w-md">{t('landing.heroSub')}</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onRegister}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FC8019] hover:bg-[#e56e0e] text-white font-bold px-6 py-3.5 transition-colors cursor-pointer min-h-[52px]"
            >
              {t('landing.heroCtaPrimary')} <ArrowRight className="w-4 h-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="inline-flex items-center justify-center rounded-2xl border-2 border-[#171A29]/15 hover:border-[#171A29]/40 text-[#171A29] font-bold px-6 py-3.5 transition-colors cursor-pointer min-h-[52px]"
            >
              {t('landing.heroCtaSecondary')}
            </button>
          </div>
          <ul className="flex flex-wrap gap-2 pt-1">
            {[t('landing.chip1'), t('landing.chip2'), t('landing.chip3')].map((chip) => (
              <li
                key={chip}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200/80 px-3 py-1.5 text-xs font-bold text-[#535665]"
              >
                <Check className="w-3.5 h-3.5 text-[#0E9F6E]" aria-hidden /> {chip}
              </li>
            ))}
          </ul>
        </div>
        <figure data-testid="landing-hero-art" className="relative">
          <img
            src={HERO_IMAGE_SRC}
            alt={t('landing.heroAlt')}
            width={HERO_IMAGE_WIDTH}
            height={HERO_IMAGE_HEIGHT}
            loading="eager"
            fetchPriority="high"
            className="w-full aspect-video object-cover object-center rounded-3xl border border-slate-200/80 shadow-xl shadow-orange-500/10"
          />
        </figure>
      </div>
    </section>
  );
}

const HIGHLIGHTS = [
  { icon: CalendarCheck, title: 'landing.hi1t', body: 'landing.hi1d' },
  { icon: UtensilsCrossed, title: 'landing.hi2t', body: 'landing.hi2d' },
  { icon: Wallet, title: 'landing.hi3t', body: 'landing.hi3d' },
  { icon: Salad, title: 'landing.hi4t', body: 'landing.hi4d' },
  { icon: Award, title: 'landing.hi5t', body: 'landing.hi5d' },
] as const;

function Highlights() {
  const { t } = useTranslation();
  return (
    <section aria-label={t('landing.navFeatures')} className="bg-white border-b border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {HIGHLIGHTS.map((h) => (
          <div
            key={h.title}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 hover:border-[#FC8019]/50 hover:shadow-md hover:shadow-orange-500/5 transition"
          >
            <h.icon className="w-5 h-5 text-[#FC8019]" aria-hidden />
            <p className="mt-2 text-sm font-bold text-[#171A29]">{t(h.title)}</p>
            <p className="mt-0.5 text-xs text-[#686B78]">{t(h.body)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function About() {
  const { t } = useTranslation();
  const cards = [
    { title: 'landing.about1t', body: 'landing.about1d' },
    { title: 'landing.about2t', body: 'landing.about2d' },
    { title: 'landing.about3t', body: 'landing.about3d' },
  ] as const;
  return (
    <section id="about" className="scroll-mt-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 text-center space-y-4">
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#171A29]">{t('landing.aboutTitle')}</h2>
        <p className="text-lg sm:text-xl font-bold text-[#FC8019]">{t('landing.aboutPunch')}</p>
        <p className="text-sm sm:text-base text-[#535665] max-w-xl mx-auto">{t('landing.aboutSub')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 text-left">
          {cards.map((c, i) => (
            <div key={c.title} className="rounded-3xl border border-slate-200/80 bg-[#FFF9F4] p-6">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#171A29] text-white text-sm font-extrabold">
                {i + 1}
              </span>
              <p className="mt-3 text-base font-bold text-[#171A29]">{t(c.title)}</p>
              <p className="mt-1 text-sm text-[#535665]">{t(c.body)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const FEATURES: Array<{ icon: typeof Wallet; title: TranslationKey; body: TranslationKey; route: RouteId }> = [
  { icon: CalendarCheck, title: 'landing.f1t', body: 'landing.f1d', route: 'plan' },
  { icon: UtensilsCrossed, title: 'landing.f2t', body: 'landing.f2d', route: 'catalog' },
  { icon: ShoppingBasket, title: 'landing.f3t', body: 'landing.f3d', route: 'catalog' },
  { icon: Wallet, title: 'landing.f4t', body: 'landing.f4d', route: 'budget' },
  { icon: Salad, title: 'landing.f5t', body: 'landing.f5d', route: 'nutrition' },
  { icon: Award, title: 'landing.f6t', body: 'landing.f6d', route: 'rewards' },
  { icon: Clock, title: 'landing.f7t', body: 'landing.f7d', route: 'plan' },
  { icon: MapPin, title: 'landing.f8t', body: 'landing.f8d', route: 'orders' },
];

function FeatureGrid() {
  const { t } = useTranslation();
  return (
    <section id="features" className="scroll-mt-24 bg-[#F5F6F8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-4">
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#171A29] text-center">{t('landing.featTitle')}</h2>
        <p className="text-sm sm:text-base text-[#535665] text-center max-w-xl mx-auto">{t('landing.featSub')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6">
          {FEATURES.map((f) => (
            <article key={f.title} className="rounded-3xl border border-slate-200/80 bg-white p-6 flex flex-col hover:border-[#FC8019]/50 hover:shadow-md hover:shadow-orange-500/5 transition">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-[#FFF4EB]">
                <f.icon className="w-5 h-5 text-[#FC8019]" aria-hidden />
              </span>
              <h3 className="mt-3 text-base font-bold text-[#171A29]">{t(f.title)}</h3>
              <p className="mt-1 text-sm text-[#535665] flex-1">{t(f.body)}</p>
              <button
                type="button"
                onClick={() => navigate(f.route)}
                className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#FC8019] hover:gap-2 transition-all cursor-pointer self-start min-h-[32px]"
              >
                {t('landing.explore')} <ArrowRight className="w-4 h-4" aria-hidden />
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const AUDIENCES = [
  { icon: GraduationCap, title: 'landing.s1t', sub: 'landing.s1s', points: ['landing.s1b1', 'landing.s1b2', 'landing.s1b3', 'landing.s1b4'] },
  { icon: PiggyBank, title: 'landing.s2t', sub: 'landing.s2s', points: ['landing.s2b1', 'landing.s2b2', 'landing.s2b3', 'landing.s2b4'] },
  { icon: HeartPulse, title: 'landing.s3t', sub: 'landing.s3s', points: ['landing.s3b1', 'landing.s3b2', 'landing.s3b3', 'landing.s3b4'] },
  { icon: Users, title: 'landing.s4t', sub: 'landing.s4s', points: ['landing.s4b1', 'landing.s4b2', 'landing.s4b3'] },
] as const;

function ForStudents() {
  const { t } = useTranslation();
  return (
    <section id="students" className="scroll-mt-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-4">
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#171A29] text-center">{t('landing.stTitle')}</h2>
        <p className="text-sm sm:text-base text-[#535665] text-center max-w-xl mx-auto">{t('landing.stSub')}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6">
          {AUDIENCES.map((a) => (
            <article key={a.title} className="rounded-3xl border border-slate-200/80 bg-[#FFF9F4] p-6">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-[#171A29] shrink-0">
                  <a.icon className="w-5 h-5 text-white" aria-hidden />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#171A29]">{t(a.title)}</h3>
                  <p className="text-sm font-semibold text-[#FC8019]">{t(a.sub)}</p>
                </div>
              </div>
              <ul className="mt-4 space-y-2">
                {a.points.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-sm text-[#535665]">
                    <Check className="w-4 h-4 text-[#0E9F6E] mt-0.5 shrink-0" aria-hidden /> {t(p)}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: 'landing.h1t', body: 'landing.h1d' },
  { title: 'landing.h2t', body: 'landing.h2d' },
  { title: 'landing.h3t', body: 'landing.h3d' },
  { title: 'landing.h4t', body: 'landing.h4d' },
] as const;

function HowItWorks() {
  const { t } = useTranslation();
  return (
    <section id="how" className="scroll-mt-24 bg-[#F5F6F8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-4">
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#171A29] text-center">{t('landing.howTitle')}</h2>
        <p className="text-sm sm:text-base text-[#535665] text-center max-w-xl mx-auto">{t('landing.howSub')}</p>
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-6">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative rounded-3xl border border-slate-200/80 bg-white p-6">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#FC8019] text-white text-sm font-extrabold">
                {i + 1}
              </span>
              <p className="mt-3 text-base font-bold text-[#171A29]">{t(s.title)}</p>
              <p className="mt-1 text-sm text-[#535665]">{t(s.body)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function CtaBanner({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  const { t } = useTranslation();
  return (
    <section className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="rounded-3xl bg-[#171A29] px-6 py-12 sm:p-14 text-center space-y-4">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">{t('landing.ctaTitle')}</h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto">{t('landing.ctaSub')}</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onRegister}
              className="inline-flex items-center justify-center rounded-2xl bg-[#FC8019] hover:bg-[#e56e0e] text-white font-bold px-6 py-3.5 transition-colors cursor-pointer min-h-[52px]"
            >
              {t('landing.ctaPrimary')}
            </button>
            <button
              type="button"
              onClick={onLogin}
              className="inline-flex items-center justify-center rounded-2xl border-2 border-white/25 hover:border-white/60 text-white font-bold px-6 py-3.5 transition-colors cursor-pointer min-h-[52px]"
            >
              {t('landing.ctaSecondary')}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

const PRODUCT_LINKS: Array<{ key: TranslationKey; route: RouteId }> = [
  { key: 'nav.plan', route: 'plan' },
  { key: 'nav.catalog', route: 'catalog' },
  { key: 'nav.budget', route: 'budget' },
  { key: 'nav.nutrition', route: 'nutrition' },
  { key: 'nav.rewards', route: 'rewards' },
];

function Footer({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  const { t } = useTranslation();
  return (
    <footer className="bg-[#F5F6F8] border-t border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3">
          <span className="flex items-center gap-2.5 font-extrabold tracking-tight text-[#171A29]">
            <SwiggyMark className="w-7 h-7" /> Swiggy MiseMate
          </span>
          <p className="text-sm text-[#535665]">{t('landing.footTag')}</p>
        </div>
        <nav aria-label={t('landing.footExplore')}>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#171A29]">{t('landing.footExplore')}</p>
          <ul className="mt-3 space-y-2">
            {NAV_LINKS.map((l) => (
              <li key={l.key}>
                <button
                  type="button"
                  onClick={() => scrollToSection(l.target)}
                  className="text-sm text-[#535665] hover:text-[#171A29] transition-colors cursor-pointer min-h-[28px]"
                >
                  {t(l.key)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t('landing.footAccount')}>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#171A29]">{t('landing.footAccount')}</p>
          <ul className="mt-3 space-y-2">
            <li>
              <button type="button" onClick={onLogin} className="text-sm text-[#535665] hover:text-[#171A29] transition-colors cursor-pointer min-h-[28px]">
                {t('landing.navLogin')}
              </button>
            </li>
            <li>
              <button type="button" onClick={onRegister} className="text-sm text-[#535665] hover:text-[#171A29] transition-colors cursor-pointer min-h-[28px]">
                {t('landing.navGetStarted')}
              </button>
            </li>
          </ul>
        </nav>
        <nav aria-label={t('landing.footProduct')}>
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#171A29]">{t('landing.footProduct')}</p>
          <ul className="mt-3 space-y-2">
            {PRODUCT_LINKS.map((l) => (
              <li key={l.key}>
                <button
                  type="button"
                  onClick={() => navigate(l.route)}
                  className="text-sm text-[#535665] hover:text-[#171A29] transition-colors cursor-pointer min-h-[28px]"
                >
                  {t(l.key)}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-slate-200/80">
        <p className="max-w-7xl mx-auto px-4 sm:px-6 py-5 text-xs text-[#686B78]">{t('landing.footDisclaimer')}</p>
      </div>
    </footer>
  );
}

export function LandingPage({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  return (
    <div className="min-h-screen bg-white text-[#171A29]">
      <Navbar onLogin={onLogin} onRegister={onRegister} />
      <main>
        <Hero onRegister={onRegister} />
        <Highlights />
        <About />
        <FeatureGrid />
        <ForStudents />
        <HowItWorks />
        <CtaBanner onLogin={onLogin} onRegister={onRegister} />
      </main>
      <Footer onLogin={onLogin} onRegister={onRegister} />
    </div>
  );
}
