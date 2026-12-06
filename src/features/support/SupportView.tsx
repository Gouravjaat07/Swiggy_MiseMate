import React, { useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import { statusLabel, ticketCategoryLabel } from '../../app/labels';
import { formatDateTime } from '../../app/format';
import type { Phase2 } from '../../hooks/usePhase2';

const inputCls = 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-orange-500 bg-white';
const CATS = ['ORDER', 'PAYMENT', 'SLOT', 'STREAK', 'REWARD', 'ACCOUNT', 'OTHER'];

export function SupportView({ phase2 }: { phase2: Phase2 }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('ORDER');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [reply, setReply] = useState('');

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold inline-flex items-center gap-2">
          <LifeBuoy className="w-5 h-5 text-[#FC8019]" /> {t('support.title')}
        </h1>
        <button type="button" onClick={() => setOpen((v) => !v)} className="min-h-[42px] px-4 py-2 rounded-xl bg-[#171A29] text-white text-xs font-bold">
          {t('support.new')}
        </button>
      </div>

      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (subject.trim().length < 4 || message.trim().length < 4) return;
            phase2.createTicket({ category, subject: subject.trim(), message: message.trim() });
            setSubject('');
            setMessage('');
            setOpen(false);
          }}
          className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3"
        >
          <label className="block text-xs font-semibold text-[#535665]">{t('support.category')}
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputCls} mt-1`}>
              {CATS.map((c) => <option key={c} value={c}>{ticketCategoryLabel(t, c)}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#535665]">{t('support.subject')}
            <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={160} className={`${inputCls} mt-1`} />
          </label>
          <label className="block text-xs font-semibold text-[#535665]">{t('support.message')}
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} rows={4} className={`${inputCls} mt-1`} />
          </label>
          <button type="submit" disabled={phase2.busy} className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FC8019] text-white text-xs font-bold disabled:opacity-50">
            {t('support.create')}
          </button>
        </form>
      )}

      {phase2.tickets.data.length === 0 ? (
        <p className="text-sm text-[#686B78] bg-white rounded-2xl border border-slate-200/80 p-6 text-center">{t('support.empty')}</p>
      ) : (
        phase2.tickets.data.map((tk) => (
          <article key={tk._id} className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-[#686B78]">{ticketCategoryLabel(t, tk.category)} · {tk._id.slice(-6)}</div>
                <div className="font-bold text-sm truncate">{tk.subject}</div>
              </div>
              <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-[#F5F6F8] shrink-0">{statusLabel(t, tk.status)}</span>
            </div>
            <button type="button" onClick={() => setExpanded(expanded === tk._id ? null : tk._id)} className="text-xs font-semibold text-[#FC8019] hover:underline">
              {t('support.replies')} ({tk.messages.length})
            </button>
            {expanded === tk._id && (
              <div className="space-y-2 pt-1">
                {tk.messages.map((m, i) => (
                  <div key={i} className={`rounded-xl px-3 py-2 text-xs ${m.authorType === 'ADMIN' ? 'bg-[#FFFAEB] ml-6' : 'bg-[#F5F6F8] mr-6'}`}>
                    <div className="font-bold text-[10px] text-[#686B78]">{statusLabel(t, m.authorType)} · {formatDateTime(m.at)}</div>
                    <div className="mt-0.5">{m.body}</div>
                  </div>
                ))}
                {!['RESOLVED', 'CLOSED'].includes(tk.status) && (
                  <div className="flex gap-2">
                    <input value={reply} onChange={(e) => setReply(e.target.value)} maxLength={2000} placeholder={t('support.reply')} className={inputCls} />
                    <button
                      type="button"
                      disabled={phase2.busy || !reply.trim()}
                      onClick={() => { phase2.replyTicket(tk._id, reply.trim()); setReply(''); }}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#171A29] text-white text-xs font-bold disabled:opacity-50 shrink-0"
                    >
                      {t('support.send')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </article>
        ))
      )}
    </div>
  );
}
