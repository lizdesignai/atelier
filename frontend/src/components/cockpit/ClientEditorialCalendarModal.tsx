'use client';

import React, { useMemo, useState } from 'react';
import { X, Calendar, CheckCircle2, MessageSquare, Sparkles, Loader2, ExternalLink } from 'lucide-react';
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
  plan,
  onClose,
  onApproved,
  onAdjustRequested,
}: ClientEditorialCalendarModalProps) {
  const [selectedItem, setSelectedItem] = useState<EditorialPlanItemInput | null>(null);
  const [showAdjustBox, setShowAdjustBox] = useState(false);
  const [adjustComment, setAdjustComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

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

  const handleApprove = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/presenca/plans/${plan.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve' }),
      });
      if (!res.ok) throw new Error('Falha ao aprovar planejamento.');
      onApproved();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestAdjust = async () => {
    if (!adjustComment.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/presenca/plans/${plan.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request_adjust', comment: adjustComment.trim() }),
      });
      if (!res.ok) throw new Error('Falha ao enviar solicitação de ajuste.');
      onAdjustRequested();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[92vh] rounded-[2rem] bg-[#FAF7F2] border border-white/70 shadow-2xl overflow-hidden flex flex-col">
        <div className="px-6 py-4 bg-white/80 border-b border-black/10 flex items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">
              <Sparkles className="w-3 h-3" /> Calendário Editorial Interativo
            </span>
            <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">{plan.title}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-black/5">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {(plan.objectives_goals || plan.inspirations_references) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {plan.objectives_goals && (
                <div className="p-4 rounded-2xl bg-white/85 border border-black/10">
                  <p className="font-bold uppercase tracking-wider text-[10px] text-[var(--color-atelier-terracota)] mb-1">
                    Objetivos e Metas
                  </p>
                  <p className="text-[var(--color-atelier-grafite)]/85 whitespace-pre-wrap">{plan.objectives_goals}</p>
                </div>
              )}
              {plan.inspirations_references && (
                <div className="p-4 rounded-2xl bg-white/85 border border-black/10">
                  <p className="font-bold uppercase tracking-wider text-[10px] text-[var(--color-atelier-terracota)] mb-1">
                    Inspirações e Referências
                  </p>
                  <p className="text-[var(--color-atelier-grafite)]/85 whitespace-pre-wrap">{plan.inspirations_references}</p>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 p-4 rounded-3xl bg-white/85 border border-black/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-elegant text-lg capitalize flex items-center gap-2 text-[var(--color-atelier-grafite)]">
                  <Calendar className="w-4 h-4 text-[var(--color-atelier-terracota)]" />
                  <span>{calendarMeta.monthLabel}</span>
                </h3>
                <span className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                  Clique em um conteúdo para ver legenda e detalhes
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase text-[var(--color-atelier-grafite)]/55">
                {WEEKDAYS.map(d => (
                  <div key={d} className="py-1">{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: calendarMeta.startOffset }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="min-h-[82px] rounded-xl bg-black/[0.02]" />
                ))}
                {Array.from({ length: calendarMeta.daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const dayItems = calendarMeta.itemsByDay.get(day) ?? [];
                  return (
                    <div
                      key={day}
                      className={`min-h-[82px] p-1.5 rounded-xl border transition flex flex-col gap-1 ${
                        dayItems.length > 0
                          ? 'bg-[#FAF7F2] border-[var(--color-atelier-terracota)]/25'
                          : 'bg-white/60 border-black/5'
                      }`}
                    >
                      <span className="text-[10px] font-bold text-[var(--color-atelier-grafite)]/60">{day}</span>
                      {dayItems.map((it, iIdx) => {
                        const meta = EDITORIAL_CONTENT_TYPE_MAP[it.content_type];
                        const isSelected = activeItem?.title === it.title && activeItem?.publish_date === it.publish_date;
                        return (
                          <button
                            key={it.id || iIdx}
                            type="button"
                            onClick={() => setSelectedItem(it)}
                            className={`text-left px-1.5 py-1 rounded-lg text-[10px] font-semibold leading-tight border transition ${
                              meta?.badgeClass || 'bg-gray-100 text-gray-800 border-gray-200'
                            } ${isSelected ? 'ring-2 ring-[var(--color-atelier-terracota)]' : ''}`}
                          >
                            <span className="block text-[8px] uppercase opacity-75">{meta?.shortLabel || it.content_type}</span>
                            <span className="line-clamp-2">{it.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-4 p-5 rounded-3xl bg-white/90 border border-black/10 flex flex-col justify-between gap-4 text-xs">
              {activeItem ? (
                <div className="space-y-3">
                  <div>
                    <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${
                      EDITORIAL_CONTENT_TYPE_MAP[activeItem.content_type]?.badgeClass || ''
                    }`}>
                      {EDITORIAL_CONTENT_TYPE_MAP[activeItem.content_type]?.label || activeItem.content_type}
                    </span>
                    <h4 className="font-elegant text-xl text-[var(--color-atelier-grafite)] mt-2">
                      {activeItem.title}
                    </h4>
                    <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 mt-0.5">
                      Publicação prevista: <strong>{activeItem.publish_date}</strong>
                    </p>
                  </div>

                  {activeItem.caption && (
                    <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-black/5">
                      <p className="text-[10px] font-bold uppercase text-[var(--color-atelier-grafite)]/55 mb-1">Legenda</p>
                      <p className="whitespace-pre-wrap text-[var(--color-atelier-grafite)]/85">{activeItem.caption}</p>
                    </div>
                  )}

                  {(activeItem.references_text || (activeItem.external_links && activeItem.external_links.length > 0)) && (
                    <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-black/5 space-y-2">
                      <p className="text-[10px] font-bold uppercase text-[var(--color-atelier-grafite)]/55">Referências</p>
                      {activeItem.external_links && activeItem.external_links.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {activeItem.external_links.map((lk, lIdx) => (
                            <a
                              key={lIdx}
                              href={lk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-atelier-terracota)]/10 text-[var(--color-atelier-terracota)] text-[11px] font-semibold hover:underline"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span>{lk.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                      {activeItem.references_text && (
                        <p className="whitespace-pre-wrap text-[var(--color-atelier-grafite)]/80">{activeItem.references_text}</p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[var(--color-atelier-grafite)]/60">Selecione um dia no calendário.</p>
              )}

              {plan.status !== 'approved' && (
                <div className="space-y-2.5 pt-3 border-t border-black/10">
                  {showAdjustBox ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={adjustComment}
                        onChange={e => setAdjustComment(e.target.value)}
                        placeholder="Descreva o que gostaria de ajustar no planejamento..."
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-black/15"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAdjustBox(false)}
                          className="flex-1 py-2 rounded-xl border border-black/15 font-semibold"
                        >
                          Voltar
                        </button>
                        <button
                          type="button"
                          disabled={submitting || !adjustComment.trim()}
                          onClick={handleRequestAdjust}
                          className="flex-1 py-2 rounded-xl bg-amber-600 text-white font-semibold disabled:opacity-50"
                        >
                          Enviar Ajuste
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleApprove}
                        className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                        <span>Aprovar Planejamento</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAdjustBox(true)}
                        className="w-full py-2 rounded-xl border border-black/15 font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-black/5"
                      >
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
