import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, CakeSlice, CupSoda, Loader2, Salad, Store, UtensilsCrossed, X } from 'lucide-react';
import { formatPaise } from './money';
import { useTranslation } from '../i18n/useTranslation';
import { dishImageFor, restaurantImageFor } from './foodImages';

/* ---------- Buttons ---------- */

type ButtonVariant = 'primary' | 'dark' | 'outline' | 'danger-outline' | 'ghost' | 'success';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[#FC8019] hover:bg-[#E56E0C] text-white',
  dark: 'bg-[#171A29] hover:bg-[#282C3F] text-white',
  outline: 'border border-slate-200 hover:border-slate-300 text-[#171A29] bg-white',
  'danger-outline': 'border border-red-200 text-[#D92D20] hover:bg-red-50 bg-white',
  ghost: 'text-[#535665] hover:text-[#171A29] hover:bg-slate-100',
  success: 'bg-[#1BA672] hover:bg-[#14855c] text-white',
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  loadingLabel?: string;
}

export function Button({ variant = 'primary', loading = false, loadingLabel, children, className = '', disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
}

/* ---------- Layout ---------- */

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`bg-white rounded-2xl border border-slate-200/80 p-5 ${className}`}>{children}</section>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#171A29]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[#686B78]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-base font-bold text-[#171A29]">{children}</h2>;
}

export function DemoBanner({ text }: { text: string }) {
  return (
    <div role="note" className="rounded-2xl bg-[#171A29] text-white px-4 py-3 text-xs font-bold flex items-center gap-2">
      <AlertTriangle className="w-4 h-4 text-[#FC8019] shrink-0" aria-hidden />
      <span>{text}</span>
    </div>
  );
}

/* ---------- States ---------- */

export function LoadingState({ label, lines = 3 }: { label: string; lines?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label={label} role="status">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-16 rounded-2xl bg-white border border-slate-200/80 animate-pulse" aria-hidden />
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center space-y-2">
      {icon && <div className="mx-auto w-11 h-11 rounded-2xl bg-[#FFF4EB] text-[#FC8019] flex items-center justify-center">{icon}</div>}
      <h3 className="text-base font-bold text-[#171A29]">{title}</h3>
      {body && <p className="text-sm text-[#686B78] max-w-md mx-auto">{body}</p>}
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, code, onRetry, retryLabel }: { message: string; code?: string; onRetry?: () => void; retryLabel: string }) {
  return (
    <div role="alert" className="bg-white rounded-2xl border border-red-200 p-6 text-center space-y-2">
      <div className="mx-auto w-11 h-11 rounded-2xl bg-red-50 text-[#D92D20] flex items-center justify-center">
        <AlertTriangle className="w-5 h-5" aria-hidden />
      </div>
      <p className="text-sm text-[#282C3F] font-medium">{message}</p>
      {code && <p className="text-[11px] font-mono text-[#686B78]">{code}</p>}
      {onRetry && (
        <div className="pt-1">
          <Button variant="dark" onClick={onRetry}>{retryLabel}</Button>
        </div>
      )}
    </div>
  );
}

/* ---------- Modal + confirm ---------- */

export function Modal({ title, onClose, children, labelledBy }: { title: string; onClose: () => void; children: React.ReactNode; labelledBy?: string }) {
  const { t } = useTranslation();
  const id = useId();
  const titleId = labelledBy ?? `${id}-title`;
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    panelRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute inset-0 bg-[#171A29]/50" aria-hidden />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative w-full sm:max-w-md max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-base font-bold text-[#171A29]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-2 -m-1 rounded-lg text-[#686B78] hover:text-[#171A29] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, body, confirmLabel, cancelLabel, danger = false, busy = false, onConfirm, onCancel }: {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="text-sm text-[#535665]">{body}</p>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onCancel} disabled={busy}>{cancelLabel}</Button>
        <Button variant={danger ? 'danger-outline' : 'primary'} onClick={onConfirm} loading={busy}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

/* ---------- Status, tabs, timeline ---------- */

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-[#535665]',
  success: 'bg-[#E7F6F0] text-[#1BA672]',
  warning: 'bg-[#FFFAEB] text-[#B54708]',
  danger: 'bg-[#FEF2F2] text-[#D92D20]',
  info: 'bg-[#EFF6FF] text-[#1D4ED8]',
  brand: 'bg-[#FFF4EB] text-[#C25305]',
};

export function StatusBadge({ tone = 'neutral', children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ${TONE_CLASSES[tone]}`}>
      {children}
    </span>
  );
}

export function statusToneFor(status: string): Tone {
  const s = status.toUpperCase();
  if (['DELIVERED', 'COMPLETED', 'SUCCEEDED', 'ACTIVE', 'APPROVED', 'CONFIRMED', 'VERIFIED', 'RESOLVED', 'AVAILABLE', 'ENABLED', 'CLAIMED', 'READ', 'JOINED'].includes(s)) return 'success';
  if (['CANCELLED', 'FAILED', 'EXPIRED', 'REVOKED', 'REJECTED', 'PAYMENT_FAILED', 'VALIDATION_FAILED'].includes(s)) return 'danger';
  if (['PENDING', 'PROCESSING', 'IN_PROGRESS', 'PAYMENT_PENDING', 'SUBMISSION_UNKNOWN', 'CANCEL_REQUESTED', 'SUSPENDED', 'PAUSED', 'DRAFT', 'OPEN', 'WAITING_FOR_USER', 'PARTIAL'].includes(s)) return 'warning';
  if (['PREPARING', 'READY', 'PICKED_UP', 'AT_DROP_POINT', 'LOCKED', 'CLOSING'].includes(s)) return 'info';
  return 'neutral';
}

export interface TabOption {
  id: string;
  label: string;
  count?: number;
}

export function SegmentedTabs({ options, value, onChange, label }: { options: TabOption[]; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full overflow-x-auto no-scrollbar gap-1 p-1 bg-white rounded-xl border border-slate-200/80">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              active ? 'bg-[#171A29] text-white' : 'text-[#535665] hover:text-[#171A29] hover:bg-slate-100'
            }`}
          >
            {opt.label}
            {typeof opt.count === 'number' && <span className="ml-1.5 font-mono tabular-nums opacity-80">{opt.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export interface TimelineItem {
  key: string;
  label: string;
  detail?: string;
  at?: string;
  state: 'done' | 'active' | 'todo' | 'failed';
}

export function StatusTimeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="space-y-0">
      {items.map((item, i) => {
        const last = i === items.length - 1;
        const dot =
          item.state === 'done'
            ? 'bg-[#1BA672] border-[#1BA672]'
            : item.state === 'failed'
              ? 'bg-[#D92D20] border-[#D92D20]'
              : item.state === 'active'
                ? 'bg-white border-[#FC8019] ring-4 ring-[#FC8019]/20'
                : 'bg-white border-slate-300';
        return (
          <li key={item.key} className="flex gap-3">
            <div className="flex flex-col items-center" aria-hidden>
              <span className={`mt-1 w-3.5 h-3.5 rounded-full border-2 ${dot}`} />
              {!last && <span className="w-0.5 flex-1 bg-slate-200 min-h-[14px]" />}
            </div>
            <div className={`pb-4 min-w-0 ${item.state === 'todo' ? 'opacity-60' : ''}`}>
              <div className="text-sm font-semibold text-[#171A29]">{item.label}</div>
              {item.detail && <div className="text-xs text-[#686B78] mt-0.5">{item.detail}</div>}
              {item.at && <div className="text-[11px] font-mono text-[#686B78] mt-0.5 tabular-nums">{item.at}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export interface ProgressStep {
  key: string;
  label: string;
  state: 'done' | 'active' | 'todo';
}

/** Honest step list: states come from explicit props, never invented progress. */
export function OperationProgress({ title, steps }: { title: string; steps: ProgressStep[] }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3" role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-sm font-bold text-[#171A29]">
        <Loader2 className="w-4 h-4 animate-spin text-[#FC8019]" aria-hidden />
        {title}
      </div>
      <ul className="space-y-2">
        {steps.map((step) => (
          <li key={step.key} className="flex items-center gap-2.5 text-xs">
            <span
              aria-hidden
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                step.state === 'done' ? 'bg-[#1BA672] text-white' : step.state === 'active' ? 'bg-[#FC8019] text-white' : 'bg-slate-100 text-[#686B78]'
              }`}
            >
              {step.state === 'done' ? '✓' : step.state === 'active' ? '●' : '○'}
            </span>
            <span className={step.state === 'todo' ? 'text-[#686B78]' : 'text-[#171A29] font-medium'}>{step.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Forms, money, food ---------- */

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string | null; children: React.ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-xs font-semibold text-[#535665]">
      {label}
      <span className="block mt-1 font-normal">{children}</span>
      {hint && !error && <span className="block mt-1 text-[11px] font-normal text-[#686B78]">{hint}</span>}
      {error && (
        <span role="alert" className="block mt-1 text-[11px] font-semibold text-[#D92D20]">
          {error}
        </span>
      )}
    </label>
  );
}

export const inputCls =
  'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#FC8019] focus:ring-2 focus:ring-[#FC8019]/20 bg-white text-[#171A29] transition-colors disabled:opacity-60 disabled:bg-slate-50';

export function Money({ paise, className = '' }: { paise: number | null | undefined; className?: string }) {
  return <span className={`font-mono tabular-nums ${className}`}>{formatPaise(paise)}</span>;
}

export type FoodImageKind = 'dish' | 'restaurant';

function PlaceholderIcon({ kind, category }: { kind: FoodImageKind; category?: string }) {
  const cls = 'w-[30%] h-[30%] max-w-10 max-h-10 min-w-5 min-h-5';
  if (kind === 'restaurant') return <Store className={cls} aria-hidden />;
  if (category === 'Beverages') return <CupSoda className={cls} aria-hidden />;
  if (category === 'Desserts & Sweets') return <CakeSlice className={cls} aria-hidden />;
  if (category === 'Healthy Bowls') return <Salad className={cls} aria-hidden />;
  return <UtensilsCrossed className={cls} aria-hidden />;
}

/**
 * Resolves the dish/restaurant photo from the centralized seedKey manifest
 * (src/app/foodImages.ts). Unknown items get a neutral category placeholder —
 * never an unrelated dish photograph.
 */
export function FoodImage({ name, seedKey, kind = 'dish', category, className = '', eager = false }: {
  name: string;
  seedKey?: string | null;
  kind?: FoodImageKind;
  category?: string;
  className?: string;
  eager?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const photo = kind === 'restaurant' ? restaurantImageFor(seedKey) : dishImageFor(seedKey);
  if (!photo || imgFailed) {
    return (
      <div className={`flex items-center justify-center bg-[#F5F6F8] text-[#B0B3BE] ${className}`} role="img" aria-label={name}>
        <PlaceholderIcon kind={kind} category={category} />
      </div>
    );
  }
  return (
    <img
      src={photo.src}
      alt={name}
      loading={eager ? 'eager' : 'lazy'}
      onError={() => setImgFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
