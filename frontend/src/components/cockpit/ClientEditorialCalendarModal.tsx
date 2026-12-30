'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, ExternalLink, Loader2, MessageSquare, X } from 'lucide-react';
import {
  EDITORIAL_CONTENT_TYPE_MAP,
  type EditorialPlanItemInput,
  type EditorialPlanRecord,
} from '@/lib/presenca/editorialPlanTypes';

interface ClientEditorialCalendarModalProps {
  plan: EditorialPlanRecord | null;
  onClose: () => void;
  onApproved: () => void;
  onAdjustRequested: () => void;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function ClientEditorialCalendarModal({
  plan, onClose, onApproved, onAdjustRequested,
}: ClientEditorialCalendarModalProps) {
  const [selectedItem, setSelectedItem] = useState<EditorialPlanItemInput | null>(null);
  const [showAdjustBox, setShowAdjustBox] = useState(false);
  const [adjustComment, setAdjustComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const calendarMeta = useMemo(() => {
    if (!plan) return null;
    const firstDateStr = plan.items[0]?.publish_date || new Date().toISOString().slice(0, 10);
    const [yStr, mStr] = firstDateStr.split('-');
    const year = Number(yStr) || new Date().getFullYear();
    const monthIndex = (Number(mStr) || new Date().getMonth() + 1) - 1;
    const firstDay = new Date(year, monthIndex, 1);
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const startOffset = firstDay.getDay();
    const monthLabel = firstDay.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const itemsByDay = new Map<number, EditorialPlanItemInput[]>();
    for (const item of plan.items) {
      if (!item.publish_date) continue;
      const parts = item.publish_date.split('-');
      if (Number(parts[0]) === year && Number(parts[1]) - 1 === monthIndex) {
        const day = Number(parts[2]);
        const list = itemsByDay.get(day) ?? [];
        list.push(item);
        itemsByDay.set(day, list);
      }
    }
    return { monthLabel, daysInMonth, startOffset, itemsByDay };
  }, [plan]);

  if (!plan || !calendarMeta) return null;
  const activeItem = selectedItem || plan.items[0] || null;

  const submitDecision = async (action: 'approve' | 'request_adjust') => {
    if (action === 'request_adjust' && !adjustComment.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/presenca/plans/${plan.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify(action === 'approve' ? { action } : { action, comment: adjustComment.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Falha ao atualizar planejamento.');
      if (action === 'approve') onApproved();
      else onAdjustRequested();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar decisão. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[275] bg-[#0D1D30]/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl bg-[#FAF7F2] border border-white/30 shadow-2xl overflow-hidden flex flex-col">
        <div className="px-6 py-4 bg-white border-b border-[var(--color-veronna-navy)]/10 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">Pauta Mensal · Studio Veronna</span>
            <h2 className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)]">{plan.title}</h2>
          </div>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] flex items-center justify-center text-[var(--color-veronna-grafite)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {errorMsg}
            </div>
          )}
          {(plan.objectives_goals || plan.inspirations_references) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {plan.objectives_goals && (
                <div className="p-4 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10">
                  <p className="font-bold uppercase tracking-[0.16em] text-[10px] text-[var(--color-veronna-navy)] mb-1">Objetivos e Metas</p>
                  <p className="text-[var(--color-veronna-grafite)]/80 whitespace-pre-wrap leading-relaxed">{plan.objectives_goals}</p>
                </div>
              )}
              {plan.inspirations_references && (
                <div className="p-4 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10">
                  <p className="font-bold uppercase tracking-[0.16em] text-[10px] text-[var(--color-veronna-navy)] mb-1">Inspirações e Referências</p>
                  <p className="text-[var(--color-veronna-grafite)]/80 whitespace-pre-wrap leading-relaxed">{plan.inspirations_references}</p>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 p-5 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-elegant text-2xl capitalize flex items-center gap-2 text-[var(--color-veronna-grafite)]">
                  <Calendar className="w-4 h-4 text-[var(--color-veronna-navy)]" />
                  <span>{calendarMeta.monthLabel}</span>
                </h3>
                <span className="text-[11px] text-[var(--color-veronna-grafite)]/55">Selecione um dia para ler a copy completa</span>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/50">
                {WEEKDAYS.map(d => <div key={d} className="py-1">{d}</div>)}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: calendarMeta.startOffset }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="min-h-[84px] rounded-xl bg-[#FAF7F2]/50" />
                ))}
                {Array.from({ length: calendarMeta.daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const dayItems = calendarMeta.itemsByDay.get(day) ?? [];
                  return (
                    <div key={day} className={`min-h-[84px] p-1.5 rounded-xl border transition flex flex-col gap-1 ${dayItems.length > 0 ? 'bg-[#FAF7F2] border-[var(--color-veronna-navy)]/20' : 'bg-white border-[var(--color-veronna-navy)]/6'}`}>
                      <span className="text-[10px] font-bold tabular-nums text-[var(--color-veronna-grafite)]/55">{day}</span>
                      {dayItems.map((it, iIdx) => {
                        const meta = EDITORIAL_CONTENT_TYPE_MAP[it.content_type];
                        const isSelected = activeItem?.title === it.title && activeItem?.publish_date === it.publish_date;
                        return (
                          <button
                            key={it.id || iIdx}
                            type="button"
                            onClick={() => setSelectedItem(it)}
                            className={`text-left px-1.5 py-1 rounded-lg text-[10px] font-semibold leading-tight transition cursor-pointer ${
                              isSelected ? 'bg-[var(--color-veronna-navy)] text-white' : 'bg-white border border-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-grafite)] hover:border-[var(--color-veronna-navy)]/35'
                            }`}
                          >
                            <span className="block text-[8px] uppercase tracking-wider opacity-70">{meta?.shortLabel || it.content_type}</span>
                            <span className="line-clamp-2">{it.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-4 p-5 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 flex flex-col justify-between gap-4 text-xs">
              {activeItem ? (
                <div className="space-y-3.5">
                  <div>
                    <span className="inline-block px-3 py-1 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]">
                      {EDITORIAL_CONTENT_TYPE_MAP[activeItem.content_type]?.label || activeItem.content_type}
                    </span>
                    <h4 className="font-elegant text-2xl text-[var(--color-veronna-grafite)] mt-2.5 leading-snug">{activeItem.title}</h4>
                    <p className="text-[11px] text-[var(--color-veronna-grafite)]/60 mt-1 tabular-nums">Publicação prevista: <strong>{activeItem.publish_date}</strong></p>
                  </div>
                  {activeItem.caption && (
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/8">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/55 mb-1">Legenda Proposta</p>
                      <p className="whitespace-pre-wrap text-[var(--color-veronna-grafite)]/85 leading-relaxed">{activeItem.caption}</p>
                    </div>
                  )}
                  {(activeItem.references_text || (activeItem.external_links && activeItem.external_links.length > 0)) && (
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/8 space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/55">Referências</p>
                      {activeItem.external_links && activeItem.external_links.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {activeItem.external_links.map((lk, lIdx) => (
                            <a key={lIdx} href={lk.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-navy)] text-[11px] font-semibold hover:underline">
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span>{lk.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                      {activeItem.references_text && <p className="whitespace-pre-wrap text-[var(--color-veronna-grafite)]/80">{activeItem.references_text}</p>}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[var(--color-veronna-grafite)]/60">Selecione um item no calendário.</p>
              )}

              {plan.status !== 'approved' && (
                <div className="space-y-2.5 pt-4 border-t border-[var(--color-veronna-navy)]/10">
                  {showAdjustBox ? (
                    <div className="space-y-2">
                      <textarea rows={3} value={adjustComment} onChange={e => setAdjustComment(e.target.value)} placeholder="Descreva o ajuste desejado na pauta..." className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/20 outline-none" />
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setShowAdjustBox(false)} className="flex-1 py-2.5 rounded-full border border-[var(--color-veronna-navy)]/15 font-semibold cursor-pointer">Voltar</button>
                        <button type="button" disabled={submitting || !adjustComment.trim()} onClick={() => submitDecision('request_adjust')} className="flex-1 py-2.5 rounded-full bg-[var(--color-veronna-bordo)] text-white font-bold uppercase tracking-wider text-[10.5px] disabled:opacity-50 cursor-pointer">
                          Enviar Ajuste
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <button type="button" disabled={submitting} onClick={() => submitDecision('approve')} className="w-full py-3 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white font-bold uppercase tracking-[0.14em] text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50">
                        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        <span>Aprovar Pauta Editorial</span>
                      </button>
                      <button type="button" onClick={() => setShowAdjustBox(true)} className="w-full py-2.5 rounded-full border border-[var(--color-veronna-bordo)]/25 text-[var(--color-veronna-bordo)] font-bold uppercase tracking-wider text-[10.5px] inline-flex items-center justify-center gap-1.5 hover:bg-[#FAF7F2] cursor-pointer">
                        <MessageSquare className="w-3.5 h-3.5" /> Solicitar Ajuste
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
